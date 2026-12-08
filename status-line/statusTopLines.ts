import { readSittings, countTurns, getGitBranch, getSessionTokens } from "./statusRead.ts";
import type { StatusInput } from "./statusRead.ts";
import { getEffortAbbreviation, formatShortModelName } from "./statusShared.ts";
import { getStatusColors, formatOrDash, selectColor } from "./statusColors.ts";
import { formatBar, formatTokens } from "./statusFormat.ts";
import { getStatusLineConfig } from "./statusLineConfig.ts";

export type Sittings = ReturnType<typeof readSittings>;

function formatEffort(level: keyof ReturnType<typeof getEffortAbbreviation>): string {
    return getEffortAbbreviation()[level];
}

export function joinLine(...chunks: string[]): string {
    const parts: string[] = [];
    for (const chunk of chunks) {
        const hasContent = Boolean(chunk);
        if (hasContent)
            parts.push(chunk);
    }
    return parts.join(" | ");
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

export function formatFirstLine(input: StatusInput): string {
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

export function formatSecondLine(input: StatusInput, sittings: Sittings): string {
    const pct = Math.floor(input.context_window?.used_percentage ?? 0);
    return joinLine(formatContextBar(pct), formatTurnCounter(sittings), formatTokensInfo(sittings));
}
