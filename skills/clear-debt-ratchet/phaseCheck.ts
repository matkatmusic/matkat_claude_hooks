/* Out of use: S_TURN_OFF_OLD. The command takes no phase word now.
// Counts the debt with no file change, and gives the line that ends a phase command at its start.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { DebtPhase } from "./debtPhases.ts";
import { removeFailedRenameEntries, removeFailedRenameFiles } from "./failedRenames.ts";
import { LapActionName, selectLapAction } from "./lapAction.ts";
import { createEmptyLapState, readLapState, type LapState } from "./lapState.ts";
import { readDebtPaths, sortDebtFixes, type DebtLog } from "./orderDebtFixes.ts";
import { collectLapFacts } from "./startLapLaunch.ts";

function scanWithNoFileChange(projectTop: string): void {
    const programPath = `${import.meta.dirname}/../../debt-ratchet/debtRatchetReport.ts`;
    const run = spawnSync("bun", [programPath, "--read-only"], { cwd: projectTop, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    if (run.status !== 0)
        throw new Error(`${programPath} failed: ${run.error?.message ?? run.stderr}`);
}

// While a file name is bad, the log holds only file names: the names phase repairs them first.
function findFileNameEndLine(log: DebtLog, onlyPhase: DebtPhase): string | undefined {
    if (onlyPhase === DebtPhase.Names)
        return undefined;
    return `run /clear-debt-ratchet names first to clear ${log.total} bad file names`;
}

// A split or names command tries its given-up files again. Other phases skip them.
function buildCheckState(projectTop: string, onlyPhase: DebtPhase): LapState {
    const emptyState = createEmptyLapState();
    if (onlyPhase === DebtPhase.Split)
        return emptyState;
    const { triedSplitFiles, failedRenameFiles } = readLapState(projectTop);
    if (onlyPhase === DebtPhase.Names)
        return { ...emptyState, triedSplitFiles };
    return { ...emptyState, triedSplitFiles, failedRenameFiles };
}

function findLogEndLine(projectTop: string, log: DebtLog, maxFileLines: number, onlyPhase: DebtPhase): string | undefined {
    const { splitFiles, fixFiles } = sortDebtFixes(log, maxFileLines);
    const state = buildCheckState(projectTop, onlyPhase);
    const openLog = removeFailedRenameEntries(projectTop, log, state.failedRenameFiles);
    const facts = collectLapFacts(projectTop, openLog, splitFiles, removeFailedRenameFiles(projectTop, fixFiles, state.failedRenameFiles), []);
    const choice = selectLapAction(facts, state, onlyPhase);
    if (choice.action === LapActionName.Stop)
        return choice.reason;
    if (choice.action === LapActionName.Done)
        return `nothing to do: the ${onlyPhase} phase has no debt`;
    return undefined;
}

export function findPhaseEndLine(projectTop: string, onlyPhase: DebtPhase): string | undefined {
    scanWithNoFileChange(projectTop);
    const { logPath, maxFileLines } = readDebtPaths(projectTop);
    const log: DebtLog = JSON.parse(readFileSync(logPath, "utf8"));
    if (log.isFileNameLayer)
        return findFileNameEndLine(log, onlyPhase);
    return findLogEndLine(projectTop, log, maxFileLines, onlyPhase);
}
*/
