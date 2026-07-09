import { BASE_PLATE_OPTIONS, BRICK_PRESETS, normalizePlateIdsForBase } from "../constants/lego.js";
import { syncWorkspacePreviewState } from "../ui/workspace-state.js";

const STORAGE_KEY = "brickify-studio-state-v1";
const STORAGE_VERSION = 2;
const ASSET_DB_NAME = "brickify-studio-assets";
const ASSET_DB_VERSION = 1;
const ASSET_STORE_NAME = "workspace-assets";
const UPLOADED_IMAGE_KEY = "uploaded-image-src";
const CROPPED_IMAGE_KEY = "cropped-image-blob";
const FOCUS_MASK_KEY = "focus-mask-blob";

function getStorage() {
    try {
        return window.localStorage;
    } catch (error) {
        console.warn("Local storage unavailable:", error);
        return null;
    }
}

function loadImage(src) {
    return new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = src;
    });
}

async function dataUrlToCanvas(src) {
    if (!src) {
        return null;
    }

    const image = await loadImage(src);
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    canvas.width = image.width;
    canvas.height = image.height;
    context.drawImage(image, 0, 0);
    return canvas;
}

function canvasToBlob(canvas) {
    if (!canvas) {
        return Promise.resolve(null);
    }

    return new Promise((resolve) => {
        canvas.toBlob((blob) => {
            if (!blob) {
                console.warn("Could not serialize canvas.");
            }

            resolve(blob);
        }, "image/png");
    });
}

async function blobToCanvas(blob) {
    if (!blob) {
        return null;
    }

    const objectUrl = URL.createObjectURL(blob);

    try {
        const image = await loadImage(objectUrl);
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d");
        canvas.width = image.width;
        canvas.height = image.height;
        context.drawImage(image, 0, 0);
        return canvas;
    } finally {
        URL.revokeObjectURL(objectUrl);
    }
}

