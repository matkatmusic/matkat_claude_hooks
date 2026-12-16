import { getStatusColors, formatOrDash, selectColor, selectBudgetColor, selectWeeklyUsageColor } from "./statusColors.ts";
import { resetColor } from "./statusAnnoyance.ts";
import { computeWeeklyBudget, computeDayOfWeek, formatCountdown, computeSecondsUntilNextDay, computeSecondsUntilReset, formatWeeklyResetSuffix } from "./statusFormat.ts";
import type { StatusInput } from "./statusRead.ts";
import { getStatusLineConfig } from "./statusLineConfig.ts";
import { joinLine } from "./statusTopLines.ts";

type RateLimits = NonNullable<StatusInput["rate_limits"]>;

function formatFiveHourUsage(limits: RateLimits, now: number): string {
    const { RESET } = getStatusColors();
    const { FIVE_HOUR_ORANGE_AT, FIVE_HOUR_RED_AT, FIVE_HOUR_YELLOW_AT } = getStatusLineConfig();
    const fiveHour = limits.five_hour?.used_percentage;
    const secondsLeft = computeSecondsUntilReset(limits.five_hour?.resets_at, now);
    const untilReset = secondsLeft > 0 ? secondsLeft : undefined;
    const formatFiveHourUsed = (used: number) => `${selectColor(used, FIVE_HOUR_YELLOW_AT, FIVE_HOUR_ORANGE_AT, FIVE_HOUR_RED_AT)}${Math.floor(used)}%${RESET}`;
    const formatFiveHourReset = (s: number) => `${resetColor(Math.floor(s / 60), fiveHour ?? 0)}${formatCountdown(s)}${RESET}`;
    return `5hr:${formatOrDash(fiveHour, formatFiveHourUsed)} ` +
        `(Resets in: ${formatOrDash(untilReset, formatFiveHourReset)})`;
}

function computeWeeklyWindow(limits: RateLimits, now: number) {
    const weeklyResetsAt = limits.seven_day?.resets_at;
    const weeklySecondsLeft = computeSecondsUntilReset(weeklyResetsAt, now);
    const weekDay = weeklyResetsAt === undefined ? undefined : computeDayOfWeek(weeklySecondsLeft);
    const weekBudget = weekDay === undefined ? undefined : computeWeeklyBudget(weekDay);
    return { sevenDay: limits.seven_day?.used_percentage, weeklySecondsLeft, weekDay, weekBudget };
}

type WeeklyWindow = ReturnType<typeof computeWeeklyWindow>;

function formatWeekUsage(weekly: WeeklyWindow): string {
    const { DASH, RESET } = getStatusColors();
    const { sevenDay, weekBudget } = weekly;
    const formatWeekSpent = (used: number) => `${selectWeeklyUsageColor(used, weekBudget!)}${Math.floor(used)}%${RESET}`;
    const spentOfWeek = weekBudget === undefined ? DASH : formatOrDash(sevenDay, formatWeekSpent);
    const formatBudget = (budget: number) => `${selectBudgetColor(sevenDay, budget)}${Math.round(budget)}%${RESET}`;
    return `Week:${spentOfWeek} (${formatOrDash(weekBudget, formatBudget)})`;
}

function formatNextDaySuffix(weekly: WeeklyWindow): string {
    const { RESET } = getStatusColors();
    const { sevenDay, weekBudget, weekDay, weeklySecondsLeft } = weekly;
    if (weekBudget === undefined)
        return "";
    if (sevenDay === undefined)
        return "";
    if (weekDay === 7)
        return "";
    return ` (next: ${selectWeeklyUsageColor(sevenDay, weekBudget)}${formatCountdown(computeSecondsUntilNextDay(weeklySecondsLeft))}${RESET})`;
}

function formatDayCount(weekly: WeeklyWindow): string {
    const { GREEN, RESET } = getStatusColors();
    const { DAY_ORANGE_AT, DAY_RED_AT, DAY_YELLOW_AT } = getStatusLineConfig();
    const { weekDay, weeklySecondsLeft } = weekly;
    const formatDay = (day: number) => `${selectColor(day, DAY_YELLOW_AT, DAY_ORANGE_AT, DAY_RED_AT)}${day}${RESET}`;
    const resetSuffix = weekDay === undefined ? "" : formatWeeklyResetSuffix(weekDay, weeklySecondsLeft);
    return `Day:${formatOrDash(weekDay, formatDay)}/${GREEN}7${RESET}` + formatNextDaySuffix(weekly) + resetSuffix;
}

export function formatThirdLine(input: StatusInput, now: number): string {
    const limits = input.rate_limits ?? {};
    const weekly = computeWeeklyWindow(limits, now);
    /// 'ultra' plan no longer has 5 hour limits, so showing the 5hr reset is unnecessary
    return joinLine(formatWeekUsage(weekly), formatDayCount(weekly));
}

export function formatCacheTimer(input: StatusInput, now: number): string {
    const { GREEN, RED, RESET } = getStatusColors();
    const cacheSecondsLeft = computeSecondsUntilReset(input.prompt_cache?.expires_at ?? undefined, now);
    const cacheWarm = input.prompt_cache?.warm === true && cacheSecondsLeft > 0;
    if (cacheWarm)
        return joinLine(`Prompt cache [resets in: ${GREEN}${formatCountdown(cacheSecondsLeft)}${RESET}]`);
    return joinLine(`Prompt cache [${RED}Expired${RESET}]`);
}
