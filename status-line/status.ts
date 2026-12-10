#!/usr/bin/env bun
// Claude Code status line. Docs: code.claude.com/docs/en/statusline
import { existsSync, readFileSync } from "node:fs";
import { getDispatcherDirectory, getValues, readSettings } from "../shared/settings.ts";
import { getStatusColors } from "./statusColors.ts";
import { readSittings } from "./statusRead.ts";
import type { StatusInput } from "./statusRead.ts";
import { formatFirstLine, formatSecondLine } from "./statusTopLines.ts";
import type { Sittings } from "./statusTopLines.ts";
import { formatThirdLine, formatCacheTimer } from "./statusUsageLines.ts";

export { getStatusColors, formatOrDash, selectColor, selectBudgetColor, selectWeeklyUsageColor } from "./statusColors.ts";
export { computeAnnoyanceLevel, getAnnoyanceColors, resetColor } from "./statusAnnoyance.ts";
export { computeWeeklyBudget, computeDayOfWeek, formatBar, formatCountdown, formatTokens, computeSecondsUntilNextDay, computeSecondsUntilReset, formatWeeklyResetSuffix } from "./statusFormat.ts";
export { countTurns, getSessionTokens } from "./statusRead.ts";

function readStatusInput(): StatusInput {
    try {
        return JSON.parse(readFileSync(0, "utf8"));
    }
    catch {
        process.exit(0);
    }
}

function stopIfDirectoryDeleted(projectDir: string | undefined): void {
    const { RED, RESET } = getStatusColors();
    const dirDeleted = projectDir !== undefined && !existsSync(projectDir);
    if (dirDeleted) {
        console.log(`${RED}**** This session's directory was deleted!!! ****${RESET}`);
        process.exit(0);
    }
}

function readInputSittings(input: StatusInput): Sittings {
    const stateDir = getValues(readSettings(getDispatcherDirectory()), "shared")["CLAUDE_HOOKS_SESSION_STATE_DIR"];
    return readSittings(input.transcript_path ?? input.session_id, stateDir);
}

function main(): void {
    const input = readStatusInput();
    stopIfDirectoryDeleted(input.workspace?.current_dir);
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
