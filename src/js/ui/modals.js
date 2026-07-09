export function showModal(element) {
    element.classList.remove("opacity-0", "pointer-events-none");
}

export function hideModal(element) {
    element.classList.add("opacity-0", "pointer-events-none");
}

export function toggleHelpModal(elements, show) {
    if (show) {
        showModal(elements.helpModal);
        return;
    }

    hideModal(elements.helpModal);
}

export function showLoading(elements, show) {
    if (show) {
        elements.loadingOverlay.classList.remove("opacity-0", "pointer-events-none");
        return;
    }

    elements.loadingOverlay.classList.add("opacity-0", "pointer-events-none");
}
