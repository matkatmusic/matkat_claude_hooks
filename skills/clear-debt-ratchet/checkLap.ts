#!/usr/bin/env bun
// Reports the type errors and load crashes that a lap left behind.
import { existsSync, rmSync } from "node:fs";
import { getPromptsFolder } from "./fixWorkflowFolder.ts";
import { readLapState, removeLapState } from "./lapState.ts";
import { listLoadFailures } from "./loadCheck.ts";
import { readDebtPaths } from "./orderDebtFixes.ts";
import { executeTypeChecks, listTsconfigPaths, type TypeCheckError } from "./typeChecks.ts";

interface RepairJob {
    filePath: string;
    problems: string[];
}

function addProblem(problemsByFile: Map<string, string[]>, filePath: string, problem: string): void {
    const problems = problemsByFile.get(filePath) ?? [];
    problems.push(problem);
    problemsByFile.set(filePath, problems);
}

export function buildRepairJobs(typeErrors: TypeCheckError[], loadFailures: { filePath: string; errorText: string }[]): RepairJob[] {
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

// A lap can remove or rename a file: the type check finds a broken import of it.
export function listLapLoadFailures(loadableFiles: string[]): { filePath: string; errorText: string }[] {
    const existingFiles: string[] = [];
    for (const filePath of loadableFiles) {
        const isOnDisk = existsSync(filePath);
        if (isOnDisk)
            existingFiles.push(filePath);
    }
    return listLoadFailures(existingFiles);
}

export function removeFinishedLapFiles(projectTop: string, isLast: boolean, repairJobCount: number): void {
    if (!isLast)
        return;
    const hasRepairJobs = repairJobCount > 0;
    if (hasRepairJobs)
        return;
    rmSync(getPromptsFolder(projectTop), { recursive: true, force: true });
    removeLapState(projectTop);
}

async function main(): Promise<void> {
    const { repoRoot } = readDebtPaths(process.cwd());
    const typeErrors = await executeTypeChecks(listTsconfigPaths(repoRoot));
    const loadFailures = listLapLoadFailures(readLapState(repoRoot).loadableFiles);
    const repairJobs = buildRepairJobs(typeErrors, loadFailures);
    console.log(JSON.stringify({ typeErrorCount: typeErrors.length, loadFailureCount: loadFailures.length, repairJobs }));
    removeFinishedLapFiles(repoRoot, process.argv[2] === "--last", repairJobs.length);
}

if (import.meta.main) {
    main();
}
