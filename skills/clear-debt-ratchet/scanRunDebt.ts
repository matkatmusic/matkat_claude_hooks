// Gathers every debt of one lap, and the problems that a repair helper fixes.
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { getTestSnapshotPath } from "./lapState.ts";
import { listNewModLoadFailures } from "./listModLoadFailures.ts";
import { listLoadFailures } from "./loadCheck.ts";
import type { DebtLog } from "./orderDebtFixes.ts";
import type { LoadFailure } from "./parseModTestOutput.ts";
import { executePythonChecks, listPythonPaths } from "./pythonChecks.ts";
import { buildRunDebt, type RunDebt } from "./runDebt.ts";
import type { RunState } from "./runState.ts";
import { listTestLosses } from "./testLosses.ts";
import { executeTypeChecks, listTsconfigPaths, type TypeCheckError } from "./typeChecks.ts";

export interface RepairJob {
    filePath: string;
    problems: string[];
}

export interface RunDebtScan {
    debt: RunDebt;
    typeErrors: TypeCheckError[];
    loadFailures: LoadFailure[];
    lossLines: { filePath: string; line: string }[];
}

function addProblem(problemsByFile: Map<string, string[]>, filePath: string, problem: string): void {
    const problems = problemsByFile.get(filePath) ?? [];
    problems.push(problem);
    problemsByFile.set(filePath, problems);
}

export function buildRepairJobs(typeErrors: TypeCheckError[], loadFailures: LoadFailure[]): RepairJob[] {
    const problemsByFile = new Map<string, string[]>();
    for (const typeError of typeErrors)
        addProblem(problemsByFile, typeError.filePath, `line ${typeError.line}: ${typeError.message}`);
    for (const loadFailure of loadFailures)
        addProblem(problemsByFile, loadFailure.filePath, `crashes at load: ${loadFailure.errorText}`);
    const repairJobs: RepairJob[] = [];
    for (const filePath of [...problemsByFile.keys()].sort())
        repairJobs.push({ filePath, problems: problemsByFile.get(filePath)! });
    return repairJobs;
}

// A fix helper sees the type errors of its file. Each other file gets a repair helper.
export function buildUnfixedRepairJobs(repoRoot: string, fixFiles: string[], scan: RunDebtScan): RepairJob[] {
    const fixPaths = new Set<string>();
    for (const fixFile of fixFiles)
        fixPaths.add(resolve(repoRoot, fixFile));
    const unfixedErrors: TypeCheckError[] = [];
    for (const typeError of scan.typeErrors) {
        const hasFixHelper = fixPaths.has(typeError.filePath);
        if (!hasFixHelper)
            unfixedErrors.push(typeError);
    }
    return buildRepairJobs(unfixedErrors, scan.loadFailures);
}

// A lap can remove or rename a file: the type check finds a broken import of it.
export function listLapLoadFailures(loadableFiles: string[]): LoadFailure[] {
    const existingFiles: string[] = [];
    for (const filePath of loadableFiles) {
        const isOnDisk = existsSync(filePath);
        if (isOnDisk)
            existingFiles.push(filePath);
    }
    return listLoadFailures(existingFiles);
}

async function listRunTypeErrors(repoRoot: string): Promise<TypeCheckError[]> {
    const hasPyright = Bun.which("pyright") !== null;
    const typeScriptErrors = await executeTypeChecks(listTsconfigPaths(repoRoot));
    const pythonErrors = await executePythonChecks(repoRoot, listPythonPaths(repoRoot), hasPyright);
    return [...typeScriptErrors, ...pythonErrors];
}

// A file name layer log holds only file names: its line counts make no debt.
export function listLongFilesToSplit(log: DebtLog, splitFiles: string[]): string[] {
    return log.isFileNameLayer ? [] : splitFiles;
}

export async function scanRunDebt(repoRoot: string, order: { log: DebtLog; splitFiles: string[] }, state: RunState): Promise<RunDebtScan> {
    const typeErrors = await listRunTypeErrors(repoRoot);
    const loadFailures = [...listLapLoadFailures(state.loadableFiles), ...await listNewModLoadFailures(repoRoot)];
    const lossLines = listTestLosses(repoRoot, getTestSnapshotPath(repoRoot));
    // const longFiles = order.log.isFileNameLayer ? [] : order.splitFiles;
    const longFiles = listLongFilesToSplit(order.log, order.splitFiles);
    const debt = buildRunDebt(order.log, longFiles, typeErrors, loadFailures, lossLines);
    return { debt, typeErrors, loadFailures, lossLines };
}
