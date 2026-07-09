import { getElements } from "./dom/elements.js";
import { createAppState } from "./state/app-state.js";
import { createImageProcessor } from "./render/process-image.js";
import { createSplitViewFeature } from "./features/split-view.js";
import { createCropperFeature } from "./features/cropper.js";
import { createUploadFeature } from "./features/upload.js";
import { createControlsFeature } from "./features/controls.js";
import { createExportFeature } from "./features/export.js";
import { createTabsFeature } from "./features/tabs.js";
import { createFocusMaskFeature } from "./features/focus-mask.js";
import { restoreWorkspaceSnapshot, saveWorkspaceSnapshot } from "./state/local-storage.js";
import { initLegoBackground } from "./ui/lego-background.js";
import { toggleHelpModal } from "./ui/modals.js";
import { syncWorkspacePreviewState } from "./ui/workspace-state.js";

async function initApp() {
    initLegoBackground();

    const state = createAppState();
    const elements = getElements();
    const persistWorkspace = () => saveWorkspaceSnapshot({ state });

    const splitView = createSplitViewFeature({
        state,
        elements,
        redrawPreview: () => processor.redrawPreview(),
        persistWorkspace
    });

    const tabs = createTabsFeature({
        state,
        elements,
        onTabChange: (tabId) => splitView.handleTabChange(tabId),
        persistWorkspace
    });

    const focusMask = createFocusMaskFeature({
        state,
        elements,
        persistWorkspace
    });

    const processor = createImageProcessor({
        state,
        elements,
        splitView,
        tabs,
        focusMask,
        persistWorkspace
    });

    focusMask.setCallbacks({
        processImage: processor.processImage,
        debouncedProcess: processor.debouncedProcess,
        redrawPreview: processor.redrawPreview
    });

    const cropper = createCropperFeature({
        state,
        elements,
        processImage: processor.processImage,
        tabs,
        focusMask,
        persistWorkspace
    });

    const upload = createUploadFeature({
        state,
        elements,
        openCropInterface: cropper.openCropInterface,
        persistWorkspace
    });

    const controls = createControlsFeature({
        state,
        elements,
        processImage: processor.processImage,
        debouncedProcess: processor.debouncedProcess,
        redrawPreview: processor.redrawPreview,
        rerollVariant: processor.rerollVariant,
        focusMask,
        persistWorkspace
    });

    const exporter = createExportFeature({
        state,
        elements
    });

    elements.quickHelpBtn.addEventListener("click", () => toggleHelpModal(elements, true));
    elements.closeHelpModal.addEventListener("click", () => toggleHelpModal(elements, false));
    elements.closeHelpModalBtn.addEventListener("click", () => toggleHelpModal(elements, false));

    splitView.init();
    tabs.init();
    focusMask.init();
    cropper.init();
    upload.init();
    controls.init();
    exporter.init();

    const restored = await restoreWorkspaceSnapshot({ state, elements });
    if (!restored) {
        elements.uploadHero.classList.add("hidden");
        elements.studioWorkspace.classList.remove("hidden");
        state.activeTab = "image-editing";
    }
    syncWorkspacePreviewState({ state, elements });
    tabs.syncTabs();
    splitView.syncViewState();
    if (restored) {
        processor.processImage();
    } else {
        persistWorkspace();
    }
}

window.addEventListener("load", initApp);
