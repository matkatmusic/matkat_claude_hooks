// Picks the action of one lap of /clear-debt-ratchet and launches it.
import { resolve } from "node:path";
import { listDebtLines } from "./debtLines.ts";
import type { ExportedValueJob } from "./exportedValueJobs.ts";
import { LapActionName, isNeverSplitFile, listUnreportedSkippedFiles,listUntriedSplitFiles, selectLapAction, type LapChoice, type LapFacts } from "./lapAction.ts";
import { computeNextLapState } from "./lapNextState.ts";
import { readLapState, writeLapState, type LapState } from "./lapState.ts";
import type { DebtLog } from "./orderDebtFixes.ts";
import { buildValueBatches, launchFixPhase, launchValuesPhase, listLapLoadableFiles, type LapSettings } from "./startFixLap.ts";
import { collectSourceFacts } from "./writePromptFiles.ts";

function listFilesWithDebt(log: DebtLog): { filePath: string; count: number }[] {
    const filesWithDebt: { filePath: string; count: number }[] = [];
    for (const [filePath, count] of Object.entries(log.files)) {
        if (count > 0)
            filesWithDebt.push({ filePath, count });
    }
    return filesWithDebt;
}


function collectLapFacts(repoRoot: string, log: DebtLog, splitFiles: string[], batches: ExportedValueJob[][]): LapFacts {
    const absoluteSplitFiles: string[] = [];
    for (const splitFile of splitFiles)
        absoluteSplitFiles.push(resolve(repoRoot, splitFile));
    const hasRenames = (log.exportedFunctionsToRename ?? []).length > 0;
    return { total: log.total, splitFiles: absoluteSplitFiles, debtLines: listDebtLines(log), hasRenames, hasValueJobs: batches.length > 0 };
}

interface LapWork {
    settings: LapSettings;
    log: DebtLog;
    fixFiles: string[];
    facts: LapFacts;
    batches: ExportedValueJob[][];
    state: LapState;
}

function launchAction({ action, reason }: LapChoice, lapCount: number, work: LapWork): Record<string, unknown> {
    const { settings, log, fixFiles, facts, batches, state } = work;
    if (action === LapActionName.Split)
        return { action, total: log.total, splitFiles: listUntriedSplitFiles(facts.splitFiles, state), maxFileLines: settings.maxFileLines };
    if (action === LapActionName.Rename)
        return { action, total: log.total, renames: log.exportedFunctionsToRename };
    if (action === LapActionName.Values)
        return launchValuesPhase(settings, log, fixFiles, batches);
    if (action === LapActionName.Fix)
        return launchFixPhase(settings, log, fixFiles);
    return { action, reason, total: log.total, filesWithDebt: listFilesWithDebt(log), lapCount };
}

// A split lap reports nothing: the lines come after the split step.
function listSkippedFileLines(action: LapActionName, splitFiles: string[], state: LapState, maxFileLines: number): string[] {
    const lines: string[] = [];
    if (action === LapActionName.Split)
        return lines;
    for (const filePath of listUnreportedSkippedFiles(splitFiles, state)) {
        const isNeverSplit = isNeverSplitFile(filePath);
        if (isNeverSplit)
            lines.push(`left for you: ${filePath} is longer than ${maxFileLines} lines. The loop does not split .html and .css files.`);
        else
            lines.push(`left for you: ${filePath} is still longer than ${maxFileLines} lines after its split lap.`);
    }
    return lines;
}

function attachSkippedFileLines(report: Record<string, unknown>, skippedFileLines: string[]): void {
    const hasSkippedFileLines = skippedFileLines.length > 0;
    if (hasSkippedFileLines)
        report.leftForYou = skippedFileLines;
}

function isPhaseAction(action: LapActionName): boolean {
    const phaseActions = [LapActionName.Rename, LapActionName.Values, LapActionName.Fix];
    return phaseActions.includes(action);
}

export function launchLap(settings: LapSettings, log: DebtLog, splitFiles: string[], fixFiles: string[]): Record<string, unknown> {
    const factsByPath = collectSourceFacts(settings.repoRoot, log, Object.keys(log.files));
    const batches = buildValueBatches(settings.repoRoot, log, factsByPath);
    const facts = collectLapFacts(settings.repoRoot, log, splitFiles, batches);
    const state = readLapState(settings.repoRoot);
    const choice = selectLapAction(facts, state);
    const nextState = computeNextLapState(state, choice, facts);
    const report = launchAction(choice, nextState.lapCount, { settings, log, fixFiles, facts, batches, state });
    attachSkippedFileLines(report, listSkippedFileLines(choice.action, facts.splitFiles, state, settings.maxFileLines));
    const hasLoadableFiles = isPhaseAction(choice.action);
    if (hasLoadableFiles)
        nextState.loadableFiles = listLapLoadableFiles(settings.repoRoot, log, fixFiles, factsByPath);
    writeLapState(settings.repoRoot, nextState);
    return report;
}