function openAssetDatabase() {
    return new Promise((resolve, reject) => {
        if (!("indexedDB" in window)) {
            resolve(null);
            return;
        }

        const request = window.indexedDB.open(ASSET_DB_NAME, ASSET_DB_VERSION);

        request.onupgradeneeded = () => {
            const database = request.result;
            if (!database.objectStoreNames.contains(ASSET_STORE_NAME)) {
                database.createObjectStore(ASSET_STORE_NAME);
            }
        };

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

async function withAssetStore(mode, callback) {
    const database = await openAssetDatabase();
    if (!database) {
        return null;
    }

    return new Promise((resolve, reject) => {
        const transaction = database.transaction(ASSET_STORE_NAME, mode);
        const store = transaction.objectStore(ASSET_STORE_NAME);
        let request = null;

        try {
            request = callback(store);
        } catch (error) {
            reject(error);
            return;
        }

        transaction.oncomplete = () => resolve(request?.result ?? null);
        transaction.onerror = () => reject(transaction.error || request?.error);
        transaction.onabort = () => reject(transaction.error || request?.error);
    });
}

function saveAsset(key, value) {
    return withAssetStore("readwrite", (store) => {
        if (value === null || typeof value === "undefined") {
            return store.delete(key);
        }

        return store.put(value, key);
    });
}

function loadAsset(key) {
    return withAssetStore("readonly", (store) => store.get(key));
}

function clearAssetStore() {
    return withAssetStore("readwrite", (store) => store.clear());
}

function safeParse(rawValue) {
    if (!rawValue) {
        return null;
    }

    try {
        return JSON.parse(rawValue);
    } catch (error) {
        console.warn("Could not parse saved workspace:", error);
        return null;
    }
}

function syncSlider(slider, label, value, suffix) {
    slider.value = String(value);
    label.textContent = `${value} ${suffix}`;
}

function syncToggleContainer(container, enabled) {
    container.classList.toggle("opacity-40", !enabled);
    container.classList.toggle("pointer-events-none", !enabled);
}

function syncBackgroundModeUI(elements, state) {
    const isKeep = state.backgroundMode === "keep";
    const isRemove = state.backgroundMode === "remove";
    const isFocus = state.backgroundMode === "focus-mask";

    elements.bgStatusBadge.textContent = isKeep ? "Keep" : isRemove ? "Remove" : "Focus";
    elements.bgStatusBadge.classList.toggle("text-neutral-500", isKeep);
    elements.bgStatusBadge.classList.toggle("text-[#0055A5]", isRemove);
    elements.bgStatusBadge.classList.toggle("text-[#E60012]", isFocus);
    elements.bgHelpText.textContent = isKeep
        ? "The original photo background is being kept as-is before LEGO conversion."
        : isRemove
            ? "Background removal is on. The image preview shows the edited version before LEGO conversion. Adjust tolerance if the mask removes too much or too little."
            : "Paint the parts you want to keep detailed and colorful. Everything outside the highlight becomes one background color before LEGO conversion.";

    [
        [elements.bgModeKeepBtn, isKeep],
        [elements.bgModeRemoveBtn, isRemove],
        [elements.bgModeFocusBtn, isFocus],
        [elements.focusPaintBtn, !state.focusMaskIsErasing],
        [elements.focusEraseBtn, state.focusMaskIsErasing]
    ].forEach(([button, active]) => {
        if (!button) {
            return;
        }

        button.classList.toggle("toggle-active", active);
        button.classList.toggle("text-black", active);
        button.classList.toggle("text-neutral-600", !active);
    });

    elements.bgRemovalControls.classList.toggle("hidden", !isRemove);
    syncToggleContainer(elements.bgRemovalControls, isRemove);
    elements.focusMaskControls.classList.toggle("hidden", !isFocus);
    syncToggleContainer(elements.focusMaskControls, isFocus);
}

function resolvePresetValue(activePlateIds) {
    const selectedIds = [...activePlateIds].sort().join(",");
    const presetMatch = Object.entries(BRICK_PRESETS).find(([, plateIds]) => plateIds.slice().sort().join(",") === selectedIds);
    return presetMatch ? presetMatch[0] : "custom";
}

function normalizeDimensionForBase(value, basePlateId) {
    if (basePlateId !== "2x2") {
        return value;
    }

    return value % 2 === 0 ? value : value + 1;
}

export function hydratePersistedControls({ state, elements }) {
    state.currentCols = normalizeDimensionForBase(state.currentCols, state.basePlateId);
    state.currentRows = normalizeDimensionForBase(state.currentRows, state.basePlateId);
    syncSlider(elements.studWidthSlider, elements.studWidthVal, state.currentCols, "studs");
    syncSlider(elements.studHeightSlider, elements.studHeightVal, state.currentRows, "studs");
    syncSlider(elements.targetColorsSlider, elements.targetColorsVal, state.colorPaletteCount, "max colors");
    elements.colorCountBadge.textContent = `${state.colorPaletteCount} Colors`;
    elements.studWidthSlider.step = state.basePlateId === "2x2" ? "2" : "1";
    elements.studHeightSlider.step = state.basePlateId === "2x2" ? "2" : "1";

    elements.lockAspectCheck.checked = state.isAspectLocked;
    elements.studHeightSlider.disabled = state.isAspectLocked;
    elements.heightSliderWrapper.classList.toggle("opacity-50", state.isAspectLocked);

    elements.saliencyToggle.checked = state.useSaliency;
    syncToggleContainer(elements.saliencyControls, state.useSaliency);
    elements.saliencyThresholdSlider.value = String(state.saliencyThreshold);
    elements.saliencyThresholdVal.textContent = state.saliencyThreshold.toFixed(2);

    syncBackgroundModeUI(elements, state);
    elements.bgToleranceSlider.value = String(state.backgroundTolerance);
    elements.bgToleranceVal.textContent = String(state.backgroundTolerance);
    elements.bgPreviewColor.style.backgroundColor = `rgb(${state.backgroundColor.r}, ${state.backgroundColor.g}, ${state.backgroundColor.b})`;
    elements.bgReplacementColor.value = state.backgroundReplacementColor;
    elements.focusBrushSizeSlider.value = String(state.focusMaskBrushSize);
    elements.focusBrushSizeVal.textContent = `${state.focusMaskBrushSize} px`;
    elements.focusOverlayColor.value = state.focusMaskOverlayColor;
    elements.focusBackgroundColor.value = state.focusBackgroundColor;
    elements.basePlateSelector.value = state.basePlateId;

    elements.contrastSlider.value = String(state.contrast);
    elements.saturationSlider.value = String(state.saturation);

    elements.studStyleRadios.forEach((radio) => {
        radio.checked = radio.value === state.currentStyle;
    });

    elements.sizeCheckboxes.forEach((checkbox) => {
        const plateId = checkbox.getAttribute("data-plate");
        const allowedByBase = normalizePlateIdsForBase([plateId], state.basePlateId).includes(plateId);
        checkbox.checked = state.activePlateIds.has(plateId);
        checkbox.disabled = !allowedByBase;
        checkbox.closest("label")?.classList.toggle("opacity-40", !allowedByBase);
        checkbox.closest("label")?.classList.toggle("cursor-not-allowed", !allowedByBase);
    });

    const presetValue = state.platePreset || resolvePresetValue(state.activePlateIds);
    elements.platePresetSelector.value = presetValue;
    elements.customSizesPanel.classList.toggle("hidden", presetValue !== "custom");
    if (elements.plateDetails) {
        elements.plateDetails.open = presetValue === "custom";
    }

    elements.debugSaliencyBtn.textContent = `Visualize Map: ${state.debugSaliency ? "ON" : "OFF"}`;
    elements.debugSaliencyBtn.classList.toggle("text-[#E60012]", state.debugSaliency);
    elements.debugSaliencyBtn.classList.toggle("border-[#E60012]", state.debugSaliency);
}

export async function saveWorkspaceSnapshot({ state }) {
    const storage = getStorage();
    if (!storage) {
        return;
    }

    const snapshot = {
        storageVersion: STORAGE_VERSION,
        activeTab: state.activeTab,
        unlockedTabs: [...state.unlockedTabs],
        hasRenderedOutput: state.hasRenderedOutput,
        activeAspectRatio: state.activeAspectRatio,
        currentCols: state.currentCols,
        currentRows: state.currentRows,
        colorPaletteCount: state.colorPaletteCount,
        currentStyle: state.currentStyle,
        isAspectLocked: state.isAspectLocked,
        splitMode: state.splitMode,
        previewMode: state.previewMode,
        dividerPercent: state.dividerPercent,
        activePlateIds: [...state.activePlateIds],
        useSaliency: state.useSaliency,
        saliencyThreshold: state.saliencyThreshold,
        debugSaliency: state.debugSaliency,
        variantSeed: state.variantSeed,
        backgroundMode: state.backgroundMode,
        backgroundTolerance: state.backgroundTolerance,
        backgroundColor: state.backgroundColor,
        backgroundReplacementColor: state.backgroundReplacementColor,
        backgroundReplacementMode: state.backgroundReplacementMode,
        focusMaskBrushSize: state.focusMaskBrushSize,
        focusMaskOverlayColor: state.focusMaskOverlayColor,
        focusMaskIsErasing: state.focusMaskIsErasing,
        focusBackgroundColor: state.focusBackgroundColor,
        hasFocusMask: state.hasFocusMask,
        contrast: state.contrast,
        saturation: state.saturation,
        platePreset: state.platePreset,
        basePlateId: state.basePlateId,
        hasUploadedImage: Boolean(state.uploadedImageSrc),
        hasCroppedImage: Boolean(state.croppedImageCanvas)
    };

    try {
        storage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    } catch (error) {
        console.warn("Could not save workspace settings:", error);
        return;
    }

    try {
        const croppedImageBlob = await canvasToBlob(state.croppedImageCanvas);
        const focusMaskBlob = await canvasToBlob(state.focusMaskCanvas);

        await Promise.all([
            saveAsset(UPLOADED_IMAGE_KEY, state.uploadedImageSrc || null),
            saveAsset(CROPPED_IMAGE_KEY, croppedImageBlob),
            saveAsset(FOCUS_MASK_KEY, state.hasFocusMask ? focusMaskBlob : null)
        ]);
    } catch (error) {
        console.warn("Could not save workspace assets:", error);
    }
}

export async function restoreWorkspaceSnapshot({ state, elements }) {
    const storage = getStorage();
    if (!storage) {
        return false;
    }

    const snapshot = safeParse(storage.getItem(STORAGE_KEY));
    if (!snapshot) {
        return false;
    }

    state.activeTab = "image-editing";
    state.unlockedTabs = new Set(["image-editing"]);
    state.hasRenderedOutput = Boolean(snapshot.hasRenderedOutput);
    state.activeAspectRatio = snapshot.activeAspectRatio || state.activeAspectRatio;
    state.currentCols = snapshot.currentCols || state.currentCols;
    state.currentRows = snapshot.currentRows || state.currentRows;
    state.colorPaletteCount = snapshot.colorPaletteCount || state.colorPaletteCount;
    state.currentStyle = snapshot.currentStyle || state.currentStyle;
    state.isAspectLocked = typeof snapshot.isAspectLocked === "boolean" ? snapshot.isAspectLocked : state.isAspectLocked;
    state.splitMode = Boolean(snapshot.splitMode);
    state.previewMode = snapshot.previewMode || state.previewMode;
    state.dividerPercent = typeof snapshot.dividerPercent === "number" ? snapshot.dividerPercent : state.dividerPercent;
    state.activePlateIds = new Set(snapshot.activePlateIds || [...state.activePlateIds]);
    state.useSaliency = typeof snapshot.useSaliency === "boolean" ? snapshot.useSaliency : state.useSaliency;
    state.saliencyThreshold = typeof snapshot.saliencyThreshold === "number" ? snapshot.saliencyThreshold : state.saliencyThreshold;
    state.debugSaliency = Boolean(snapshot.debugSaliency);
    state.variantSeed = snapshot.variantSeed || state.variantSeed;
    state.backgroundMode = snapshot.backgroundMode
        || (snapshot.useBackgroundRemoval ? "remove" : "keep");
    state.backgroundTolerance = typeof snapshot.backgroundTolerance === "number" ? snapshot.backgroundTolerance : state.backgroundTolerance;
    state.backgroundColor = snapshot.backgroundColor || state.backgroundColor;
    state.backgroundReplacementColor = snapshot.backgroundReplacementColor || state.backgroundReplacementColor;
    state.backgroundReplacementMode = snapshot.backgroundReplacementMode || state.backgroundReplacementMode;
    state.focusMaskBrushSize = typeof snapshot.focusMaskBrushSize === "number" ? snapshot.focusMaskBrushSize : state.focusMaskBrushSize;
    state.focusMaskOverlayColor = snapshot.focusMaskOverlayColor || state.focusMaskOverlayColor;
    state.focusMaskIsErasing = typeof snapshot.focusMaskIsErasing === "boolean" ? snapshot.focusMaskIsErasing : state.focusMaskIsErasing;
    state.focusBackgroundColor = snapshot.focusBackgroundColor || state.focusBackgroundColor;
    state.hasFocusMask = Boolean(snapshot.hasFocusMask);
    state.contrast = snapshot.contrast || state.contrast;
    state.saturation = snapshot.saturation || state.saturation;
    state.platePreset = snapshot.platePreset || state.platePreset;
    state.basePlateId = BASE_PLATE_OPTIONS.includes(snapshot.basePlateId) ? snapshot.basePlateId : state.basePlateId;
    state.currentCols = normalizeDimensionForBase(state.currentCols, state.basePlateId);
    state.currentRows = normalizeDimensionForBase(state.currentRows, state.basePlateId);
    state.activePlateIds = new Set(normalizePlateIdsForBase([...state.activePlateIds], state.basePlateId));

    hydratePersistedControls({ state, elements });

    let restoredUploadedImageSrc = snapshot.uploadedImageSrc || null;
    let restoredCroppedImageCanvas = null;
    let restoredFocusMaskCanvas = null;

    if (snapshot.storageVersion >= STORAGE_VERSION) {
        try {
            const [uploadedImageSrc, croppedImageBlob, focusMaskBlob] = await Promise.all([
                loadAsset(UPLOADED_IMAGE_KEY),
                loadAsset(CROPPED_IMAGE_KEY),
                loadAsset(FOCUS_MASK_KEY)
            ]);

            restoredUploadedImageSrc = uploadedImageSrc || null;
            restoredCroppedImageCanvas = await blobToCanvas(croppedImageBlob);
            restoredFocusMaskCanvas = await blobToCanvas(focusMaskBlob);
        } catch (error) {
            console.warn("Could not restore saved workspace assets:", error);
        }
    }

    if (!restoredCroppedImageCanvas && snapshot.croppedImageSrc) {
        try {
            restoredCroppedImageCanvas = await dataUrlToCanvas(snapshot.croppedImageSrc);
        } catch (error) {
            console.warn("Could not restore legacy cropped image:", error);
        }
    }

    state.uploadedImageSrc = restoredUploadedImageSrc;
    state.croppedImageCanvas = restoredCroppedImageCanvas;
    state.focusMaskCanvas = restoredFocusMaskCanvas;
    if (!state.focusMaskCanvas) {
        state.hasFocusMask = false;
    }

    if (
        state.focusMaskCanvas
        && state.croppedImageCanvas
        && (
            state.focusMaskCanvas.width !== state.croppedImageCanvas.width
            || state.focusMaskCanvas.height !== state.croppedImageCanvas.height
        )
    ) {
        state.focusMaskCanvas = null;
        state.hasFocusMask = false;
    }

    if (!state.uploadedImageSrc && !state.croppedImageCanvas) {
        syncWorkspacePreviewState({ state, elements });
        return false;
    }

    elements.uploadHero.classList.add("hidden");
    elements.studioWorkspace.classList.remove("hidden");

    state.activeTab = state.croppedImageCanvas ? (snapshot.activeTab || "lego-ifying") : "image-editing";
    state.unlockedTabs = new Set(snapshot.unlockedTabs || ["image-editing", "lego-ifying"]);
    state.unlockedTabs.add("image-editing");
    if (state.croppedImageCanvas) {
        state.unlockedTabs.add("lego-ifying");
    }
    syncWorkspacePreviewState({ state, elements });
    return true;
}

export async function clearWorkspaceSnapshot() {
    const storage = getStorage();
    if (!storage) {
        return;
    }

    storage.removeItem(STORAGE_KEY);

    try {
        await clearAssetStore();
    } catch (error) {
        console.warn("Could not clear workspace assets:", error);
    }
}
