#!/usr/bin/env bun
// The run start program: saves the file hashes and the test texts from before the run.
import { writeFileSync } from "node:fs";
import { listFileHashes } from "./fileHashes.ts";
import { addGitignoreLine } from "./fixWorkflowFolder.ts";
// import { writeTypeBaseline } from "./lapState.ts";
import { writeModLoadBaseline } from "./listModLoadFailures.ts";
import { readDebtPaths } from "./orderDebtFixes.ts";
// import { executePythonChecks, listPythonLeftForYouLines, listPythonPaths } from "./pythonChecks.ts";
import { listPythonPaths } from "./pythonChecks.ts";
import { readPythonRunners, writePythonRunners, type PythonRunners } from "./pythonRunners.ts";
import { PythonRunner } from "./pythonTestCommands.ts";
import { getStartTestsPath, readRunState, writeRunState } from "./runState.ts";
import { readFileTexts, writeTestSnapshot } from "./testGuardPart4.ts";
// import { executeTypeChecks, listTsconfigPaths, type TypeCheckError } from "./typeChecks.ts";

// async function executeChecksBeforeRun(repoRoot: string, pythonPaths: string[], hasPyright: boolean): Promise<TypeCheckError[]> {
//     // Before any helper: the runner stays the same for the whole run.
//     writePythonRunners(repoRoot, pythonPaths);
//     return [...await executeTypeChecks(listTsconfigPaths(repoRoot)), ...await executePythonChecks(repoRoot, pythonPaths, hasPyright)];
// }

function listPytestLines(runners: PythonRunners): string[] {
    const lines: string[] = [];
    for (const [folder, runner] of Object.entries(runners)) {
        const isMissing = runner === PythonRunner.PytestMissing;
        if (isMissing)
            lines.push(`${folder} names pytest, but pytest is not installed: the plain test runner ran.`);
    }
    return lines;
}

export function listMissingToolLines(pythonPaths: string[], hasPyright: boolean, runners: PythonRunners): string[] {
    const hasNoPythonFiles = pythonPaths.length === 0;
    if (hasNoPythonFiles)
        return [];
    const lines = listPytestLines(runners);
    if (!hasPyright)
        lines.push("pyright is not installed: no Python type check ran.");
    return lines;
}

function writeStartState(repoRoot: string): void {
    writeFileSync(getStartTestsPath(repoRoot), JSON.stringify(readFileTexts(repoRoot)));
    const state = readRunState(repoRoot);
    state.startFileHashes = listFileHashes(repoRoot);
    writeRunState(repoRoot, state);
}

async function main(): Promise<void> {
    const { repoRoot } = readDebtPaths(process.cwd());
    // First: the state folder must not count as a code change.
    addGitignoreLine(repoRoot);
    // // const typeErrors = await executeTypeChecks(listTsconfigPaths(repoRoot));
    // const pythonPaths = listPythonPaths(repoRoot);
    // const hasPyright = Bun.which("pyright") !== null;
    // // const typeErrors = [...await executeTypeChecks(listTsconfigPaths(repoRoot)), ...await executePythonChecks(repoRoot, pythonPaths, hasPyright)];
    // const typeErrors = await executeChecksBeforeRun(repoRoot, pythonPaths, hasPyright);
    // writeTypeBaseline(repoRoot, typeErrors);
    // Before any helper: the runner stays the same for the whole run.
    writePythonRunners(repoRoot, listPythonPaths(repoRoot));
    writeTestSnapshot(repoRoot);
    await writeModLoadBaseline(repoRoot);
    // const report: Record<string, unknown> = { typeErrorsBeforeRunCount: typeErrors.length };
    // const leftForYou = listPythonLeftForYouLines(pythonPaths, hasPyright);
    // const hasLeftForYou = leftForYou.length > 0;
    // if (hasLeftForYou)
    //     report.leftForYou = leftForYou;
    // // console.log(JSON.stringify({ typeErrorsBeforeRunCount: typeErrors.length }));
    // console.log(JSON.stringify(report));
    writeStartState(repoRoot);
    const pythonPaths = listPythonPaths(repoRoot);
    const missingTools = listMissingToolLines(pythonPaths, Bun.which("pyright") !== null, readPythonRunners(repoRoot, pythonPaths));
    console.log(JSON.stringify({ missingTools }));
}

if (import.meta.main) {
    main();
}
