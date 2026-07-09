export function updateInventoryUI(elements, partsList) {
    elements.inventoryContainer.innerHTML = "";

    const sortedParts = Object.keys(partsList).sort(
        (a, b) => partsList[b].count - partsList[a].count
    );

    if (elements.metricColorsUsed) {
        elements.metricColorsUsed.textContent = sortedParts.length;
    }
    elements.summaryColors.textContent = sortedParts.length;

    if (sortedParts.length === 0) {
        elements.inventoryContainer.innerHTML = '<div class="text-center py-8 text-neutral-400 text-xs italic">No pieces calculated.</div>';
        return;
    }

    sortedParts.forEach((key) => {
        const part = partsList[key];
        const colorHex = `rgb(${part.lego.r},${part.lego.g},${part.lego.b})`;
        const card = document.createElement("div");
        card.className = "inventory-card flex items-center gap-3 bg-white p-3 rounded-2xl border border-[rgba(87,74,48,0.14)] hover:border-[rgba(87,74,48,0.24)] transition-all shadow-[0_10px_22px_rgba(54,42,19,0.06)] shrink-0";

        card.innerHTML = `
            <div class="piece-color w-7 h-7 rounded-full shadow-md border border-[rgba(0,0,0,0.12)] shrink-0 relative flex items-center justify-center" style="background-color: ${colorHex}">
                <span class="w-2.5 h-2.5 rounded-full bg-white/15 border border-white/5 shadow-inner"></span>
            </div>
            <div class="flex-1 min-w-0">
                <div class="flex items-center justify-between">
                    <span class="part-name text-[10px] font-bold text-black truncate pr-2 block" title="${part.lego.name}">${key}</span>
                    <span class="part-qty text-xs font-black text-[#E60012] font-mono shrink-0">x${part.count}</span>
                </div>
                <div class="part-meta flex justify-between items-center text-[9px] text-neutral-500 font-semibold uppercase">
                    <span>Lego Color ID: #${part.lego.id}</span>
                    <span>Equiv 1x1: ${part.count * part.equivUnits}</span>
                </div>
            </div>
        `;

        elements.inventoryContainer.appendChild(card);
    });
}
