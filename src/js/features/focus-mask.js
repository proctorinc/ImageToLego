function hexToRgba(hex, alpha) {
    const normalized = hex.replace("#", "");
    const fullHex = normalized.length === 3
        ? normalized.split("").map((char) => `${char}${char}`).join("")
        : normalized;

    const r = parseInt(fullHex.slice(0, 2), 16);
    const g = parseInt(fullHex.slice(2, 4), 16);
    const b = parseInt(fullHex.slice(4, 6), 16);

    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function createFocusMaskFeature({ state, elements, persistWorkspace = () => {} }) {
    let callbacks = {
        processImage: () => {},
        debouncedProcess: () => {},
        redrawPreview: () => {}
    };
    let activePointerId = null;
    let lastPoint = null;
    let cursorPoint = null;

    function getDisplayScale() {
        if (!state.croppedImageCanvas || !elements.focusMaskOverlayCanvas.width) {
            return 1;
        }

        return elements.focusMaskOverlayCanvas.width / state.croppedImageCanvas.width;
    }

    function imagePointToOverlayPoint(point) {
        const scale = getDisplayScale();
        return {
            x: point.x * scale,
            y: point.y * scale
        };
    }

    function ensureMaskCanvas() {
        if (!state.croppedImageCanvas) {
            state.focusMaskCanvas = null;
            state.hasFocusMask = false;
            return null;
        }

        if (
            state.focusMaskCanvas
            && state.focusMaskCanvas.width === state.croppedImageCanvas.width
            && state.focusMaskCanvas.height === state.croppedImageCanvas.height
        ) {
            return state.focusMaskCanvas;
        }

        const canvas = document.createElement("canvas");
        canvas.width = state.croppedImageCanvas.width;
        canvas.height = state.croppedImageCanvas.height;
        state.focusMaskCanvas = canvas;
        state.hasFocusMask = false;
        return canvas;
    }

    function getMaskContext() {
        const maskCanvas = ensureMaskCanvas();
        return maskCanvas ? maskCanvas.getContext("2d") : null;
    }

    function setMaskPresence() {
        const maskCanvas = ensureMaskCanvas();
        if (!maskCanvas) {
            state.hasFocusMask = false;
            return;
        }

        const maskCtx = maskCanvas.getContext("2d");
        const { data } = maskCtx.getImageData(0, 0, maskCanvas.width, maskCanvas.height);
        let hasMask = false;

        for (let index = 3; index < data.length; index += 4) {
            if (data[index] > 0) {
                hasMask = true;
                break;
            }
        }

        state.hasFocusMask = hasMask;
    }

    function renderOverlay() {
        const { focusMaskOverlayCanvas, focusMaskOverlayCtx, outputCanvas, focusMaskOverlayContainer } = elements;
        const shouldShow = Boolean(
            state.croppedImageCanvas
            && state.activeTab === "image-editing"
            && state.backgroundMode === "focus-mask"
            && !state.splitMode
        );

        focusMaskOverlayContainer.classList.toggle("hidden", !shouldShow);
        if (!shouldShow) {
            focusMaskOverlayCanvas.width = 0;
            focusMaskOverlayCanvas.height = 0;
            return;
        }

        const width = outputCanvas.clientWidth;
        const height = outputCanvas.clientHeight;

        if (!width || !height) {
            return;
        }

        focusMaskOverlayContainer.style.left = `${outputCanvas.offsetLeft}px`;
        focusMaskOverlayContainer.style.top = `${outputCanvas.offsetTop}px`;
        focusMaskOverlayContainer.style.width = `${width}px`;
        focusMaskOverlayContainer.style.height = `${height}px`;
        focusMaskOverlayCanvas.width = outputCanvas.width;
        focusMaskOverlayCanvas.height = outputCanvas.height;
        focusMaskOverlayCanvas.style.width = `${width}px`;
        focusMaskOverlayCanvas.style.height = `${height}px`;
        focusMaskOverlayContainer.style.pointerEvents = "auto";
        focusMaskOverlayCanvas.style.cursor = "none";

        focusMaskOverlayCtx.clearRect(0, 0, focusMaskOverlayCanvas.width, focusMaskOverlayCanvas.height);
        focusMaskOverlayCtx.fillStyle = hexToRgba(state.focusBackgroundColor, 0.28);
        focusMaskOverlayCtx.fillRect(0, 0, focusMaskOverlayCanvas.width, focusMaskOverlayCanvas.height);

        const maskCanvas = ensureMaskCanvas();
        if (maskCanvas && state.hasFocusMask) {
            focusMaskOverlayCtx.save();
            focusMaskOverlayCtx.drawImage(maskCanvas, 0, 0, focusMaskOverlayCanvas.width, focusMaskOverlayCanvas.height);
            focusMaskOverlayCtx.globalCompositeOperation = "destination-out";
            focusMaskOverlayCtx.drawImage(maskCanvas, 0, 0, focusMaskOverlayCanvas.width, focusMaskOverlayCanvas.height);
            focusMaskOverlayCtx.restore();

            focusMaskOverlayCtx.save();
            focusMaskOverlayCtx.drawImage(maskCanvas, 0, 0, focusMaskOverlayCanvas.width, focusMaskOverlayCanvas.height);
            focusMaskOverlayCtx.globalCompositeOperation = "source-in";
            focusMaskOverlayCtx.fillStyle = hexToRgba(state.focusMaskOverlayColor, 0.3);
            focusMaskOverlayCtx.fillRect(0, 0, focusMaskOverlayCanvas.width, focusMaskOverlayCanvas.height);
            focusMaskOverlayCtx.restore();
        }

        if (cursorPoint) {
            const scale = getDisplayScale();
            const brushRadius = (state.focusMaskBrushSize * scale) / 2;
            focusMaskOverlayCtx.save();
            focusMaskOverlayCtx.beginPath();
            focusMaskOverlayCtx.arc(cursorPoint.x, cursorPoint.y, Math.max(brushRadius, 4), 0, Math.PI * 2);
            focusMaskOverlayCtx.strokeStyle = "rgba(255, 255, 255, 0.95)";
            focusMaskOverlayCtx.lineWidth = 2;
            focusMaskOverlayCtx.stroke();
            focusMaskOverlayCtx.beginPath();
            focusMaskOverlayCtx.arc(cursorPoint.x, cursorPoint.y, Math.max(brushRadius, 4), 0, Math.PI * 2);
            focusMaskOverlayCtx.strokeStyle = "rgba(35, 31, 23, 0.7)";
            focusMaskOverlayCtx.lineWidth = 1;
            focusMaskOverlayCtx.stroke();
            focusMaskOverlayCtx.restore();
        }
    }

    function getCanvasPoint(event) {
        const rect = elements.focusMaskOverlayCanvas.getBoundingClientRect();
        if (!rect.width || !rect.height || !state.croppedImageCanvas) {
            return null;
        }

        const clientX = event.clientX ?? event.touches?.[0]?.clientX;
        const clientY = event.clientY ?? event.touches?.[0]?.clientY;
        if (typeof clientX !== "number" || typeof clientY !== "number") {
            return null;
        }

        const x = ((clientX - rect.left) / rect.width) * state.croppedImageCanvas.width;
        const y = ((clientY - rect.top) / rect.height) * state.croppedImageCanvas.height;

        return {
            x: Math.max(0, Math.min(state.croppedImageCanvas.width, x)),
            y: Math.max(0, Math.min(state.croppedImageCanvas.height, y))
        };
    }

    function applyStroke(startPoint, endPoint = startPoint) {
        const maskCtx = getMaskContext();
        if (!maskCtx) {
            return;
        }

        maskCtx.save();
        maskCtx.lineCap = "round";
        maskCtx.lineJoin = "round";
        maskCtx.lineWidth = state.focusMaskBrushSize;
        maskCtx.globalCompositeOperation = state.focusMaskIsErasing ? "destination-out" : "source-over";
        maskCtx.strokeStyle = "rgba(255, 255, 255, 1)";
        maskCtx.fillStyle = "rgba(255, 255, 255, 1)";
        maskCtx.beginPath();
        maskCtx.moveTo(startPoint.x, startPoint.y);
        maskCtx.lineTo(endPoint.x, endPoint.y);
        maskCtx.stroke();
        maskCtx.beginPath();
        maskCtx.arc(endPoint.x, endPoint.y, state.focusMaskBrushSize / 2, 0, Math.PI * 2);
        maskCtx.fill();
        maskCtx.restore();

        setMaskPresence();
        renderOverlay();
        callbacks.debouncedProcess();
    }

    function handlePointerDown(event) {
        if (
            state.backgroundMode !== "focus-mask"
            || state.activeTab !== "image-editing"
            || state.splitMode
        ) {
            return;
        }

        const point = getCanvasPoint(event);
        if (!point) {
            return;
        }

        activePointerId = event.pointerId;
        lastPoint = point;
        cursorPoint = imagePointToOverlayPoint(point);
        elements.focusMaskOverlayCanvas.setPointerCapture(event.pointerId);
        applyStroke(point);
        event.preventDefault();
    }

    function handlePointerMove(event) {
        if (activePointerId === null || event.pointerId !== activePointerId) {
            return;
        }

        const point = getCanvasPoint(event);
        if (!point || !lastPoint) {
            return;
        }

        cursorPoint = imagePointToOverlayPoint(point);
        applyStroke(lastPoint, point);
        lastPoint = point;
        event.preventDefault();
    }

    function finishStroke(event) {
        if (activePointerId === null || (event.pointerId !== undefined && event.pointerId !== activePointerId)) {
            return;
        }

        activePointerId = null;
        lastPoint = null;
        persistWorkspace();
        callbacks.processImage();
    }

    function handlePointerHover(event) {
        if (state.backgroundMode !== "focus-mask" || state.activeTab !== "image-editing" || state.splitMode) {
            cursorPoint = null;
            renderOverlay();
            return;
        }

        const point = getCanvasPoint(event);
        if (!point) {
            return;
        }

        cursorPoint = imagePointToOverlayPoint(point);
        renderOverlay();
    }

    function handlePointerLeave() {
        cursorPoint = null;
        renderOverlay();
    }

    function clearMask({ shouldProcess = true } = {}) {
        const maskCanvas = ensureMaskCanvas();
        if (!maskCanvas) {
            return;
        }

        maskCanvas.getContext("2d").clearRect(0, 0, maskCanvas.width, maskCanvas.height);
        state.hasFocusMask = false;
        renderOverlay();
        persistWorkspace();
        if (shouldProcess) {
            callbacks.processImage();
        }
    }

    function resetMask() {
        state.focusMaskCanvas = null;
        state.hasFocusMask = false;
        renderOverlay();
        persistWorkspace();
    }

    function setCallbacks(nextCallbacks) {
        callbacks = {
            ...callbacks,
            ...nextCallbacks
        };
    }

    function init() {
        elements.focusMaskOverlayCanvas.addEventListener("pointerdown", handlePointerDown);
        elements.focusMaskOverlayCanvas.addEventListener("pointermove", handlePointerMove);
        elements.focusMaskOverlayCanvas.addEventListener("pointerup", finishStroke);
        elements.focusMaskOverlayCanvas.addEventListener("pointercancel", finishStroke);
        elements.focusMaskOverlayCanvas.addEventListener("pointerenter", handlePointerHover);
        elements.focusMaskOverlayCanvas.addEventListener("pointerleave", handlePointerLeave);
        elements.focusMaskOverlayCanvas.addEventListener("pointermove", handlePointerHover);
        window.addEventListener("resize", renderOverlay);
    }

    return {
        init,
        setCallbacks,
        ensureMaskCanvas,
        renderOverlay,
        clearMask,
        resetMask
    };
}
