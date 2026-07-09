import { LEGO_COLORS } from "../constants/lego.js";

export function findClosestLegoColor(r, g, b) {
    let closest = LEGO_COLORS[0];
    let minDist = Infinity;

    for (const legoColor of LEGO_COLORS) {
        const dr = r - legoColor.r;
        const dg = g - legoColor.g;
        const db = b - legoColor.b;
        const meanR = (r + legoColor.r) / 2;
        const weightR = 2 + meanR / 256;
        const weightG = 4;
        const weightB = 2 + (255 - meanR) / 256;
        const dist = weightR * dr * dr + weightG * dg * dg + weightB * db * db;

        if (dist < minDist) {
            minDist = dist;
            closest = legoColor;
        }
    }

    return closest;
}

function createFallbackRng() {
    return Math.random;
}

export function quantizeColorsKMeans(rgbList, k, rng = createFallbackRng()) {
    if (rgbList.length <= k) {
        return rgbList.map((color) => findClosestLegoColor(color[0], color[1], color[2]));
    }

    const centroids = [];
    const safeK = Math.max(1, k);
    const step = Math.max(1, Math.floor(rgbList.length / safeK));
    const startOffset = Math.floor(rng() * rgbList.length);

    for (let index = 0; index < safeK; index += 1) {
        centroids.push([...rgbList[(startOffset + index * step) % rgbList.length]]);
    }

    const assignments = new Array(rgbList.length);

    for (let iteration = 0; iteration < 6; iteration += 1) {
        let changed = false;

        for (let rgbIndex = 0; rgbIndex < rgbList.length; rgbIndex += 1) {
            const [r, g, b] = rgbList[rgbIndex];
            let minIndex = 0;
            let minDist = Infinity;

            for (let centroidIndex = 0; centroidIndex < safeK; centroidIndex += 1) {
                const [cr, cg, cb] = centroids[centroidIndex];
                const dist = (r - cr) ** 2 + (g - cg) ** 2 + (b - cb) ** 2;

                if (dist < minDist) {
                    minDist = dist;
                    minIndex = centroidIndex;
                }
            }

            if (assignments[rgbIndex] !== minIndex) {
                assignments[rgbIndex] = minIndex;
                changed = true;
            }
        }

        if (!changed) {
            break;
        }

        const sums = Array.from({ length: safeK }, () => [0, 0, 0, 0]);

        for (let rgbIndex = 0; rgbIndex < rgbList.length; rgbIndex += 1) {
            const clusterIndex = assignments[rgbIndex];
            sums[clusterIndex][0] += rgbList[rgbIndex][0];
            sums[clusterIndex][1] += rgbList[rgbIndex][1];
            sums[clusterIndex][2] += rgbList[rgbIndex][2];
            sums[clusterIndex][3] += 1;
        }

        for (let centroidIndex = 0; centroidIndex < safeK; centroidIndex += 1) {
            const count = sums[centroidIndex][3];

            if (count > 0) {
                centroids[centroidIndex] = [
                    Math.round(sums[centroidIndex][0] / count),
                    Math.round(sums[centroidIndex][1] / count),
                    Math.round(sums[centroidIndex][2] / count)
                ];
            } else {
                centroids[centroidIndex] = [...rgbList[Math.floor(rng() * rgbList.length)]];
            }
        }
    }

    const legoCentroids = centroids.map((color) => findClosestLegoColor(color[0], color[1], color[2]));
    return rgbList.map((_, index) => legoCentroids[assignments[index]]);
}
