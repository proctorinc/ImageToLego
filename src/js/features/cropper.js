import { hideModal, showModal } from "../ui/modals.js";
import { syncWorkspacePreviewState } from "../ui/workspace-state.js";

export function createCropperFeature({ state, elements, processImage, tabs, focusMask, persistWorkspace = () => {} }) {
    function syncAspectButtons(ratio) {
        const activeClasses = ["crop-aspect-active"];

        elements.cropAspectButtons.forEach((button) => {
            button.classList.remove(...activeClasses);
        });

        if (Number.isNaN(ratio)) {
            document.getElementById("cropAspectFree").classList.add(...activeClasses);
        } else if (ratio === 1) {
            document.getElementById("cropAspect11").classList.add(...activeClasses);
        } else if (ratio > 1.3 && ratio < 1.4) {
            document.getElementById("cropAspect43").classList.add(...activeClasses);
        } else if (ratio > 1.7) {
            document.getElementById("cropAspect169").classList.add(...activeClasses);
        }
    }

    function setCropAspect(ratio) {
        if (state.cropperInstance) {
            state.cropperInstance.setAspectRatio(ratio);
        }
        syncAspectButtons(ratio);
    }

    function closeCropInterface() {
        hideModal(elements.cropModal);
        if (state.cropperInstance) {
            state.cropperInstance.destroy();
            state.cropperInstance = null;
        }
    }

    function openCropInterface(imageSource) {
        elements.cropTargetImage.src = imageSource;
        elements.cropTargetImage.classList.remove("hidden");
        showModal(elements.cropModal);

        if (state.cropperInstance) {
            state.cropperInstance.destroy();
        }

        setTimeout(() => {
            state.cropperInstance = new window.Cropper(elements.cropTargetImage, {
                aspectRatio: state.isAspectLocked ? state.currentCols / state.currentRows : Number.NaN,
                viewMode: 1,
                autoCropArea: 0.9,
                responsive: true,
                background: false,
                modal: true
            });
        }, 150);

        syncAspectButtons(Number.NaN);
    }

    function applyCrop() {
        if (!state.cropperInstance) {
            return;
        }

        state.croppedImageCanvas = state.cropperInstance.getCroppedCanvas({
            maxWidth: 1600,
            maxHeight: 1600,
            imageSmoothingQuality: "high"
        });
        state.backgroundReplacementMode = "auto";
        focusMask?.resetMask();

        state.activeAspectRatio = state.croppedImageCanvas.height / state.croppedImageCanvas.width;

        if (state.isAspectLocked) {
            state.currentRows = Math.round(state.currentCols * state.activeAspectRatio);
            elements.studHeightSlider.value = state.currentRows;
            elements.studHeightVal.textContent = `${state.currentRows} studs`;
        }

        closeCropInterface();
        elements.uploadHero.classList.add("hidden");
        elements.studioWorkspace.classList.remove("hidden");
        syncWorkspacePreviewState({ state, elements });
        tabs.unlockTab("lego-ifying");
        tabs.activateTab("lego-ifying");
        processImage();
    }

    function init() {
        elements.cancelCropBtn.addEventListener("click", closeCropInterface);
        elements.closeCropModal.addEventListener("click", closeCropInterface);
        elements.applyCropBtn.addEventListener("click", applyCrop);
        elements.cropAspectButtons.forEach((button) => {
            button.addEventListener("click", () => {
                const rawAspect = button.dataset.cropAspect;
                const ratio = rawAspect === "free" ? Number.NaN : parseFloat(rawAspect);
                setCropAspect(ratio);
            });
        });
        elements.recropBtn.addEventListener("click", () => {
            if (state.uploadedImageSrc) {
                openCropInterface(state.uploadedImageSrc);
            }
        });
    }

    return {
        init,
        openCropInterface,
        closeCropInterface,
        setCropAspect
    };
}
