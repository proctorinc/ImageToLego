export function updateResolutionMetrics(elements, cols, rows, totalLegoPieces) {
    elements.resolutionInfo.textContent = `${cols} x ${rows}`;
    if (elements.metricTotalBricks) {
        elements.metricTotalBricks.textContent = totalLegoPieces;
    }
    elements.summaryTotalPieces.textContent = totalLegoPieces;
}

export function calculatePhysicalSizes(elements, cols, rows) {
    const widthCm = cols * 0.8;
    const heightCm = rows * 0.8;
    const widthInches = (widthCm * 0.393701).toFixed(1);
    const heightInches = (heightCm * 0.393701).toFixed(1);

    elements.inchMetricInfo.innerHTML = `${widthInches}" &times; ${heightInches}" <span class="text-neutral-500 font-semibold">(${widthCm.toFixed(0)}cm &times; ${heightCm.toFixed(0)}cm)</span>`;

    const weightG = Math.round(cols * rows * 0.12);
    elements.summaryWeight.textContent = `${weightG}g (${(weightG / 1000).toFixed(2)}kg)`;
}
