#!/usr/bin/env bun
// Starts one lap of /clear-debt-ratchet and prints what the lap has to do as one JSON object.
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { LapActionName, LapKind, selectLapAction } from "./lapAction.ts";
import { readLapState, writeLapState } from "./lapState.ts";
import { readDebtOrder, readDebtPaths, type DebtLog } from "./orderDebtFixes.ts";
import { launchFixLap, type LapSettings } from "./startFixLap.ts";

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

function readFreshDebtOrder(): { order: ReturnType<typeof readDebtOrder>; leftForYou: string[] } {
    scanRepo();
    const firstOrder = readDebtOrder();
    if (!firstOrder.log.isFileNameLayer)
        return { order: firstOrder, leftForYou: [] };
    const leftForYou = listLeftForYouLines(executeProgram(`${import.meta.dirname}/renameDebtFiles.ts`));
    scanRepo();
    const order = readDebtOrder();
    if (order.log.isFileNameLayer)
        throw new Error(`${order.logPath} still holds only file names after renameDebtFiles.ts ran.`);
    return { order, leftForYou };
}

function listFilesWithDebt(log: DebtLog): { filePath: string; count: number }[] {
    const filesWithDebt: { filePath: string; count: number }[] = [];
    for (const [filePath, count] of Object.entries(log.files)) {
        if (count > 0)
            filesWithDebt.push({ filePath, count });
    }
    return filesWithDebt;
}

function launchSplitLap(settings: LapSettings, total: number, splitFiles: string[]): Record<string, unknown> {
    const state = readLapState(settings.repoRoot);
    writeLapState(settings.repoRoot, { ...state, laps: [...state.laps, { kind: LapKind.Split, total, splitFiles }] });
    return { action: LapActionName.Split, total, splitFiles, maxFileLines: settings.maxFileLines };
}

export function launchLap(settings: LapSettings, log: DebtLog, splitFiles: string[], fixFiles: string[]): Record<string, unknown> {
    const absoluteSplitFiles: string[] = [];
    for (const splitFile of splitFiles)
        absoluteSplitFiles.push(resolve(settings.repoRoot, splitFile));
    const { action, reason } = selectLapAction(log.total, absoluteSplitFiles, readLapState(settings.repoRoot).laps);
    if (action === LapActionName.Split)
        return launchSplitLap(settings, log.total, absoluteSplitFiles);
    if (action === LapActionName.Fix)
        return launchFixLap(settings, log, fixFiles);
    return { action, reason, total: log.total, filesWithDebt: listFilesWithDebt(log) };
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
    const { order, leftForYou } = readFreshDebtOrder();
    const { logPath, maxFileLines, log, splitFiles, fixFiles } = order;
    const report = launchLap({ maxHelpers, filesPerAgent, repoRoot, logPath, maxFileLines }, log, splitFiles, fixFiles);
    // Every action carries the lines: step 1 of the skill shows them before it reads the action.
    console.log(JSON.stringify({ ...report, leftForYou }));
}

if (import.meta.main) {
    main();
}
