#!/usr/bin/env bun
// Starts one lap of /clear-debt-ratchet and prints what the lap has to do as one JSON object.
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { listDebtLines } from "./debtLines.ts";
import { listFileNameGroups, validateFileNamesAreRenamed, type FileNameGroupLine } from "./fileNameGroupLines.ts";
import type { ExportedValueJob } from "./exportedValueJobs.ts";
import { LapActionName, isNeverSplitFile, listUnreportedSkippedFiles,listUntriedSplitFiles, selectLapAction, type LapChoice, type LapFacts } from "./lapAction.ts";
import { computeNextLapState } from "./lapNextState.ts";
import { readLapState, writeLapState, type LapState } from "./lapState.ts";
import { readDebtOrder, readDebtPaths, type DebtLog } from "./orderDebtFixes.ts";
import { buildValueBatches, launchFixPhase, launchValuesPhase, listLapLoadableFiles, type LapSettings } from "./startFixLap.ts";
import { collectSourceFacts } from "./writePromptFiles.ts";

// The output is captured, so only the JSON object reaches stdout.
function executeProgram(programPath: string): string {
    const run = spawnSync("bun", [programPath], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    if (run.status !== 0)
        throw new Error(`${programPath} failed: ${run.error?.message ?? run.stderr}`);
    return run.stdout;
}

function scanRepo(): void {
    executeProgram(`${import.meta.dirname}/../../debt-ratchet/debtRatchetReport.ts`);
}

function listLeftForYouLines(output: string): string[] {
    const leftForYouLines: string[] = [];
    for (const line of output.split("\n")) {
        const isLeftForYou = line.startsWith("left for you:");
        if (isLeftForYou)
            leftForYouLines.push(line);
    }
    return leftForYouLines;
}

// function readFreshDebtOrder(): { order: ReturnType<typeof readDebtOrder>; leftForYou: string[] } {
//     ...
//     const leftForYou = listLeftForYouLines(executeProgram(`${import.meta.dirname}/renameDebtFiles.ts`));
//     if (order.log.isFileNameLayer)
//         throw new Error(`${order.logPath} still holds only file names after renameDebtFiles.ts ran.`);
// }
function readFreshDebtOrder(): { order: ReturnType<typeof readDebtOrder>; leftForYou: string[]; fileNameGroups: FileNameGroupLine[] } {
    scanRepo();
    const firstOrder = readDebtOrder();
    if (!firstOrder.log.isFileNameLayer)
        return { order: firstOrder, leftForYou: [], fileNameGroups: [] };
    const renameOutput = executeProgram(`${import.meta.dirname}/renameDebtFiles.ts`);
    const leftForYou = listLeftForYouLines(renameOutput);
    const fileNameGroups = listFileNameGroups(renameOutput);
    scanRepo();
    const order = readDebtOrder();
    validateFileNamesAreRenamed(order, fileNameGroups);
    return { order, leftForYou, fileNameGroups };
}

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

export function launchLap(settings: LapSettings, log: DebtLog, splitFiles: string[], fixFiles: string[]): Record<string, unknown> {
    const factsByPath = collectSourceFacts(settings.repoRoot, log, Object.keys(log.files));
    const batches = buildValueBatches(settings.repoRoot, log, factsByPath);
    const facts = collectLapFacts(settings.repoRoot, log, splitFiles, batches);
    const state = readLapState(settings.repoRoot);
    const choice = selectLapAction(facts, state);
    const nextState = computeNextLapState(state, choice, facts);
    const report = launchAction(choice, nextState.lapCount, { settings, log, fixFiles, facts, batches, state });
    const skippedFileLines = listSkippedFileLines(choice.action, facts.splitFiles, state, settings.maxFileLines);
    const hasSkippedFileLines = skippedFileLines.length > 0;
    if (hasSkippedFileLines)
        report.leftForYou = skippedFileLines;
    const phaseActions = [LapActionName.Rename, LapActionName.Values, LapActionName.Fix];
    const isPhaseAction = phaseActions.includes(choice.action);
    if (isPhaseAction)
        nextState.loadableFiles = listLapLoadableFiles(settings.repoRoot, log, fixFiles, factsByPath);
    writeLapState(settings.repoRoot, nextState);
    return report;
}

function parsePositiveNumber(text: string, meaning: string): number {
    const isPositiveWholeNumber = /^[1-9]\d*$/.test(text);
    if (!isPositiveWholeNumber)
        throw new Error(`startLap.ts needs ${meaning}, 1 or more, got: ${text}`);
    return Number(text);
}

function main(): void {
    const maxHelpers = parsePositiveNumber(String(process.argv[2]), "the max number of helpers");
    const filesPerAgent = parsePositiveNumber(process.argv[3] ?? "1", "the number of files per agent");
    const { repoRoot } = readDebtPaths(process.cwd());
    const { order, leftForYou, fileNameGroups } = readFreshDebtOrder();
    const hasFileNameGroups = fileNameGroups.length > 0;
    if (hasFileNameGroups) {
        console.log(JSON.stringify({ action: LapActionName.NameFiles, total: order.log.total, fileNameGroups, leftForYou }));
        return;
    }
    const { logPath, maxFileLines, log, splitFiles, fixFiles } = order;
    const report = launchLap({ maxHelpers, filesPerAgent, repoRoot, logPath, maxFileLines }, log, splitFiles, fixFiles);
    const hasLapLines = "leftForYou" in report;
    if (hasLapLines)
        leftForYou.push(...(report.leftForYou as string[]));
    // Every action carries the lines: step 1 of the skill shows them before it reads the action.
    console.log(JSON.stringify({ ...report, leftForYou }));
}

if (import.meta.main) {
    main();
}
