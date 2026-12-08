import { getStatusLineConfig } from "./statusLineConfig.ts";

export function getStatusColors() {
    const GREY = "\x1b[90m";
    const RESET = "\x1b[0m";
    return {
        CYAN: "\x1b[36m",
        GREEN: "\x1b[32m",
        YELLOW: "\x1b[33m",
        ORANGE: "\x1b[38;5;208m",
        RED: "\x1b[31m",
        GREY,
        RESET,
        DASH: `${GREY}-${RESET}`,
    };
}

export function formatOrDash<T>(value: T | undefined, render: (value: T) => string): string {
    const { DASH } = getStatusColors();
    return value === undefined ? DASH : render(value);
}

export function selectColor(value: number, yellowAt: number, orangeAt: number, redAt: number): string {
    const { GREEN, ORANGE, RED, YELLOW } = getStatusColors();
    if (value >= redAt)
        return RED;
    if (value >= orangeAt)
        return ORANGE;
    if (value >= yellowAt)
        return YELLOW;
    return GREEN;
}

// Loudness tracks the points left before the day's budget, not the fraction of it spent
export function selectWeeklyUsageColor(usedPercent: number, budgetPercent: number): string {
    const { WEEKLY_ORANGE_POINTS_LEFT, WEEKLY_RED_POINTS_LEFT, WEEKLY_YELLOW_POINTS_LEFT } = getStatusLineConfig();
    const { GREEN, ORANGE, RED, YELLOW } = getStatusColors();
    const pointsLeft = budgetPercent - usedPercent;
    if (pointsLeft < WEEKLY_RED_POINTS_LEFT)
        return RED;
    if (pointsLeft < WEEKLY_ORANGE_POINTS_LEFT)
        return ORANGE;
    if (pointsLeft < WEEKLY_YELLOW_POINTS_LEFT)
        return YELLOW;
    return GREEN;
}

export function selectBudgetColor(usedPercent: number | undefined, budgetPercent: number): string {
    const { RED } = getStatusColors();
    return usedPercent !== undefined && usedPercent >= budgetPercent ? RED : "";
}
