import { ALL_PLATES, LEGO_COLORS } from "../constants/lego.js";

function createSeededRandom(seed) {
    let value = seed % 2147483647;
    if (value <= 0) {
        value += 2147483646;
    }

    return () => {
        value = (value * 16807) % 2147483647;
        return (value - 1) / 2147483646;
    };
}

function shuffle(list, random) {
    const copy = [...list];

    for (let index = copy.length - 1; index > 0; index -= 1) {
        const swapIndex = Math.floor(random() * (index + 1));
        [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
    }

    return copy;
}

function buildPalette() {
    return LEGO_COLORS.map(({ r, g, b }) => `rgba(${r}, ${g}, ${b}, 0.12)`);
}

function getBackdropPlates() {
    return [...ALL_PLATES].sort((left, right) => (right.w * right.h) - (left.w * left.h));
}

function canPlacePlate(occupancy, row, col, plate) {
    for (let y = row; y < row + plate.h; y += 1) {
        for (let x = col; x < col + plate.w; x += 1) {
            if (occupancy[y]?.[x]) {
                return false;
            }
        }
    }

    return true;
}

function choosePlate(random, plates, occupancy, row, col, cols, rows) {
    const options = shuffle(plates, random);

    return options.find((plate) => {
        if (col + plate.w > cols || row + plate.h > rows) {
            return false;
        }

        return canPlacePlate(occupancy, row, col, plate);
    }) || { id: "1x1", w: 1, h: 1 };
}

export function initLegoBackground() {
    const backdrop = document.getElementById("legoBackdrop");
    if (!backdrop) {
        return;
    }

    let activeFrame = null;

    function render() {
        activeFrame = null;

        const width = window.innerWidth;
        const height = window.innerHeight;
        const unit = width < 768 ? 20 : 28;
        const cols = Math.max(8, Math.ceil(width / unit));
        const rows = Math.max(10, Math.ceil(height / unit));
        const random = createSeededRandom(
            Math.floor(width * 13 + height * 17 + window.devicePixelRatio * 100)
        );
        const palette = buildPalette();
        const plates = getBackdropPlates();
        const occupancy = Array.from({ length: rows }, () => Array(cols).fill(false));
        const fragments = [];

        backdrop.innerHTML = "";
        backdrop.style.setProperty("--lego-unit", `${unit}px`);

        for (let row = 0; row < rows; row += 1) {
            for (let col = 0; col < cols; col += 1) {
                if (occupancy[row][col]) {
                    continue;
                }

                const plate = choosePlate(random, plates, occupancy, row, col, cols, rows);

                for (let y = row; y < row + plate.h; y += 1) {
                    for (let x = col; x < col + plate.w; x += 1) {
                        occupancy[y][x] = true;
                    }
                }

                const studTone = 0.18 + random() * 0.05;
                const glowTone = 0.16 + random() * 0.05;
                const paletteIndex = Math.floor(random() * palette.length);

                fragments.push(`
                    <span
                        class="lego-backdrop__brick"
                        style="
                            --col:${col + 1};
                            --row:${row + 1};
                            --col-span:${plate.w};
                            --row-span:${plate.h};
                            --brick-fill:${palette[paletteIndex]};
                            --stud-alpha:${studTone.toFixed(3)};
                            --glow-alpha:${glowTone.toFixed(3)};
                        "
                        data-plate="${plate.id}"
                    ></span>
                `);
            }
        }

        backdrop.innerHTML = fragments.join("");
    }

    function queueRender() {
        if (activeFrame !== null) {
            cancelAnimationFrame(activeFrame);
        }

        activeFrame = window.requestAnimationFrame(render);
    }

    queueRender();
    window.addEventListener("resize", queueRender);
}
