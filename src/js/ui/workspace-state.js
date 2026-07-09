export function syncWorkspacePreviewState({ state, elements }) {
    const hasImage = Boolean(state.croppedImageCanvas);

    elements.previewEmptyState.classList.toggle("hidden", hasImage);
    elements.canvasViewport.classList.toggle("hidden", !hasImage);
    elements.previewToolbar.classList.toggle("hidden", !hasImage);
    elements.statusBadge.classList.toggle("hidden", !hasImage);

    if (!hasImage) {
        elements.focusMaskOverlayContainer.classList.add("hidden");
        elements.splitOverlayContainer.classList.add("hidden");
        elements.splitDivider.classList.add("hidden");
    }
}
