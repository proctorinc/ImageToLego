export function createExportFeature({ state, elements }) {
    function downloadPng() {
        if (!state.croppedImageCanvas) {
            return;
        }

        const url = elements.outputCanvas.toDataURL("image/png");
        const link = document.createElement("a");
        link.download = `brick_mosaic_${state.currentCols}x${state.currentRows}.png`;
        link.href = url;
        link.click();
    }

    function exportCsv() {
        if (!state.croppedImageCanvas) {
            return;
        }

        const rows = [["Lego Color Name & Size", "Lego Color ID", "Quantity Pieces Needed", "Equivalent 1x1 Units"]];
        const cards = elements.inventoryContainer.querySelectorAll(".inventory-card");

        cards.forEach((card) => {
            const nameAndSize = card.querySelector(".part-name").textContent;
            const quantity = card.querySelector(".part-qty").textContent.replace("x", "");
            const textSpan = card.querySelector(".part-meta").textContent;
            const id = textSpan.split("#")[1] || "N/A";
            const equivUnits = textSpan.split("Equiv 1x1: ")[1] || "N/A";
            rows.push([`"${nameAndSize}"`, id, quantity, equivUnits]);
        });

        const csvContent = `data:text/csv;charset=utf-8,${rows.map((row) => row.join(",")).join("\n")}`;
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `brickify_materials_inventory_${state.currentCols}x${state.currentRows}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    function printInstructions() {
        if (!state.croppedImageCanvas) {
            return;
        }

        elements.printImage.src = elements.outputCanvas.toDataURL("image/png");
        elements.printGridSize.textContent = `${state.currentCols} x ${state.currentRows}`;
        elements.printTotalPieces.textContent = state.currentCols * state.currentRows;
        elements.printDate.textContent = `Generated: ${new Date().toLocaleDateString()}`;
        elements.printPartsList.innerHTML = "";

        const cards = elements.inventoryContainer.querySelectorAll(".inventory-card");
        cards.forEach((card) => {
            const name = card.querySelector(".part-name").textContent;
            const qty = card.querySelector(".part-qty").textContent;
            const styleBg = card.querySelector(".piece-color").style.backgroundColor;

            const item = document.createElement("div");
            item.className = "flex items-center justify-between border-b pb-1 mb-1 font-mono text-xs";
            item.innerHTML = `
                <div class="flex items-center gap-2">
                    <span class="w-3.5 h-3.5 rounded-sm border inline-block" style="background-color: ${styleBg}"></span>
                    <span>${name}</span>
                </div>
                <strong>${qty}</strong>
            `;
            elements.printPartsList.appendChild(item);
        });

        elements.printArea.classList.remove("hidden");
        window.print();

        setTimeout(() => {
            elements.printArea.classList.add("hidden");
        }, 600);
    }

    function init() {
        elements.downloadPngBtn.addEventListener("click", downloadPng);
        elements.exportCsvBtn.addEventListener("click", exportCsv);
        elements.printInstructionsBtn.addEventListener("click", printInstructions);
    }

    return {
        init
    };
}
