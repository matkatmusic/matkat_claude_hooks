import { getStatusLineConfig } from "./statusLineConfig.ts";

// Six steps of "how much will a forced break sting": hue falls, saturation rises
export function getAnnoyanceColors(): string[] {
    return [
        "\x1b[38;5;35m",
        "\x1b[38;5;106m",
        "\x1b[38;5;184m",
        "\x1b[38;5;214m",
        "\x1b[38;5;202m",
        "\x1b[38;5;196m",
    ];
}

function findUpperAnchorIndex(anchors: [number, number[]][], clampedMinutes: number): number {
    for (let i = 0; i < anchors.length; i++) {
        const anchorReachesClamped = anchors[i][0] >= clampedMinutes;
        if (anchorReachesClamped)
            return i;
    }
    return -1;
}

function computeBlendedThresholds(lower: number[], higher: number[], between: number): number[] {
    const blended: number[] = [];
    for (let i = 0; i < lower.length; i++)
        blended.push(lower[i] + between * (higher[i] - lower[i]));
    return blended;
}

function computeAnnoyanceThresholds(minutes: number): number[] {
    const { ANNOYANCE_ANCHORS } = getStatusLineConfig();
    const longestWaitMinutes = ANNOYANCE_ANCHORS[ANNOYANCE_ANCHORS.length - 1][0];
    const clamped = Math.min(Math.max(minutes, 0), longestWaitMinutes);
    const upper = findUpperAnchorIndex(ANNOYANCE_ANCHORS, clamped);
    if (upper <= 0)
        return ANNOYANCE_ANCHORS[0][1];
    const [lowerAt, lower] = ANNOYANCE_ANCHORS[upper - 1];
    const [upperAt, higher] = ANNOYANCE_ANCHORS[upper];
    const between = (clamped - lowerAt) / (upperAt - lowerAt);
    return computeBlendedThresholds(lower, higher, between);
}

export function computeAnnoyanceLevel(usedPercent: number, minutes: number): number {
    let level = 1;
    for (const floor of computeAnnoyanceThresholds(minutes)) {
        const passedFloor = usedPercent >= floor - 1e-9;
        if (passedFloor)
            level++;
    }
    return level;
}

export function resetColor(minutes: number, usedPercent: number): string {
    return getAnnoyanceColors()[computeAnnoyanceLevel(usedPercent, minutes) - 1];
}
