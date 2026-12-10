function getAnnoyanceAnchors(): [number, number[]][] {
    return [
        [0, [95, 99, 102, 102, 102]],
        [20, [85, 95, 98, 102, 102]],
        [45, [70, 74, 78, 82, 90]],
        [80, [66, 72, 78, 82, 90]],
        [150, [58, 64, 70, 74, 82]],
    ];
}

function getSessionSizeThresholds() {
    return {
        TOKENS_YELLOW_AT: 75000,
        TOKENS_ORANGE_AT: 100000,
        TOKENS_RED_AT: 150000,
        CONTEXT_YELLOW_AT: 15,
        CONTEXT_ORANGE_AT: 20,
        CONTEXT_RED_AT: 25,
        TURNS_YELLOW_AT: 7,
        TURNS_ORANGE_AT: 10,
        TURNS_RED_AT: 13,
    };
}

function getUsageLimitThresholds() {
    return {
        DAY_YELLOW_AT: 5,
        DAY_ORANGE_AT: 6,
        DAY_RED_AT: 7,
        FIVE_HOUR_YELLOW_AT: 51,
        FIVE_HOUR_ORANGE_AT: 76,
        FIVE_HOUR_RED_AT: 91,
    };
}

function getWeeklyThresholds() {
    return {
        WEEKLY_RED_POINTS_LEFT: 2,
        WEEKLY_ORANGE_POINTS_LEFT: 5,
        WEEKLY_YELLOW_POINTS_LEFT: 8,

        WEEKLY_RESET_SHOW_HOURS: 12,
        WEEKLY_RESET_YELLOW_MINUTES: 180,
        WEEKLY_RESET_ORANGE_MINUTES: 360,
        WEEKLY_RESET_RED_MINUTES: 540,
    };
}

export function getStatusLineConfig() {
    return {
        ...getSessionSizeThresholds(),
        ...getUsageLimitThresholds(),
        ...getWeeklyThresholds(),

        // Usage % at which levels 2-6 begin, per minutes until reset. Longer wait, lower bar.
        ANNOYANCE_ANCHORS: getAnnoyanceAnchors(),
    };
}
