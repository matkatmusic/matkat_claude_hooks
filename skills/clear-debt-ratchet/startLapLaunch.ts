/* Out of use: S_TURN_OFF_OLD. launchSketchBox.ts replaces this file.
// Picks the action of one lap of /clear-debt-ratchet and launches it.
import { resolve } from "node:path";
import { listDebtLines } from "./debtLines.ts";
import { DebtPhase, listTestFormFiles, listTestFormLines } from "./debtPhases.ts";
import { listUnreportedRenameFiles, removeFailedRenameEntries, removeFailedRenameFiles, removePutBackWork } from "./failedRenames.ts";
import type { ExportedValueJob } from "./exportedValueJobs.ts";
import { LapActionName, isNeverSplitFile, listUnreportedSkippedFiles,listUntriedSplitFiles, selectLapAction, type LapChoice, type LapFacts } from "./lapAction.ts";
import { computeNextLapState } from "./lapNextState.ts";
import { readLapState, writeLapState, type LapState } from "./lapState.ts";
import type { DebtLog } from "./orderDebtFixes.ts";
import { listPythonRenameLines, listPythonTestLines } from "./pythonLeftLines.ts";
import { buildValueBatches, launchFixPhase, launchValuesPhase, listLapLoadableFiles, type LapSettings } from "./startFixLap.ts";
import { DebtKind } from "./debtKinds.ts";
import { collectSourceFacts } from "./writePromptFiles.ts";

function listFilesWithDebt(log: DebtLog): { filePath: string; count: number }[] {
    const filesWithDebt: { filePath: string; count: number }[] = [];
    for (const [filePath, count] of Object.entries(log.files)) {
        if (count > 0)
            filesWithDebt.push({ filePath, count });
    }
    return filesWithDebt;
}


export function collectLapFacts(repoRoot: string, log: DebtLog, splitFiles: string[], fixFiles: string[], batches: ExportedValueJob[][]): LapFacts {
    const absoluteSplitFiles: string[] = [];
    for (const splitFile of splitFiles)
        absoluteSplitFiles.push(resolve(repoRoot, splitFile));
    const renameLines: string[] = [];
    for (const rename of log.exportedFunctionsToRename ?? [])
        renameLines.push(`${rename.path}: ${rename.functionName}`);
    const hasRestWork = fixFiles.length > 0 || batches.length > 0;
    const debtFacts = { total: log.total, splitFiles: absoluteSplitFiles, debtLines: listDebtLines(log), testFormLines: listTestFormLines(log) };
    return { ...debtFacts, renameLines, hasRenames: renameLines.length > 0, hasValueJobs: batches.length > 0, hasRestWork };
}

interface LapWork {
    settings: LapSettings;
    log: DebtLog;
    fixFiles: string[];
    facts: LapFacts;
    batches: ExportedValueJob[][];
    state: LapState;
}

function launchAction({ action, reason, phase }: LapChoice, lapCount: number, work: LapWork): Record<string, unknown> {
    const { settings, log, fixFiles, facts, batches, state } = work;
    if (action === LapActionName.Split)
        return { action, total: log.total, splitFiles: listUntriedSplitFiles(facts.splitFiles, state), maxFileLines: settings.maxFileLines };
    if (action === LapActionName.Rename)
        return { action, total: log.total, renames: log.exportedFunctionsToRename };
    if (action === LapActionName.Values)
        return launchValuesPhase(settings, log, fixFiles, batches);
    if (action === LapActionName.Fix)
        // The old loop gives its own file list: an empty log adds no file.
        return launchFixPhase(settings, { ...log, files: {}, details: {} }, phase === DebtPhase.TestForm ? DebtKind.TestForm : undefined, fixFiles);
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

// Adds one line for each file that cannot be renamed to the lines, and marks it as reported.
function addFailedRenameLines(lines: string[], nextState: LapState, action: LapActionName, listFiles: () => string[]): void {
    if (action === LapActionName.Split)
        return;
    for (const filePath of listFiles()) {
        lines.push(`left for you: ${filePath} has an exported function that the loop could not rename.`);
        nextState.reportedRenameFiles = [...nextState.reportedRenameFiles, filePath];
    }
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

// The load check needs the files that load before a phase action edits them.
function addLoadableFiles(nextState: LapState, action: LapActionName, listFiles: () => string[]): void {
    const hasLoadableFiles = isPhaseAction(action);
    if (hasLoadableFiles)
        nextState.loadableFiles = listFiles();
}

// A file that cannot be renamed gets no rename, value or fix work.
function collectOpenWork(repoRoot: string, log: DebtLog, fixFiles: string[]): { state: LapState; openLog: DebtLog; openFixFiles: string[]; factsByPath: ReturnType<typeof collectSourceFacts> } {
    const state = readLapState(repoRoot);
    const openLog = removeFailedRenameEntries(repoRoot, log, state.failedRenameFiles);
    const openFixFiles = removeFailedRenameFiles(repoRoot, fixFiles, state.failedRenameFiles);
    const factsByPath = collectSourceFacts(repoRoot, log, removeFailedRenameFiles(repoRoot, Object.keys(log.files), state.failedRenameFiles));
    return { state, openLog, openFixFiles, factsByPath };
}

export function getOnlyPutBackNamesReason(): string {
    return "the files that are left for you have bad file names, so the other debt of the project was not checked";
}

export function launchLap(settings: LapSettings, log: DebtLog, splitFiles: string[], fixFiles: string[]): Record<string, unknown> {
    const { putBackFiles, lapCount } = readLapState(settings.repoRoot);
    const debt = removePutBackWork(settings.repoRoot, { log, splitFiles, fixFiles }, putBackFiles);
    // A log of only file names ran no other check, so the lap cannot say "done".
    if (log.isFileNameLayer) {
        const hasNoOpenName = Object.keys(debt.log.files).length === 0;
        if (hasNoOpenName)
            return { action: LapActionName.Stop, reason: getOnlyPutBackNamesReason(), total: log.total, filesWithDebt: listFilesWithDebt(log), lapCount };
    }
    const report = launchOpenLap(settings, debt.log, debt.splitFiles, debt.fixFiles);
    // The end report also lists the files that the guard put back.
    const hasFilesWithDebt = "filesWithDebt" in report;
    if (hasFilesWithDebt)
        report.filesWithDebt = listFilesWithDebt(log);
    return report;
}

function launchOpenLap(settings: LapSettings, log: DebtLog, splitFiles: string[], fixFiles: string[]): Record<string, unknown> {
    const { state, openLog, openFixFiles, factsByPath } = collectOpenWork(settings.repoRoot, log, fixFiles);
    const batches = buildValueBatches(settings.repoRoot, openLog, factsByPath);
    const facts = collectLapFacts(settings.repoRoot, openLog, splitFiles, openFixFiles, batches);
    const choice = selectLapAction(facts, state, settings.onlyPhase);
    const nextState = computeNextLapState(state, choice, facts);
    const lapFixFiles = choice.phase === DebtPhase.TestForm ? listTestFormFiles(log) : openFixFiles;
    const report = launchAction(choice, nextState.lapCount, { settings, log: openLog, fixFiles: lapFixFiles, facts, batches, state });
    const leftLines = listSkippedFileLines(choice.action, facts.splitFiles, state, settings.maxFileLines);
    addFailedRenameLines(leftLines, nextState, choice.action, listUnreportedRenameFiles.bind(null, settings.repoRoot, log, state.failedRenameFiles, state.reportedRenameFiles));
    // attachSkippedFileLines(report, leftLines);
    attachSkippedFileLines(report, leftLines.concat(listPythonRenameLines(choice.action, openLog), listPythonTestLines(choice.action, openLog, lapFixFiles)));
    addLoadableFiles(nextState, choice.action, listLapLoadableFiles.bind(null, settings.repoRoot, openLog, lapFixFiles, factsByPath));
    writeLapState(settings.repoRoot, nextState);
    return report;
} */
