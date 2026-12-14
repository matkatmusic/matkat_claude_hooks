// #!/usr/bin/env bun
/* Out of use: S_TURN_OFF_OLD. startSketchLap.ts replaces this file.
// Starts one lap of /clear-debt-ratchet and prints what the lap has to do as one JSON object.
import { spawnSync } from "node:child_process";
// import { listFileNameGroups, validateFileNamesAreRenamed, type FileNameGroupLine } from "./fileNameGroupLines.ts";
import type { FileNameGroupLine } from "./fileNameGroupLines.ts";
import { parsePhaseWord, type DebtPhase } from "./debtPhases.ts";
import { LapActionName } from "./lapAction.ts";
import { readDebtOrder, readDebtPaths } from "./orderDebtFixes.ts";
import { launchLap } from "./startLapLaunch.ts";
// import { listLapTestFields } from "./submoduleTests.ts";
// import { addPythonTestFacts } from "./pythonTestCommands.ts";
// import { addPythonTestFacts } from "./projectPythonTests.ts";
import { listPythonPaths } from "./pythonChecks.ts";
// import { listProjectRunnerLines } from "./pythonRunners.ts";
import { mergeLapReport } from "./checkCodeChange.ts";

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

// function listLeftForYouLines(output: string): string[] {
//     const leftForYouLines: string[] = [];
//     for (const line of output.split("\n")) {
//         const isLeftForYou = line.startsWith("left for you:");
//         if (isLeftForYou)
//             leftForYouLines.push(line);
//     }
//     return leftForYouLines;
// }

// function readFreshDebtOrder(): { order: ReturnType<typeof readDebtOrder>; leftForYou: string[] } {
//     ...
//     const leftForYou = listLeftForYouLines(executeProgram(`${import.meta.dirname}/renameDebtFiles.ts`));
//     if (order.log.isFileNameLayer)
//         throw new Error(`${order.logPath} still holds only file names after renameDebtFiles.ts ran.`);
// }
function readFreshDebtOrder(): { order: ReturnType<typeof readDebtOrder>; leftForYou: string[]; fileNameGroups: FileNameGroupLine[] } {
    scanRepo();
    const firstOrder = readDebtOrder();
    // The sketch loop runs the rename program itself, and reads its JSON answer.
    // if (!firstOrder.log.isFileNameLayer)
    //     return { order: firstOrder, leftForYou: [], fileNameGroups: [] };
    // const renameOutput = executeProgram(`${import.meta.dirname}/renameDebtFiles.ts`);
    // const leftForYou = listLeftForYouLines(renameOutput);
    // const fileNameGroups = listFileNameGroups(renameOutput);
    // scanRepo();
    // const order = readDebtOrder();
    // validateFileNamesAreRenamed(order, fileNameGroups);
    // return { order, leftForYou, fileNameGroups };
    return { order: firstOrder, leftForYou: [], fileNameGroups: [] };
}

function parsePositiveNumber(text: string, meaning: string): number {
    const isPositiveWholeNumber = /^[1-9]\d*$/.test(text);
    if (!isPositiveWholeNumber)
        throw new Error(`startLap.ts needs ${meaning}, 1 or more, got: ${text}`);
    return Number(text);
}

// mergeLapReport is in checkCodeChange.ts now.
// export function mergeLapReport(report: Record<string, unknown>, leftForYou: string[], repoRoot: string, pythonPaths: string[]): Record<string, unknown> {
//     // The Python lines are added after the spread: it replaces testStepLines.
//     const lapReport: Record<string, unknown> = { ...report, ...listLapTestFields(report.action, repoRoot), leftForYou };
//     addPythonTestFacts(lapReport, leftForYou, repoRoot, pythonPaths);
//     const hasPythonFiles = pythonPaths.length > 0;
//     // The loop workflow adds these lines to the prompt of each helper that edits a .py file.
//     if (hasPythonFiles)
//         lapReport.pythonRunnerLines = listProjectRunnerLines(repoRoot, pythonPaths);
//     return lapReport;
// }

function printLaunchedLap(maxHelpers: number, filesPerAgent: number, repoRoot: string, order: ReturnType<typeof readDebtOrder>, leftForYou: string[], onlyPhase: DebtPhase | undefined): void {
    const { logPath, maxFileLines, log, splitFiles, fixFiles } = order;
    const report = launchLap({ maxHelpers, filesPerAgent, repoRoot, logPath, maxFileLines, onlyPhase }, log, splitFiles, fixFiles);
    const hasLapLines = "leftForYou" in report;
    if (hasLapLines)
        leftForYou.push(...(report.leftForYou as string[]));
    // Every action carries the lines: step 1 of the skill shows them before it reads the action.
    // console.log(JSON.stringify({ ...report, leftForYou }));
    // console.log(JSON.stringify({ ...report, ...listLapTestFields(report.action, repoRoot), leftForYou }));
    console.log(JSON.stringify(mergeLapReport(report, leftForYou, repoRoot, listPythonPaths(repoRoot))));
}

function main(): void {
    const maxHelpers = parsePositiveNumber(String(process.argv[2]), "the max number of helpers");
    const filesPerAgent = parsePositiveNumber(process.argv[3] ?? "1", "the number of files per agent");
    const phaseWord = process.argv[4];
    const onlyPhase = phaseWord === undefined ? undefined : parsePhaseWord(phaseWord);
    const { repoRoot } = readDebtPaths(process.cwd());
    const { order, leftForYou, fileNameGroups } = readFreshDebtOrder();
    const hasFileNameGroups = fileNameGroups.length > 0;
    if (hasFileNameGroups) {
        console.log(JSON.stringify({ action: LapActionName.NameFiles, total: order.log.total, fileNameGroups, leftForYou }));
        return;
    }
    printLaunchedLap(maxHelpers, filesPerAgent, repoRoot, order, leftForYou, onlyPhase);
}

if (import.meta.main) {
    main();
}
*/
