import { showLoading } from "../ui/modals.js";

export function createUploadFeature({ state, elements, openCropInterface, persistWorkspace = () => {} }) {
    const presets = {
        monalisa: "https://images.unsplash.com/photo-1580136579312-94651dfd596d?auto=format&fit=crop&q=80&w=450",
        sunset: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&q=80&w=450",
        flower: "https://images.unsplash.com/photo-1526047932273-341f2a7631f9?auto=format&fit=crop&q=80&w=450",
        astronaut: "https://images.unsplash.com/photo-1614728894747-a83421e2b9c9?auto=format&fit=crop&q=80&w=450"
    };

    function handleImageFile(file) {
        if (!file.type.match("image.*")) {
            return;
        }

        const reader = new FileReader();
        showLoading(elements, true);

        reader.onload = (event) => {
            state.uploadedImageSrc = event.target.result;
            persistWorkspace();
            openCropInterface(state.uploadedImageSrc);
            showLoading(elements, false);
        };

        reader.readAsDataURL(file);
    }

    function loadSample(key) {
        showLoading(elements, true);

        const image = new Image();
        image.crossOrigin = "Anonymous";
        image.onload = () => {
            state.uploadedImageSrc = presets[key];
            persistWorkspace();
            openCropInterface(presets[key]);
            showLoading(elements, false);
        };
        image.onerror = () => {
            showLoading(elements, false);
            console.warn("Sample asset request failed.");
        };
        image.src = presets[key];
    }

    function init() {
        const dropZones = [elements.dropZone, elements.previewDropZone].filter(Boolean);

        dropZones.forEach((dropZone) => {
            dropZone.addEventListener("dragover", (event) => {
                event.preventDefault();
                dropZone.classList.add("border-[#E60012]", "bg-[#E60012]/5");
            });

            dropZone.addEventListener("dragleave", () => {
                dropZone.classList.remove("border-[#E60012]", "bg-[#E60012]/5");
            });

            dropZone.addEventListener("drop", (event) => {
                event.preventDefault();
                dropZone.classList.remove("border-[#E60012]", "bg-[#E60012]/5");
                const files = event.dataTransfer.files;
                if (files.length > 0) {
                    handleImageFile(files[0]);
                }
            });

            dropZone.addEventListener("click", () => {
                elements.fileInput.click();
            });
        });

        elements.chooseImageBtn.addEventListener("click", () => {
            elements.fileInput.click();
        });

        elements.replaceImageBtn.addEventListener("click", () => {
            elements.fileInput.click();
        });

        elements.fileInput.addEventListener("change", () => {
            if (elements.fileInput.files.length > 0) {
                handleImageFile(elements.fileInput.files[0]);
            }
        });

        elements.sampleButtons.forEach((button) => {
            button.addEventListener("click", () => loadSample(button.dataset.sample));
        });
    }

    return {
        init
    };
}
