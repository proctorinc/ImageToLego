export function createSplitViewFeature({ state, elements, redrawPreview, persistWorkspace = () => {} }) {
    function syncPrimaryButtonLabel() {
        elements.viewPrimaryLabel.textContent = state.activeTab === "image-editing" ? "Original Image" : "Lego Grid";
    }

    function syncViewButtons() {
        syncPrimaryButtonLabel();

        const primaryActive = !state.splitMode;
        elements.viewLegoBtn.classList.toggle("toggle-active", primaryActive);
        elements.viewLegoBtn.classList.toggle("text-black", primaryActive);
        elements.viewLegoBtn.classList.toggle("text-neutral-600", !primaryActive);
        elements.viewSplitBtn.classList.toggle("toggle-active", state.splitMode);
        elements.viewSplitBtn.classList.toggle("text-black", state.splitMode);
        elements.viewSplitBtn.classList.toggle("text-neutral-600", !state.splitMode);
    }

    function syncOverlayBounds() {
        const width = elements.outputCanvas.clientWidth;
        const height = elements.outputCanvas.clientHeight;

        if (!width || !height) {
            return {
                width: 0,
                height: 0,
                left: 0,
                top: 0
            };
        }

        const left = elements.outputCanvas.offsetLeft;
        const top = elements.outputCanvas.offsetTop;

        elements.splitOverlayContainer.style.left = `${left}px`;
        elements.splitOverlayContainer.style.top = `${top}px`;
        elements.splitOverlayContainer.style.width = `${width}px`;
        elements.splitOverlayContainer.style.height = `${height}px`;
        elements.splitDivider.style.top = `${top}px`;
        elements.splitDivider.style.height = `${height}px`;

        return { width, height, left, top };
    }

    function positionDivider() {
        if (!state.splitMode) {
            return;
        }

        const { width, left } = syncOverlayBounds();
        if (!width) {
            return;
        }

        const clipWidth = (width * state.dividerPercent) / 100;
        elements.splitDivider.style.left = `${left + clipWidth}px`;
    }

    function renderSplitOverlay(outputWidth = elements.outputCanvas.width, outputHeight = elements.outputCanvas.height) {
        if (!state.splitMode || !state.croppedImageCanvas || !outputWidth || !outputHeight) {
            return;
        }

        requestAnimationFrame(() => {
            if (!state.splitMode || !state.croppedImageCanvas) {
                return;
            }

            const { width: displayWidth, height: displayHeight } = syncOverlayBounds();
            if (!displayWidth || !displayHeight) {
                return;
            }

            const clipWidth = (outputWidth * state.dividerPercent) / 100;

            elements.splitCanvas.width = outputWidth;
            elements.splitCanvas.height = outputHeight;
            elements.splitCanvas.style.width = `${displayWidth}px`;
            elements.splitCanvas.style.height = `${displayHeight}px`;
            elements.splitCtx.clearRect(0, 0, outputWidth, outputHeight);
            elements.splitCtx.save();
            elements.splitCtx.beginPath();
            elements.splitCtx.rect(0, 0, clipWidth, outputHeight);
            elements.splitCtx.clip();
            elements.splitCtx.drawImage(state.croppedImageCanvas, 0, 0, outputWidth, outputHeight);
            elements.splitCtx.restore();

            positionDivider();
        });
    }

    function setupSplitScreenDraggability() {
        let isDraggingDivider = false;

        function startDrag(event) {
            isDraggingDivider = true;
            event.preventDefault();
        }

        function drag(event) {
            if (!isDraggingDivider) {
                return;
            }

            const rect = elements.outputCanvas.getBoundingClientRect();
            let clientX = event.clientX;

            if (event.touches && event.touches.length > 0) {
                clientX = event.touches[0].clientX;
            }

            let percent = ((clientX - rect.left) / rect.width) * 100;
            percent = Math.max(0, Math.min(100, percent));
            state.dividerPercent = percent;
            renderSplitOverlay();
            persistWorkspace();
        }

        function endDrag() {
            isDraggingDivider = false;
        }

        elements.splitDivider.addEventListener("mousedown", startDrag);
        elements.splitDivider.addEventListener("touchstart", startDrag, { passive: false });
        window.addEventListener("mousemove", drag);
        window.addEventListener("touchmove", drag, { passive: false });
        window.addEventListener("mouseup", endDrag);
        window.addEventListener("touchend", endDrag);
    }

    function activatePrimaryView() {
        state.splitMode = false;
        state.previewMode = state.activeTab === "image-editing" ? "original" : "lego";
        elements.splitOverlayContainer.classList.add("hidden");
        elements.splitDivider.classList.add("hidden");
        syncViewButtons();
        redrawPreview();
        persistWorkspace();
    }

    function activateSplitView() {
        state.splitMode = true;
        state.dividerPercent = 50;
        elements.splitOverlayContainer.classList.remove("hidden");
        elements.splitDivider.classList.remove("hidden");
        syncViewButtons();
        redrawPreview();
        persistWorkspace();
    }

    function handleTabChange(tabId) {
        state.splitMode = false;
        state.previewMode = tabId === "image-editing" ? "original" : "lego";
        elements.splitOverlayContainer.classList.add("hidden");
        elements.splitDivider.classList.add("hidden");
        syncViewButtons();
        redrawPreview();
        persistWorkspace();
    }

    function syncViewState() {
        elements.splitOverlayContainer.classList.toggle("hidden", !state.splitMode);
        elements.splitDivider.classList.toggle("hidden", !state.splitMode);
        syncViewButtons();
    }

    function init() {
        syncViewState();
        elements.viewLegoBtn.addEventListener("click", activatePrimaryView);
        elements.viewSplitBtn.addEventListener("click", activateSplitView);
        setupSplitScreenDraggability();
        window.addEventListener("resize", () => renderSplitOverlay());
    }

    return {
        init,
        handleTabChange,
        syncViewState,
        syncOverlayBounds,
        renderSplitOverlay,
        positionDivider
    };
}
