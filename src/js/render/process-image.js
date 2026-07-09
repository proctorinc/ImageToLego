import { ALL_PLATES } from "../constants/lego.js";
import { quantizeColorsKMeans } from "./color-quantization.js";
import { drawLegoBrick } from "./draw-lego.js";
import { analyzeImageSaliency, getPlatesFilteredBySaliency } from "./saliency.js";
import { updateInventoryUI } from "../ui/inventory.js";
import { calculatePhysicalSizes, updateResolutionMetrics } from "../ui/metrics.js";
import { showLoading } from "../ui/modals.js";

function createSeededRandom(seed) {
    let value = seed >>> 0;

    return function seededRandom() {
        value = (value + 0x6D2B79F5) >>> 0;
        let result = Math.imul(value ^ (value >>> 15), 1 | value);
        result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
        return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
}

function clonePartsList(partsList) {
    return Object.fromEntries(
        Object.entries(partsList).map(([key, value]) => [key, { ...value }])
    );
}

function hexToRgb(hex) {
    const normalized = hex.replace("#", "");
    const value = normalized.length === 3
        ? normalized.split("").map((char) => char + char).join("")
        : normalized;

    return {
        r: parseInt(value.slice(0, 2), 16),
        g: parseInt(value.slice(2, 4), 16),
        b: parseInt(value.slice(4, 6), 16)
    };
}

function rgbToHex({ r, g, b }) {
    return `#${[r, g, b].map((value) => value.toString(16).padStart(2, "0")).join("")}`;
}

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

function getColorDistance(pixel, reference) {
    return Math.sqrt(
        ((pixel[0] - reference.r) ** 2) +
        ((pixel[1] - reference.g) ** 2) +
        ((pixel[2] - reference.b) ** 2)
    );
}

function getRelativeLuminance({ r, g, b }) {
    return ((0.2126 * r) + (0.7152 * g) + (0.0722 * b)) / 255;
}

function collectBorderSamples(data, width, height) {
    const step = Math.max(1, Math.floor(Math.min(width, height) / 80));
    const samples = [];

    function pushPixel(x, y) {
        const index = (y * width + x) * 4;
        samples.push([data[index], data[index + 1], data[index + 2]]);
    }

    for (let x = 0; x < width; x += step) {
        pushPixel(x, 0);
        pushPixel(x, height - 1);
    }

    for (let y = step; y < height - 1; y += step) {
        pushPixel(0, y);
        pushPixel(width - 1, y);
    }

    return samples;
}

function averageSamples(samples) {
    if (!samples.length) {
        return { r: 255, g: 255, b: 255 };
    }

    const totals = samples.reduce((accumulator, sample) => {
        accumulator.r += sample[0];
        accumulator.g += sample[1];
        accumulator.b += sample[2];
        return accumulator;
    }, { r: 0, g: 0, b: 0 });

    return {
        r: Math.round(totals.r / samples.length),
        g: Math.round(totals.g / samples.length),
        b: Math.round(totals.b / samples.length)
    };
}

function getSampleSpread(samples, meanColor) {
    if (!samples.length) {
        return 0;
    }

    const totalDistance = samples.reduce(
        (sum, sample) => sum + getColorDistance(sample, meanColor),
        0
    );

    return totalDistance / samples.length;
}

function chooseAdaptiveReplacementColor(subjectColor, backgroundColor) {
    const subjectLuminance = getRelativeLuminance(subjectColor);
    const anchor = subjectLuminance > 0.58 ? 30 : 244;

    return {
        r: clamp(Math.round((subjectColor.r * 0.28) + (backgroundColor.r * 0.12) + (anchor * 0.6)), 0, 255),
        g: clamp(Math.round((subjectColor.g * 0.28) + (backgroundColor.g * 0.12) + (anchor * 0.6)), 0, 255),
        b: clamp(Math.round((subjectColor.b * 0.28) + (backgroundColor.b * 0.12) + (anchor * 0.6)), 0, 255)
    };
}

export function createImageProcessor({ state, elements, splitView, tabs, focusMask, persistWorkspace = () => {} }) {
    function withPreservedScroll(callback) {
        const pageScrollY = window.scrollY;
        const pageScrollX = window.scrollX;
        const settingsScrollTop = elements.settingsShell ? elements.settingsShell.scrollTop : 0;

        callback();

        requestAnimationFrame(() => {
            window.scrollTo(pageScrollX, pageScrollY);

            if (elements.settingsShell) {
                elements.settingsShell.scrollTop = settingsScrollTop;
            }
        });
    }

    function syncBackgroundInputs(replacementHex) {
        const { r, g, b } = state.backgroundColor;
        elements.bgPreviewColor.style.backgroundColor = `rgb(${r}, ${g}, ${b})`;
        elements.bgReplacementColor.value = replacementHex;
    }

    function applyAdaptiveBackgroundReplacement(workingCtx, workingCanvas) {
        const { width, height } = workingCanvas;
        const imageData = workingCtx.getImageData(0, 0, width, height);
        const borderSamples = collectBorderSamples(imageData.data, width, height);
        const estimatedBackground = averageSamples(borderSamples);
        const sampleSpread = getSampleSpread(borderSamples, estimatedBackground);
        const threshold = Math.max(18, state.backgroundTolerance * 2.6, sampleSpread * 1.8);
        const totalPixels = width * height;
        const backgroundMask = new Uint8Array(totalPixels);
        const queue = new Int32Array(totalPixels);
        let queueStart = 0;
        let queueEnd = 0;

        function trySeed(x, y) {
            const offset = (y * width) + x;
            const pixelIndex = offset * 4;
            const pixel = [
                imageData.data[pixelIndex],
                imageData.data[pixelIndex + 1],
                imageData.data[pixelIndex + 2]
            ];

            if (backgroundMask[offset] || getColorDistance(pixel, estimatedBackground) > threshold) {
                return;
            }

            backgroundMask[offset] = 1;
            queue[queueEnd] = offset;
            queueEnd += 1;
        }

        for (let x = 0; x < width; x += 1) {
            trySeed(x, 0);
            trySeed(x, height - 1);
        }

        for (let y = 1; y < height - 1; y += 1) {
            trySeed(0, y);
            trySeed(width - 1, y);
        }

        while (queueStart < queueEnd) {
            const offset = queue[queueStart];
            queueStart += 1;

            const x = offset % width;
            const y = Math.floor(offset / width);
            const neighbors = [
                [x - 1, y],
                [x + 1, y],
                [x, y - 1],
                [x, y + 1]
            ];

            neighbors.forEach(([nextX, nextY]) => {
                if (nextX < 0 || nextX >= width || nextY < 0 || nextY >= height) {
                    return;
                }

                const nextOffset = (nextY * width) + nextX;
                if (backgroundMask[nextOffset]) {
                    return;
                }

                const pixelIndex = nextOffset * 4;
                const pixel = [
                    imageData.data[pixelIndex],
                    imageData.data[pixelIndex + 1],
                    imageData.data[pixelIndex + 2]
                ];

                if (getColorDistance(pixel, estimatedBackground) <= threshold) {
                    backgroundMask[nextOffset] = 1;
                    queue[queueEnd] = nextOffset;
                    queueEnd += 1;
                }
            });
        }

        let subjectTotals = { r: 0, g: 0, b: 0 };
        let subjectCount = 0;

        for (let offset = 0; offset < totalPixels; offset += 1) {
            if (backgroundMask[offset]) {
                continue;
            }

            const index = offset * 4;
            subjectTotals.r += imageData.data[index];
            subjectTotals.g += imageData.data[index + 1];
            subjectTotals.b += imageData.data[index + 2];
            subjectCount += 1;
        }

        const subjectAverage = subjectCount > 0
            ? {
                r: Math.round(subjectTotals.r / subjectCount),
                g: Math.round(subjectTotals.g / subjectCount),
                b: Math.round(subjectTotals.b / subjectCount)
            }
            : estimatedBackground;

        const autoReplacement = chooseAdaptiveReplacementColor(subjectAverage, estimatedBackground);
        const replacement = state.backgroundReplacementMode === "manual"
            ? hexToRgb(state.backgroundReplacementColor)
            : autoReplacement;
        const replacementHex = rgbToHex(replacement);

        state.backgroundColor = estimatedBackground;
        state.backgroundReplacementColor = replacementHex;
        syncBackgroundInputs(replacementHex);

        for (let offset = 0; offset < totalPixels; offset += 1) {
            if (!backgroundMask[offset]) {
                continue;
            }

            const index = offset * 4;
            imageData.data[index] = replacement.r;
            imageData.data[index + 1] = replacement.g;
            imageData.data[index + 2] = replacement.b;
            imageData.data[index + 3] = 255;
        }

        workingCtx.putImageData(imageData, 0, 0);
    }

    function applyFocusMaskReplacement(workingCtx, workingCanvas) {
        const maskCanvas = state.focusMaskCanvas;
        const replacement = hexToRgb(state.focusBackgroundColor);
        const { width, height } = workingCanvas;
        const imageData = workingCtx.getImageData(0, 0, width, height);
        const maskCtx = maskCanvas?.getContext("2d");
        const maskPixels = maskCtx
            ? maskCtx.getImageData(0, 0, width, height).data
            : null;

        for (let offset = 0; offset < width * height; offset += 1) {
            const alpha = maskPixels ? maskPixels[(offset * 4) + 3] : 0;
            if (alpha > 0) {
                continue;
            }

            const index = offset * 4;
            imageData.data[index] = replacement.r;
            imageData.data[index + 1] = replacement.g;
            imageData.data[index + 2] = replacement.b;
            imageData.data[index + 3] = 255;
        }

        workingCtx.putImageData(imageData, 0, 0);
    }

    function buildProcessedImageCanvas() {
        const workingCanvas = document.createElement("canvas");
        const workingCtx = workingCanvas.getContext("2d");
        workingCanvas.width = state.croppedImageCanvas.width;
        workingCanvas.height = state.croppedImageCanvas.height;
        workingCtx.drawImage(state.croppedImageCanvas, 0, 0);

        if (state.backgroundMode === "keep") {
            return workingCanvas;
        }

        if (state.backgroundMode === "remove") {
            applyAdaptiveBackgroundReplacement(workingCtx, workingCanvas);
            return workingCanvas;
        }

        applyFocusMaskReplacement(workingCtx, workingCanvas);
        return workingCanvas;
    }

    function clearOutputCanvas(outputWidth, outputHeight) {
        elements.outputCanvas.width = outputWidth;
        elements.outputCanvas.height = outputHeight;
        elements.outputCtx.fillStyle = "#FFFFFF";
        elements.outputCtx.fillRect(0, 0, outputWidth, outputHeight);
    }

    function drawOriginalPreview(outputWidth, outputHeight) {
        clearOutputCanvas(outputWidth, outputHeight);
        const previewCanvas = state.backgroundMode === "remove" && state.processedImageCanvas
            ? state.processedImageCanvas
            : state.croppedImageCanvas;
        elements.outputCtx.drawImage(previewCanvas, 0, 0, outputWidth, outputHeight);
        focusMask?.renderOverlay();
    }

    function renderFromCache() {
        if (!state.renderCache) {
            return;
        }

        const {
            outputWidth,
            outputHeight,
            cellWidth,
            cellHeight,
            partsList,
            totalLegoPieces,
            placements
        } = state.renderCache;

        if (!state.splitMode && state.previewMode === "original") {
            drawOriginalPreview(outputWidth, outputHeight);
        } else if (state.debugSaliency) {
            clearOutputCanvas(outputWidth, outputHeight);
            for (let row = 0; row < state.currentRows; row += 1) {
                for (let col = 0; col < state.currentCols; col += 1) {
                    const value = Math.round(state.saliencyMapCache[row][col] * 255);
                    elements.outputCtx.fillStyle = `rgb(${value}, ${value}, ${value})`;
                    elements.outputCtx.fillRect(col * cellWidth, row * cellHeight, cellWidth, cellHeight);
                }
            }
        } else {
            clearOutputCanvas(outputWidth, outputHeight);
            placements.forEach((placement) => {
                drawLegoBrick(
                    elements.outputCtx,
                    placement.col * cellWidth,
                    placement.row * cellHeight,
                    cellWidth * placement.plate.w,
                    cellHeight * placement.plate.h,
                    placement.lego,
                    state.currentStyle,
                    placement.plate.w,
                    placement.plate.h
                );
            });
        }

        updateResolutionMetrics(elements, state.currentCols, state.currentRows, totalLegoPieces);
        updateInventoryUI(elements, partsList);
        calculatePhysicalSizes(elements, state.currentCols, state.currentRows);
        syncSplitOverlay(outputWidth, outputHeight);
        focusMask?.renderOverlay();
    }

    function syncSplitOverlay(outputWidth, outputHeight) {
        if (!state.splitMode) {
            return;
        }

        splitView.renderSplitOverlay(outputWidth, outputHeight);
    }

    function processImage() {
        if (!state.croppedImageCanvas) {
            return;
        }

        focusMask?.ensureMaskCanvas();

        showLoading(elements, true);

        requestAnimationFrame(() => {
            try {
                state.processedImageCanvas = buildProcessedImageCanvas();
                state.saliencyMapCache = analyzeImageSaliency(
                    state.processedImageCanvas,
                    state.currentCols,
                    state.currentRows
                );

                const offscreen = document.createElement("canvas");
                const offscreenCtx = offscreen.getContext("2d");
                offscreen.width = state.currentCols;
                offscreen.height = state.currentRows;

                offscreenCtx.filter = `contrast(${state.contrast}) saturate(${state.saturation})`;
                offscreenCtx.drawImage(state.processedImageCanvas, 0, 0, state.currentCols, state.currentRows);
                offscreenCtx.filter = "none";

                const { data: pixels } = offscreenCtx.getImageData(0, 0, state.currentCols, state.currentRows);
                const rawColors = [];

                for (let index = 0; index < pixels.length; index += 4) {
                    rawColors.push([pixels[index], pixels[index + 1], pixels[index + 2]]);
                }

                const rng = createSeededRandom(state.variantSeed);
                const quantizedLegoColors = quantizeColorsKMeans(rawColors, state.colorPaletteCount, rng);
                const maxOutputDim = 720;
                const cellWidth = Math.max(4, Math.floor(maxOutputDim / state.currentCols));
                const cellHeight = cellWidth;
                const outputWidth = state.currentCols * cellWidth;
                const outputHeight = state.currentRows * cellHeight;

                const partsList = {};
                let totalLegoPieces = 0;
                const placements = [];
                const renderedMap = Array.from({ length: state.currentRows }, () => new Uint8Array(state.currentCols));
                const baseAllowedPlates = ALL_PLATES.filter((plate) => state.activePlateIds.has(plate.id));

                for (let row = 0; row < state.currentRows; row += 1) {
                    for (let col = 0; col < state.currentCols; col += 1) {
                        if (renderedMap[row][col]) {
                            continue;
                        }

                        const colorIndex = (row * state.currentCols) + col;
                        const currentLego = quantizedLegoColors[colorIndex];
                        const score = state.useSaliency ? state.saliencyMapCache[row][col] : 0;
                        const allowedPlatesList = getPlatesFilteredBySaliency(
                            score,
                            baseAllowedPlates,
                            state.useSaliency,
                            state.saliencyThreshold,
                            state.basePlateId
                        );
                        const eligiblePlates = allowedPlatesList.length ? allowedPlatesList : baseAllowedPlates;

                        let selectedPlate = null;

                        for (const plate of eligiblePlates) {
                            if (row + plate.h > state.currentRows || col + plate.w > state.currentCols) {
                                continue;
                            }

                            let fit = true;

                            for (let plateRow = 0; plateRow < plate.h; plateRow += 1) {
                                for (let plateCol = 0; plateCol < plate.w; plateCol += 1) {
                                    if (renderedMap[row + plateRow][col + plateCol]) {
                                        fit = false;
                                        break;
                                    }

                                    const neighborIndex = ((row + plateRow) * state.currentCols) + (col + plateCol);
                                    const neighborColor = quantizedLegoColors[neighborIndex];
                                    if (neighborColor.name !== currentLego.name) {
                                        fit = false;
                                        break;
                                    }
                                }

                                if (!fit) {
                                    break;
                                }
                            }

                            if (fit) {
                                selectedPlate = plate;
                                break;
                            }
                        }

                        if (!selectedPlate) {
                            selectedPlate = ALL_PLATES[ALL_PLATES.length - 1];
                        }

                        placements.push({
                            row,
                            col,
                            lego: currentLego,
                            plate: selectedPlate
                        });

                        for (let plateRow = 0; plateRow < selectedPlate.h; plateRow += 1) {
                            for (let plateCol = 0; plateCol < selectedPlate.w; plateCol += 1) {
                                renderedMap[row + plateRow][col + plateCol] = 1;
                            }
                        }

                        const partLabel = `${currentLego.name} (${selectedPlate.w}x${selectedPlate.h} Plate)`;
                        if (!partsList[partLabel]) {
                            partsList[partLabel] = {
                                lego: currentLego,
                                count: 0,
                                plate: selectedPlate,
                                equivUnits: selectedPlate.w * selectedPlate.h
                            };
                        }

                        partsList[partLabel].count += 1;
                        totalLegoPieces += 1;
                    }
                }

                state.renderCache = {
                    outputWidth,
                    outputHeight,
                    cellWidth,
                    cellHeight,
                    totalLegoPieces,
                    placements,
                    partsList: clonePartsList(partsList)
                };

                renderFromCache();
                focusMask?.renderOverlay();
                if (!state.hasRenderedOutput) {
                    state.hasRenderedOutput = true;
                    tabs.unlockTab("export-inventory");
                }
                persistWorkspace();
            } catch (error) {
                console.error("Lego processing exception:", error);
            } finally {
                showLoading(elements, false);
            }
        });
    }

    function debouncedProcess() {
        clearTimeout(state.debounceTimer);
        state.debounceTimer = setTimeout(processImage, 100);
    }

    function redrawPreview() {
        if (!state.renderCache) {
            processImage();
            return;
        }

        withPreservedScroll(() => {
            renderFromCache();
        });
    }

    function rerollVariant() {
        state.variantSeed += 1;
        persistWorkspace();
        processImage();
    }

    return {
        processImage,
        debouncedProcess,
        redrawPreview,
        rerollVariant
    };
}
