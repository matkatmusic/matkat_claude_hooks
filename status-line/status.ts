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

function main(): void {
    const { CYAN, DASH, GREEN, RED, RESET } = getStatusColors();
    const { CONTEXT_ORANGE_AT, CONTEXT_RED_AT, CONTEXT_YELLOW_AT, DAY_ORANGE_AT, DAY_RED_AT, DAY_YELLOW_AT, FIVE_HOUR_ORANGE_AT, FIVE_HOUR_RED_AT, FIVE_HOUR_YELLOW_AT, TOKENS_ORANGE_AT, TOKENS_RED_AT, TOKENS_YELLOW_AT, TURNS_ORANGE_AT, TURNS_RED_AT, TURNS_YELLOW_AT } = getStatusLineConfig();
    let input: StatusInput = {};
    try {
        input = JSON.parse(readFileSync(0, "utf8"));
    }
    catch {
        process.exit(0);
    }

    const projectDir = input.workspace?.current_dir;
    const dirDeleted = projectDir !== undefined && !existsSync(projectDir);
    if (dirDeleted) {
        console.log(`${RED}**** This session's directory was deleted!!! ****${RESET}`);
        process.exit(0);
    }

    const context = input.context_window ?? {};
    const limits = input.rate_limits ?? {};
    const pct = Math.floor(context.used_percentage ?? 0);
    const stateDir = getValues(readSettings(DISPATCHER_DIR), "shared")["CLAUDE_HOOKS_SESSION_STATE_DIR"];
    const sittings = readSittings(input.transcript_path ?? input.session_id, stateDir);
    const tokens = getSessionTokens(sittings);
    const tokensIn = tokens?.in;
    const tokensOut = tokens?.out;
    const fiveHour = limits.five_hour?.used_percentage;
    const sevenDay = limits.seven_day?.used_percentage;
    const turnCount = countTurns(sittings);

    const now = Math.floor(Date.now() / 1000);
    const secondsLeft = computeSecondsUntilReset(limits.five_hour?.resets_at, now);
    const weeklyResetsAt = limits.seven_day?.resets_at;
    const weeklySecondsLeft = computeSecondsUntilReset(weeklyResetsAt, now);
    const weekDay = weeklyResetsAt === undefined ? undefined : computeDayOfWeek(weeklySecondsLeft);
    const weekBudget = weekDay === undefined ? undefined : computeWeeklyBudget(weekDay);
    const untilReset = secondsLeft > 0 ? secondsLeft : undefined;
    const nextDaySuffix =
        weekBudget === undefined || sevenDay === undefined || weekDay === 7
            ? ""
            : ` (next: ${selectWeeklyUsageColor(sevenDay, weekBudget)}${formatCountdown(computeSecondsUntilNextDay(weeklySecondsLeft))}${RESET})`;
    const formatWeekSpent = (used: number) => `${selectWeeklyUsageColor(used, weekBudget!)}${Math.floor(used)}%${RESET}`;
    const spentOfWeek = weekBudget === undefined ? DASH : formatOrDash(sevenDay, formatWeekSpent);
    const formatTokenText = (n: number) => `${selectColor(n, TOKENS_YELLOW_AT, TOKENS_ORANGE_AT, TOKENS_RED_AT)}${formatTokens(n)}${RESET}`;
    const barColor = selectColor(
        pct,
        CONTEXT_YELLOW_AT,
        CONTEXT_ORANGE_AT,
        CONTEXT_RED_AT,
    );
    const branchName = getGitBranch(projectDir);

    const effortText = formatOrDash(input.effort?.level, formatEffort);
    let model = "";
    try {
        model = `${CYAN}[${formatShortModelName(input.model?.display_name)}:${effortText}]${RESET}`;
    }
    catch (error) {
        model = `${RED}${(error as Error).message}${RESET}`;
    }
    const folder = `📁 ${(input.workspace?.current_dir ?? "").split("/").pop()}`;
    const branch = branchName ? `🌿 ${branchName}` : "";
    const turnsColor = selectColor(
        turnCount,
        TURNS_YELLOW_AT,
        TURNS_ORANGE_AT,
        TURNS_RED_AT,
    );
    const turnCounterNotWired = sittings.length === 0;
    const turns = turnCounterNotWired
        ? `🔄 ${RED}turn-counter hook is not wired: no turns or tokens${RESET}`
        : `🔄 ${turnsColor}${turnCount} turns${RESET}`;
    const contextBar = `${barColor}${formatBar(pct)}${RESET} ${barColor}${pct}%${RESET}`;
    const formatBudget = (budget: number) => `${selectBudgetColor(sevenDay, budget)}${Math.round(budget)}%${RESET}`;
    const formatDay = (day: number) => `${selectColor(day, DAY_YELLOW_AT, DAY_ORANGE_AT, DAY_RED_AT)}${day}${RESET}`;
    const weekUsage = `Week:${spentOfWeek} (${formatOrDash(weekBudget, formatBudget)})`;
    const dayCount =
        `Day:${formatOrDash(weekDay, formatDay)}/${GREEN}7${RESET}` +
    nextDaySuffix +
    (weekDay === undefined ? "" : formatWeeklyResetSuffix(weekDay, weeklySecondsLeft));
    const tokensInfo = `Tokens In:${formatOrDash(tokensIn, formatTokenText)} Out:${formatOrDash(tokensOut, formatTokenText)}`;
    const cacheSecondsLeft = computeSecondsUntilReset(input.prompt_cache?.expires_at ?? undefined, now);
    const cacheWarm = input.prompt_cache?.warm === true && cacheSecondsLeft > 0;
    const cacheTimer = cacheWarm
        ? `Prompt cache [resets in: ${GREEN}${formatCountdown(cacheSecondsLeft)}${RESET}]`
        : `Prompt cache [${RED}Expired${RESET}]`;
    const formatFiveHourUsed = (used: number) => `${selectColor(used, FIVE_HOUR_YELLOW_AT, FIVE_HOUR_ORANGE_AT, FIVE_HOUR_RED_AT)}${Math.floor(used)}%${RESET}`;
    const formatFiveHourReset = (s: number) => `${resetColor(Math.floor(s / 60), fiveHour ?? 0)}${formatCountdown(s)}${RESET}`;
    const fiveHrUsage =
        `5hr:${formatOrDash(fiveHour, formatFiveHourUsed)} ` +
    `(Resets in: ${formatOrDash(untilReset, formatFiveHourReset)})`;

    console.log(joinLine(model, folder, branch));
    console.log(joinLine(contextBar, turns, turnCounterNotWired ? "" : tokensInfo));
    console.log(joinLine(fiveHrUsage, weekUsage, dayCount));
    console.log(joinLine(cacheTimer));
}

if (import.meta.main) {
    main();
}
