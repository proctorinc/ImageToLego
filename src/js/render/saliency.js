export function analyzeImageSaliency(croppedImageCanvas, cols, rows) {
    if (!croppedImageCanvas) {
        return [];
    }

    const tempCanvas = document.createElement("canvas");
    const tempCtx = tempCanvas.getContext("2d");
    tempCanvas.width = cols;
    tempCanvas.height = rows;

    tempCtx.drawImage(croppedImageCanvas, 0, 0, cols, rows);
    const { data: pixels } = tempCtx.getImageData(0, 0, cols, rows);

    const intensity = Array.from({ length: rows }, () => new Float32Array(cols));
    for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < cols; col += 1) {
            const index = (row * cols + col) * 4;
            intensity[row][col] = 0.299 * pixels[index] + 0.587 * pixels[index + 1] + 0.114 * pixels[index + 2];
        }
    }

    const gx = [
        [-1, 0, 1],
        [-2, 0, 2],
        [-1, 0, 1]
    ];
    const gy = [
        [-1, -2, -1],
        [0, 0, 0],
        [1, 2, 1]
    ];

    const edgeGrid = Array.from({ length: rows }, () => new Float32Array(cols));
    let maxEdgeVal = 0.001;

    for (let row = 1; row < rows - 1; row += 1) {
        for (let col = 1; col < cols - 1; col += 1) {
            let sumX = 0;
            let sumY = 0;

            for (let kernelRow = -1; kernelRow <= 1; kernelRow += 1) {
                for (let kernelCol = -1; kernelCol <= 1; kernelCol += 1) {
                    const value = intensity[row + kernelRow][col + kernelCol];
                    sumX += value * gx[kernelRow + 1][kernelCol + 1];
                    sumY += value * gy[kernelRow + 1][kernelCol + 1];
                }
            }

            const magnitude = Math.sqrt(sumX * sumX + sumY * sumY);
            edgeGrid[row][col] = magnitude;
            if (magnitude > maxEdgeVal) {
                maxEdgeVal = magnitude;
            }
        }
    }

    const saliencyMap = Array.from({ length: rows }, () => new Float32Array(cols));
    const centerX = cols / 2;
    const centerY = rows / 2;
    const maxDistance = Math.sqrt(centerX * centerX + centerY * centerY);

    for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < cols; col += 1) {
            const normEdge = edgeGrid[row][col] / maxEdgeVal;
            const distToCenter = Math.sqrt((col - centerX) ** 2 + (row - centerY) ** 2);
            const centerWeight = 1 - distToCenter / maxDistance;
            const score = normEdge * 0.65 + centerWeight * 0.35;
            saliencyMap[row][col] = Math.max(0, Math.min(1, score));
        }
    }

    return saliencyMap;
}

function getPlateArea(plate) {
    return plate.w * plate.h;
}

export function getPlatesFilteredBySaliency(score, baseList, useSaliency, saliencyThreshold, basePlateId = "1x1") {
    if (!useSaliency) {
        return baseList;
    }

    const minimumArea = Math.min(...baseList.map(getPlateArea));
    const smallestPlateList = baseList.filter((plate) => plate.id === basePlateId);

    if (score >= saliencyThreshold * 1.8) {
        return smallestPlateList.length ? smallestPlateList : baseList.filter((plate) => getPlateArea(plate) === minimumArea);
    }

    if (score >= saliencyThreshold * 1.2) {
        return baseList.filter((plate) => getPlateArea(plate) <= Math.max(2, minimumArea));
    }

    if (score >= saliencyThreshold * 0.7) {
        return baseList.filter((plate) => getPlateArea(plate) <= Math.max(4, minimumArea));
    }

    return baseList;
}
