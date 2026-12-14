// #!/usr/bin/env bun
/* Out of use: S_TURN_OFF_OLD. scanRunDebt.ts replaces this file.
// Reports the type errors and load crashes that a lap left behind.
// import { existsSync, rmSync } from "node:fs";
import { rmSync } from "node:fs";
import { getPromptsFolder } from "./fixWorkflowFolder.ts";
import { formatTypeErrorKey, readLapState, readTypeBaseline, removeLapState } from "./lapState.ts";
import { listNewModLoadFailures } from "./listModLoadFailures.ts";
// import { listLoadFailures } from "./loadCheck.ts";
import { readDebtPaths } from "./orderDebtFixes.ts";
import { executePythonChecks, listPythonPaths } from "./pythonChecks.ts";
// import { resetTestChanges } from "./testGuardPart4.ts";
import { buildRepairJobs, listLapLoadFailures } from "./scanRunDebt.ts";
import { executeTypeChecks, listTsconfigPaths, type TypeCheckError } from "./typeChecks.ts";

// RepairJob, addProblem, buildRepairJobs and listLapLoadFailures are in scanRunDebt.ts now.
export { buildRepairJobs };

// interface RepairJob {
//     filePath: string;
//     problems: string[];
// }
//
// function addProblem(problemsByFile: Map<string, string[]>, filePath: string, problem: string): void {
//     const problems = problemsByFile.get(filePath) ?? [];
//     problems.push(problem);
//     problemsByFile.set(filePath, problems);
// }
//
// export function buildRepairJobs(typeErrors: TypeCheckError[], loadFailures: { filePath: string; errorText: string }[]): RepairJob[] {
//     const problemsByFile = new Map<string, string[]>();
//     for (const typeError of typeErrors)
//         addProblem(problemsByFile, typeError.filePath, `line ${typeError.line}: ${typeError.message}`);
//     for (const loadFailure of loadFailures)
//         addProblem(problemsByFile, loadFailure.filePath, `crashes at load: ${loadFailure.errorText}`);
//     const repairJobs: RepairJob[] = [];
//     for (const filePath of [...problemsByFile.keys()].sort())
//         repairJobs.push({ filePath, problems: problemsByFile.get(filePath)! });
//     return repairJobs;
// }
//
// // A lap can remove or rename a file: the type check finds a broken import of it.
// export function listLapLoadFailures(loadableFiles: string[]): { filePath: string; errorText: string }[] {
//     const existingFiles: string[] = [];
//     for (const filePath of loadableFiles) {
//         const isOnDisk = existsSync(filePath);
//         if (isOnDisk)
//             existingFiles.push(filePath);
//     }
//     return listLoadFailures(existingFiles);
// }

// A type error from before the run is not the work of the loop.
export function listNewTypeErrors(typeErrors: TypeCheckError[], baselineKeys: string[]): TypeCheckError[] {
    const knownKeys = new Set(baselineKeys);
    const newTypeErrors: TypeCheckError[] = [];
    for (const typeError of typeErrors) {
        const isKnown = knownKeys.has(formatTypeErrorKey(typeError));
        if (!isKnown)
            newTypeErrors.push(typeError);
    }
    return newTypeErrors;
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

// The argument that is not --last holds the "left for you" lines of the helpers.
function listHelperLines(programArguments: string[]): string[] {
    for (const argument of programArguments) {
        const isFlag = argument === "--last";
        if (!isFlag)
            return JSON.parse(argument) as string[];
    }
    return [];
}

async function main(): Promise<void> {
    const { repoRoot } = readDebtPaths(process.cwd());
    // Read first: with no baseline the check throws before the long type check.
    const baselineKeys = readTypeBaseline(repoRoot);
    // // Before the type check: it must see the restored files.
    // const leftForYou = [...resetTestChanges(repoRoot), ...listHelperLines(process.argv.slice(2))];
    const leftForYou = listHelperLines(process.argv.slice(2));
    // const typeErrors = await executeTypeChecks(listTsconfigPaths(repoRoot));
    const hasPyright = Bun.which("pyright") !== null;
    const typeErrors = [...await executeTypeChecks(listTsconfigPaths(repoRoot)), ...await executePythonChecks(repoRoot, listPythonPaths(repoRoot), hasPyright)];
    const newTypeErrors = listNewTypeErrors(typeErrors, baselineKeys);
    const loadFailures = [...listLapLoadFailures(readLapState(repoRoot).loadableFiles), ...await listNewModLoadFailures(repoRoot)];
    const repairJobs = buildRepairJobs(newTypeErrors, loadFailures);
    console.log(JSON.stringify({ typeErrorCount: newTypeErrors.length, ignoredTypeErrorCount: typeErrors.length - newTypeErrors.length, loadFailureCount: loadFailures.length, repairJobs, leftForYou }));
    removeFinishedLapFiles(repoRoot, process.argv.includes("--last"), repairJobs.length);
}

if (import.meta.main) {
    main();
}
*/
