#!/usr/bin/env bun
// Gives the lines of the test step. It gives no block: the workflow decides when to run the suite.
// import { listFileHashes } from "./fileHashes.ts";
import { LapActionName } from "./lapAction.ts";
import { readDebtPaths } from "./orderDebtFixes.ts";
import { addPythonTestFacts } from "./projectPythonTests.ts";
import { listPythonPaths } from "./pythonChecks.ts";
import { listProjectRunnerLines } from "./pythonRunners.ts";
// import { readRunState } from "./runState.ts";
// import { selectCodeChangeBlock } from "./selectSuiteBlock.ts";
import { listLapTestFields } from "./submoduleTests.ts";

// export function mergeLapReport(report: Record<string, unknown>, leftForYou: string[], repoRoot: string, pythonPaths: string[]): Record<string, unknown> {
export function mergeLapReport(report: Record<string, unknown>, repoRoot: string, pythonPaths: string[]): Record<string, unknown> {
    // The Python lines are added after the spread: it replaces testStepLines.
    // const lapReport: Record<string, unknown> = { ...report, ...listLapTestFields(report.action, repoRoot), leftForYou };
    const lapReport: Record<string, unknown> = { ...report, ...listLapTestFields(report.action, repoRoot) };
    addPythonTestFacts(lapReport, repoRoot, pythonPaths);
    const hasPythonFiles = pythonPaths.length > 0;
    // The loop workflow adds these lines to the prompt of each helper that edits a .py file.
    if (hasPythonFiles)
        lapReport.pythonRunnerLines = listProjectRunnerLines(repoRoot, pythonPaths);
    return lapReport;
}

// function buildCodeChangeAnswer(repoRoot: string): Record<string, unknown> {
//     const block = selectCodeChangeBlock(listFileHashes(repoRoot), readRunState(repoRoot));
//     const lapReport = mergeLapReport({ action: LapActionName.Done }, repoRoot, listPythonPaths(repoRoot));
//     const { testStepLines, submodulesWithoutTestCommand, pythonRunnerLines } = lapReport;
//     return { block, testStepLines, submodulesWithoutTestCommand, pythonRunnerLines };
// }
function buildCodeChangeAnswer(repoRoot: string): Record<string, unknown> {
    const lapReport = mergeLapReport({ action: LapActionName.Done }, repoRoot, listPythonPaths(repoRoot));
    const { testStepLines, submodulesWithoutTestCommand, pythonRunnerLines } = lapReport;
    return { testStepLines, submodulesWithoutTestCommand, pythonRunnerLines };
}

function main(): void {
    const { repoRoot } = readDebtPaths(process.cwd());
    console.log(JSON.stringify(buildCodeChangeAnswer(repoRoot)));
}

if (import.meta.main) {
    main();
}
