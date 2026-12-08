#!/usr/bin/env bun
// Claude Code status line. Docs: code.claude.com/docs/en/statusline
import { existsSync, readFileSync } from "node:fs";
import { DISPATCHER_DIR, getValues, readSettings } from "../shared/settings.ts";
import { getEffortAbbreviation, formatShortModelName } from "./statusShared.ts";
import { getStatusColors, formatOrDash, selectColor, selectBudgetColor, selectWeeklyUsageColor } from "./statusColors.ts";
import { resetColor } from "./statusAnnoyance.ts";
import { computeWeeklyBudget, computeDayOfWeek, formatBar, formatCountdown, formatTokens, computeSecondsUntilNextDay, computeSecondsUntilReset, formatWeeklyResetSuffix } from "./statusFormat.ts";
import { countTurns, getGitBranch, getSessionTokens, readSittings } from "./statusRead.ts";
import type { StatusInput } from "./statusRead.ts";
import { getStatusLineConfig } from "./statusLineConfig.ts";

export { getStatusColors, formatOrDash, selectColor, selectBudgetColor, selectWeeklyUsageColor } from "./statusColors.ts";
export { computeAnnoyanceLevel, getAnnoyanceColors, resetColor } from "./statusAnnoyance.ts";
export { computeWeeklyBudget, computeDayOfWeek, formatBar, formatCountdown, formatTokens, computeSecondsUntilNextDay, computeSecondsUntilReset, formatWeeklyResetSuffix } from "./statusFormat.ts";
export { countTurns, getSessionTokens } from "./statusRead.ts";

type Sittings = ReturnType<typeof readSittings>;
type RateLimits = NonNullable<StatusInput["rate_limits"]>;

function formatEffort(level: keyof ReturnType<typeof getEffortAbbreviation>): string {
    return getEffortAbbreviation()[level];
}

function joinLine(...chunks: string[]): string {
    const parts: string[] = [];
    for (const chunk of chunks) {
        const hasContent = Boolean(chunk);
        if (hasContent)
            parts.push(chunk);
    }
    return parts.join(" | ");
}

function readStatusInput(): StatusInput {
    try {
        return JSON.parse(readFileSync(0, "utf8"));
    }
    catch {
        process.exit(0);
    }
}

function exitIfDirectoryDeleted(projectDir: string | undefined): void {
    const { RED, RESET } = getStatusColors();
    const dirDeleted = projectDir !== undefined && !existsSync(projectDir);
    if (dirDeleted) {
        console.log(`${RED}**** This session's directory was deleted!!! ****${RESET}`);
        process.exit(0);
    }
}

function readInputSittings(input: StatusInput): Sittings {
    const stateDir = getValues(readSettings(DISPATCHER_DIR), "shared")["CLAUDE_HOOKS_SESSION_STATE_DIR"];
    return readSittings(input.transcript_path ?? input.session_id, stateDir);
}

function formatModelLabel(input: StatusInput): string {
    const { CYAN, RED, RESET } = getStatusColors();
    const effortText = formatOrDash(input.effort?.level, formatEffort);
    try {
        return `${CYAN}[${formatShortModelName(input.model?.display_name)}:${effortText}]${RESET}`;
    }
    catch (error) {
        return `${RED}${(error as Error).message}${RESET}`;
    }
}

function formatFirstLine(input: StatusInput): string {
    const branchName = getGitBranch(input.workspace?.current_dir);
    const folder = `📁 ${(input.workspace?.current_dir ?? "").split("/").pop()}`;
    const branch = branchName ? `🌿 ${branchName}` : "";
    return joinLine(formatModelLabel(input), folder, branch);
}

function formatContextBar(pct: number): string {
    const { RESET } = getStatusColors();
    const { CONTEXT_ORANGE_AT, CONTEXT_RED_AT, CONTEXT_YELLOW_AT } = getStatusLineConfig();
    const barColor = selectColor(pct, CONTEXT_YELLOW_AT, CONTEXT_ORANGE_AT, CONTEXT_RED_AT);
    return `${barColor}${formatBar(pct)}${RESET} ${barColor}${pct}%${RESET}`;
}

function formatTurnCounter(sittings: Sittings): string {
    const { RED, RESET } = getStatusColors();
    const { TURNS_ORANGE_AT, TURNS_RED_AT, TURNS_YELLOW_AT } = getStatusLineConfig();
    const turnCount = countTurns(sittings);
    const turnsColor = selectColor(turnCount, TURNS_YELLOW_AT, TURNS_ORANGE_AT, TURNS_RED_AT);
    const turnCounterNotWired = sittings.length === 0;
    if (turnCounterNotWired)
        return `🔄 ${RED}turn-counter hook is not wired: no turns or tokens${RESET}`;
    return `🔄 ${turnsColor}${turnCount} turns${RESET}`;
}

function formatTokenText(n: number): string {
    const { RESET } = getStatusColors();
    const { TOKENS_ORANGE_AT, TOKENS_RED_AT, TOKENS_YELLOW_AT } = getStatusLineConfig();
    return `${selectColor(n, TOKENS_YELLOW_AT, TOKENS_ORANGE_AT, TOKENS_RED_AT)}${formatTokens(n)}${RESET}`;
}

function formatTokensInfo(sittings: Sittings): string {
    const turnCounterNotWired = sittings.length === 0;
    if (turnCounterNotWired)
        return "";
    const tokens = getSessionTokens(sittings);
    return `Tokens In:${formatOrDash(tokens?.in, formatTokenText)} Out:${formatOrDash(tokens?.out, formatTokenText)}`;
}

function formatSecondLine(input: StatusInput, sittings: Sittings): string {
    const pct = Math.floor(input.context_window?.used_percentage ?? 0);
    return joinLine(formatContextBar(pct), formatTurnCounter(sittings), formatTokensInfo(sittings));
}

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

function formatThirdLine(input: StatusInput, now: number): string {
    const limits = input.rate_limits ?? {};
    const weekly = computeWeeklyWindow(limits, now);
    return joinLine(formatFiveHourUsage(limits, now), formatWeekUsage(weekly), formatDayCount(weekly));
}

function formatCacheTimer(input: StatusInput, now: number): string {
    const { GREEN, RED, RESET } = getStatusColors();
    const cacheSecondsLeft = computeSecondsUntilReset(input.prompt_cache?.expires_at ?? undefined, now);
    const cacheWarm = input.prompt_cache?.warm === true && cacheSecondsLeft > 0;
    if (cacheWarm)
        return joinLine(`Prompt cache [resets in: ${GREEN}${formatCountdown(cacheSecondsLeft)}${RESET}]`);
    return joinLine(`Prompt cache [${RED}Expired${RESET}]`);
}

function main(): void {
    const input = readStatusInput();
    exitIfDirectoryDeleted(input.workspace?.current_dir);
    const sittings = readInputSittings(input);
    const now = Math.floor(Date.now() / 1000);
    const lines = [
        formatFirstLine(input),
        formatSecondLine(input, sittings),
        formatThirdLine(input, now),
        formatCacheTimer(input, now),
    ];
    console.log(lines.join("\n"));
}

if (import.meta.main) {
    main();
}
