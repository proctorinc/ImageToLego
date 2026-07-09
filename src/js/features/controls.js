import { getPlateAreaById, getPresetPlateIds, normalizePlateIdsForBase } from "../constants/lego.js";

export function createControlsFeature({ state, elements, processImage, debouncedProcess, redrawPreview, rerollVariant, focusMask, persistWorkspace = () => {} }) {
    function normalizeDimensionForBase(value, sliderMax) {
        if (state.basePlateId !== "2x2") {
            return value;
        }

        if (value % 2 === 0) {
            return value;
        }

        return value < sliderMax ? value + 1 : value - 1;
    }

    function syncDimensionInputsForBase() {
        const usesTwoByTwoBase = state.basePlateId === "2x2";
        const widthMax = parseInt(elements.studWidthSlider.max, 10);
        const heightMax = parseInt(elements.studHeightSlider.max, 10);

        elements.studWidthSlider.step = usesTwoByTwoBase ? "2" : "1";
        elements.studHeightSlider.step = usesTwoByTwoBase ? "2" : "1";

        state.currentCols = normalizeDimensionForBase(state.currentCols, widthMax);
        state.currentRows = normalizeDimensionForBase(state.currentRows, heightMax);
        elements.studWidthSlider.value = String(state.currentCols);
        elements.studHeightSlider.value = String(state.currentRows);
        elements.studWidthVal.textContent = `${state.currentCols} studs`;
        elements.studHeightVal.textContent = `${state.currentRows} studs`;
    }

    function syncSizeCheckboxAvailability() {
        const minimumArea = getPlateAreaById(state.basePlateId);

        elements.sizeCheckboxes.forEach((checkbox) => {
            const plateId = checkbox.getAttribute("data-plate");
            const allowed = getPlateAreaById(plateId) >= minimumArea;
            const label = checkbox.closest("label");

            checkbox.disabled = !allowed;
            if (!allowed) {
                checkbox.checked = false;
            }

            label?.classList.toggle("opacity-40", !allowed);
            label?.classList.toggle("cursor-not-allowed", !allowed);
        });
    }

    function collectCustomPlateIds() {
        return elements.sizeCheckboxes
            .filter((checkbox) => checkbox.checked && !checkbox.disabled)
            .map((checkbox) => checkbox.getAttribute("data-plate"));
    }

    function syncBackgroundPreview() {
        const { r, g, b } = state.backgroundColor;
        elements.bgPreviewColor.style.backgroundColor = `rgb(${r}, ${g}, ${b})`;
    }

    function syncBackgroundUI() {
        const isKeeping = state.backgroundMode === "keep";
        const isRemoving = state.backgroundMode === "remove";
        const isFocus = state.backgroundMode === "focus-mask";

        elements.bgRemovalControls.classList.toggle("hidden", !isRemoving);
        elements.bgRemovalControls.classList.toggle("opacity-40", !isRemoving);
        elements.bgRemovalControls.classList.toggle("pointer-events-none", !isRemoving);
        elements.focusMaskControls.classList.toggle("hidden", !isFocus);
        elements.focusMaskControls.classList.toggle("opacity-40", !isFocus);
        elements.focusMaskControls.classList.toggle("pointer-events-none", !isFocus);

        elements.bgStatusBadge.textContent = isKeeping ? "Keep" : isRemoving ? "Remove" : "Focus";
        elements.bgStatusBadge.classList.toggle("text-neutral-500", isKeeping);
        elements.bgStatusBadge.classList.toggle("text-[#0055A5]", isRemoving);
        elements.bgStatusBadge.classList.toggle("text-[#E60012]", isFocus);
        elements.bgHelpText.textContent = isKeeping
            ? "The original photo background is being kept as-is before LEGO conversion."
            : isRemoving
                ? "Background removal is on. The image preview shows the edited version before LEGO conversion. Adjust tolerance if the mask removes too much or too little."
                : "Paint the parts you want to keep detailed and colorful. Everything outside the highlight becomes one background color before LEGO conversion.";

        [
            [elements.bgModeKeepBtn, isKeeping],
            [elements.bgModeRemoveBtn, isRemoving],
            [elements.bgModeFocusBtn, isFocus],
            [elements.focusPaintBtn, !state.focusMaskIsErasing],
            [elements.focusEraseBtn, state.focusMaskIsErasing]
        ].forEach(([button, active]) => {
            button?.classList.toggle("toggle-active", active);
            button?.classList.toggle("text-black", active);
            button?.classList.toggle("text-neutral-600", !active);
        });

        focusMask?.renderOverlay();
    }

    function sampleBackgroundColor() {
        state.backgroundReplacementMode = "auto";
        persistWorkspace();
        processImage();
    }

    function applyPresetSelection(presetKey, { shouldPersist = true, shouldProcess = true } = {}) {
        state.platePreset = presetKey;
        elements.platePresetSelector.value = presetKey;

        if (presetKey === "custom") {
            elements.customSizesPanel.classList.remove("hidden");
            elements.plateDetails.open = true;
            state.activePlateIds = new Set(normalizePlateIdsForBase(collectCustomPlateIds(), state.basePlateId));
            elements.sizeCheckboxes.forEach((checkbox) => {
                checkbox.checked = state.activePlateIds.has(checkbox.getAttribute("data-plate"));
            });
        } else {
            const allowedList = getPresetPlateIds(presetKey, state.basePlateId);
            state.activePlateIds = new Set(allowedList);
            elements.sizeCheckboxes.forEach((checkbox) => {
                checkbox.checked = state.activePlateIds.has(checkbox.getAttribute("data-plate"));
            });
            elements.customSizesPanel.classList.add("hidden");
        }

        if (shouldPersist) {
            persistWorkspace();
        }

        if (shouldProcess) {
            processImage();
        }
    }

    function setupPlateSizesEvents() {
        const initialPreset = state.platePreset || "classic";
        state.platePreset = initialPreset;
        elements.basePlateSelector.value = state.basePlateId;
        syncDimensionInputsForBase();
        syncSizeCheckboxAvailability();
        if (initialPreset === "custom") {
            elements.platePresetSelector.value = "custom";
            elements.customSizesPanel.classList.remove("hidden");
            elements.plateDetails.open = true;
            state.activePlateIds = new Set(normalizePlateIdsForBase([...state.activePlateIds], state.basePlateId));
            elements.sizeCheckboxes.forEach((checkbox) => {
                checkbox.checked = state.activePlateIds.has(checkbox.getAttribute("data-plate"));
            });
        } else {
            applyPresetSelection(initialPreset, { shouldPersist: false, shouldProcess: false });
        }

        elements.basePlateSelector.addEventListener("change", (event) => {
            state.basePlateId = event.target.value;
            syncDimensionInputsForBase();
            syncSizeCheckboxAvailability();
            applyPresetSelection(elements.platePresetSelector.value);
        });

        elements.platePresetSelector.addEventListener("change", (event) => {
            applyPresetSelection(event.target.value);
        });

        elements.sizeCheckboxes.forEach((checkbox) => {
            checkbox.addEventListener("change", () => {
                elements.platePresetSelector.value = "custom";
                state.platePreset = "custom";
                elements.customSizesPanel.classList.remove("hidden");
                elements.plateDetails.open = true;
                state.activePlateIds = new Set(normalizePlateIdsForBase(collectCustomPlateIds(), state.basePlateId));
                elements.sizeCheckboxes.forEach((item) => {
                    item.checked = state.activePlateIds.has(item.getAttribute("data-plate"));
                });

                persistWorkspace();
                processImage();
            });
        });
    }

    function init() {
        setupPlateSizesEvents();
        syncBackgroundPreview();
        syncBackgroundUI();
        elements.focusBrushSizeVal.textContent = `${state.focusMaskBrushSize} px`;

        elements.studWidthSlider.addEventListener("input", (event) => {
            const sliderMax = parseInt(elements.studWidthSlider.max, 10);
            state.currentCols = normalizeDimensionForBase(parseInt(event.target.value, 10), sliderMax);
            elements.studWidthSlider.value = String(state.currentCols);
            elements.studWidthVal.textContent = `${state.currentCols} studs`;

            if (state.isAspectLocked) {
                const heightMax = parseInt(elements.studHeightSlider.max, 10);
                state.currentRows = normalizeDimensionForBase(Math.round(state.currentCols * state.activeAspectRatio), heightMax);
                elements.studHeightSlider.value = state.currentRows;
                elements.studHeightVal.textContent = `${state.currentRows} studs`;
            }

            persistWorkspace();
            debouncedProcess();
        });

        elements.studHeightSlider.addEventListener("input", (event) => {
            const sliderMax = parseInt(elements.studHeightSlider.max, 10);
            state.currentRows = normalizeDimensionForBase(parseInt(event.target.value, 10), sliderMax);
            elements.studHeightSlider.value = String(state.currentRows);
            elements.studHeightVal.textContent = `${state.currentRows} studs`;
            persistWorkspace();
            debouncedProcess();
        });

        elements.lockAspectCheck.addEventListener("change", (event) => {
            state.isAspectLocked = event.target.checked;

            if (state.isAspectLocked) {
                elements.studHeightSlider.disabled = true;
                elements.heightSliderWrapper.classList.add("opacity-50");
                if (state.croppedImageCanvas) {
                    state.activeAspectRatio = state.croppedImageCanvas.height / state.croppedImageCanvas.width;
                    const heightMax = parseInt(elements.studHeightSlider.max, 10);
                    const nextRows = normalizeDimensionForBase(Math.round(state.currentCols * state.activeAspectRatio), heightMax);
                    const dimensionsChanged = nextRows !== state.currentRows;

                    state.currentRows = nextRows;
                    elements.studHeightSlider.value = state.currentRows;
                    elements.studHeightVal.textContent = `${state.currentRows} studs`;
                    persistWorkspace();
                    if (dimensionsChanged) {
                        processImage();
                    } else {
                        redrawPreview();
                    }
                    return;
                }
            } else {
                elements.studHeightSlider.disabled = false;
                elements.heightSliderWrapper.classList.remove("opacity-50");
            }

            persistWorkspace();
            redrawPreview();
        });

        elements.saliencyToggle.addEventListener("change", (event) => {
            state.useSaliency = event.target.checked;
            if (state.useSaliency) {
                elements.saliencyControls.classList.remove("opacity-40", "pointer-events-none");
            } else {
                elements.saliencyControls.classList.add("opacity-40", "pointer-events-none");
            }
            persistWorkspace();
            processImage();
        });

        elements.saliencyThresholdSlider.addEventListener("input", (event) => {
            state.saliencyThreshold = parseFloat(event.target.value);
            elements.saliencyThresholdVal.textContent = state.saliencyThreshold.toFixed(2);
            persistWorkspace();
            debouncedProcess();
        });

        elements.debugSaliencyBtn.addEventListener("click", () => {
            state.debugSaliency = !state.debugSaliency;
            elements.debugSaliencyBtn.textContent = `Visualize Map: ${state.debugSaliency ? "ON" : "OFF"}`;
            elements.debugSaliencyBtn.classList.toggle("text-[#E60012]");
            elements.debugSaliencyBtn.classList.toggle("border-[#E60012]");
            persistWorkspace();
            redrawPreview();
        });

        elements.targetColorsSlider.addEventListener("input", (event) => {
            state.colorPaletteCount = parseInt(event.target.value, 10);
            elements.targetColorsVal.textContent = `${state.colorPaletteCount} max colors`;
            elements.colorCountBadge.textContent = `${state.colorPaletteCount} Colors`;
            persistWorkspace();
            debouncedProcess();
        });

        elements.contrastSlider.addEventListener("input", () => {
            state.contrast = elements.contrastSlider.value;
            persistWorkspace();
            debouncedProcess();
        });

        elements.saturationSlider.addEventListener("input", () => {
            state.saturation = elements.saturationSlider.value;
            persistWorkspace();
            debouncedProcess();
        });

        elements.studStyleRadios.forEach((radio) => {
            radio.addEventListener("change", (event) => {
                state.currentStyle = event.target.value;
                event.target.blur();
                persistWorkspace();
                redrawPreview();
            });
        });

        function setBackgroundMode(mode) {
            state.backgroundMode = mode;
            syncBackgroundUI();
            persistWorkspace();
            processImage();
        }

        elements.bgModeKeepBtn?.addEventListener("click", () => {
            setBackgroundMode("keep");
        });

        elements.bgModeRemoveBtn?.addEventListener("click", () => {
            setBackgroundMode("remove");
        });

        elements.bgModeFocusBtn?.addEventListener("click", () => {
            focusMask?.ensureMaskCanvas();
            setBackgroundMode("focus-mask");
        });

        elements.detectBgBtn.addEventListener("click", sampleBackgroundColor);

        elements.bgToleranceSlider.addEventListener("input", (event) => {
            state.backgroundTolerance = parseInt(event.target.value, 10);
            elements.bgToleranceVal.textContent = String(state.backgroundTolerance);
            persistWorkspace();
            debouncedProcess();
        });

        elements.bgReplacementColor.addEventListener("input", (event) => {
            state.backgroundReplacementColor = event.target.value;
            state.backgroundReplacementMode = "manual";
            persistWorkspace();
            processImage();
        });

        elements.focusPaintBtn.addEventListener("click", () => {
            state.focusMaskIsErasing = false;
            syncBackgroundUI();
            persistWorkspace();
        });

        elements.focusEraseBtn.addEventListener("click", () => {
            state.focusMaskIsErasing = true;
            syncBackgroundUI();
            persistWorkspace();
        });

        elements.focusBrushSizeSlider.addEventListener("input", (event) => {
            state.focusMaskBrushSize = parseInt(event.target.value, 10);
            elements.focusBrushSizeVal.textContent = `${state.focusMaskBrushSize} px`;
            focusMask?.renderOverlay();
            persistWorkspace();
        });

        elements.focusOverlayColor.addEventListener("input", (event) => {
            state.focusMaskOverlayColor = event.target.value;
            focusMask?.renderOverlay();
            persistWorkspace();
        });

        elements.focusBackgroundColor.addEventListener("input", (event) => {
            state.focusBackgroundColor = event.target.value;
            persistWorkspace();
            processImage();
        });

        elements.clearFocusMaskBtn.addEventListener("click", () => {
            focusMask?.clearMask();
        });

        elements.rerollLegosBtn.addEventListener("click", () => {
            rerollVariant();
        });
    }

    return {
        init
    };
}
