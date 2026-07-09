export const LEGO_COLORS = [
    { r: 242, g: 243, b: 242, name: "White (Bright White)", id: "1" },
    { r: 160, g: 165, b: 169, name: "Medium Stone Grey (Light Bluish Grey)", id: "194" },
    { r: 89, g: 93, b: 96, name: "Dark Stone Grey (Dark Bluish Grey)", id: "199" },
    { r: 27, g: 42, b: 52, name: "Black", id: "26" },
    { r: 196, g: 40, b: 27, name: "Bright Red (Red)", id: "21" },
    { r: 13, g: 105, b: 171, name: "Bright Blue (Blue)", id: "23" },
    { r: 245, g: 205, b: 47, name: "Bright Yellow (Yellow)", id: "24" },
    { r: 75, g: 159, b: 74, name: "Dark Green (Green)", id: "28" },
    { r: 218, g: 134, b: 62, name: "Bright Orange (Orange)", id: "106" },
    { r: 92, g: 51, b: 23, name: "Reddish Brown", id: "192" },
    { r: 163, g: 173, b: 126, name: "Olive Green", id: "322" },
    { r: 18, g: 42, b: 31, name: "Earth Green (Dark Green)", id: "141" },
    { r: 24, g: 70, b: 114, name: "Earth Blue (Dark Blue)", id: "140" },
    { r: 147, g: 112, b: 219, name: "Medium Lavender", id: "324" },
    { r: 110, g: 35, b: 90, name: "Bright Purple (Magenta)", id: "124" },
    { r: 211, g: 143, b: 184, name: "Light Purple (Bright Pink)", id: "222" },
    { r: 246, g: 173, b: 145, name: "Light Nougat (Flesh)", id: "283" },
    { r: 184, g: 138, b: 26, name: "Warm Gold (Metallic Gold)", id: "297" },
    { r: 140, g: 145, b: 154, name: "Cool Silver (Metallic Silver)", id: "315" },
    { r: 112, g: 141, b: 137, name: "Sand Green", id: "151" },
    { r: 94, g: 116, b: 140, name: "Sand Blue", id: "135" },
    { r: 245, g: 245, b: 220, name: "Brick Yellow (Tan)", id: "5" },
    { r: 149, g: 121, b: 86, name: "Sand Yellow (Dark Tan)", id: "138" },
    { r: 111, g: 13, b: 9, name: "Dark Red", id: "154" }
];

export const ALL_PLATES = [
    { id: "4x4", w: 4, h: 4, name: "4x4 Plate" },
    { id: "2x8", w: 8, h: 2, name: "8x2 Plate" },
    { id: "2x8", w: 2, h: 8, name: "2x8 Plate" },
    { id: "2x6", w: 6, h: 2, name: "6x2 Plate" },
    { id: "2x6", w: 2, h: 6, name: "2x6 Plate" },
    { id: "2x4", w: 4, h: 2, name: "4x2 Plate" },
    { id: "2x4", w: 2, h: 4, name: "2x4 Plate" },
    { id: "2x3", w: 3, h: 2, name: "3x2 Plate" },
    { id: "2x3", w: 2, h: 3, name: "2x3 Plate" },
    { id: "2x2", w: 2, h: 2, name: "2x2 Plate" },
    { id: "1x8", w: 8, h: 1, name: "8x1 Plate" },
    { id: "1x8", w: 1, h: 8, name: "1x8 Plate" },
    { id: "1x6", w: 6, h: 1, name: "6x1 Plate" },
    { id: "1x6", w: 1, h: 6, name: "1x6 Plate" },
    { id: "1x4", w: 4, h: 1, name: "4x1 Plate" },
    { id: "1x4", w: 1, h: 4, name: "1x4 Plate" },
    { id: "1x3", w: 3, h: 1, name: "3x1 Plate" },
    { id: "1x3", w: 1, h: 3, name: "1x3 Plate" },
    { id: "1x2", w: 2, h: 1, name: "2x1 Plate" },
    { id: "1x2", w: 1, h: 2, name: "1x2 Plate" },
    { id: "1x1", w: 1, h: 1, name: "1x1 Plate" }
];

export const BRICK_PRESETS = {
    "1x1": ["1x1"],
    classic: ["1x1", "2x2"],
    standard: ["1x1", "1x2", "2x2", "1x3", "1x4", "2x3", "2x4"],
    max: ["1x1", "1x2", "1x3", "1x4", "1x6", "1x8", "2x2", "2x3", "2x4", "2x6", "2x8", "4x4"]
};

export const BASE_PLATE_OPTIONS = ["1x1", "2x2"];

export function getPlateAreaById(plateId) {
    const plate = ALL_PLATES.find((entry) => entry.id === plateId);
    return plate ? plate.w * plate.h : 1;
}

export function normalizePlateIdsForBase(plateIds, basePlateId = "1x1") {
    const minimumArea = getPlateAreaById(basePlateId);
    const normalized = [...new Set(
        plateIds.filter((plateId) => getPlateAreaById(plateId) >= minimumArea)
    )];

    if (!normalized.includes(basePlateId)) {
        normalized.unshift(basePlateId);
    }

    return normalized;
}

export function getPresetPlateIds(presetKey, basePlateId = "1x1") {
    const presetList = BRICK_PRESETS[presetKey] || BRICK_PRESETS.classic;
    return normalizePlateIdsForBase(presetList, basePlateId);
}
