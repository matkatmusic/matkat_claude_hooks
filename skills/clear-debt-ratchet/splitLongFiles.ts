#!/usr/bin/env bun
// Cuts long files with no helper. Files it cannot cut go to a helper. checkLap does the type check.
import { readFileSync, writeFileSync } from "node:fs";
import { countFileLines } from "../../debt-ratchet/debtCompute.ts";
// import { listNewTypeErrors } from "./checkLap.ts";
import { findFreePartPath } from "./findFreePartPath.ts";
import { findSplitLine } from "./findSplitLine.ts";
import { addPythonSplits } from "./splitPythonFile.ts";
import { createSource } from "./formatNewFileText.ts";
// import { isNeverSplitFile } from "./lapAction.ts";
// import { formatTypeErrorKey, readLapState, readTypeBaseline, writeLapState } from "./lapState.ts";
// import { readLapState, writeLapState } from "./lapState.ts";
import { moveTests } from "./moveTests.ts";
import { addTestSplits } from "./splitLongTestFiles.ts";
import { buildSplitTexts } from "./moveToNewFile.ts";
import { readDebtPaths } from "./orderDebtFixes.ts";
// import { executeTypeChecks, listTsconfigPaths } from "./typeChecks.ts";

export interface SplitReport {
    newFiles: string[];
    leftFiles: string[];
}

function isSkippedFile(filePath: string): boolean {
    // const isOtherKind = !filePath.endsWith(".ts") || isNeverSplitFile(filePath);
    const isOtherKind = !filePath.endsWith(".ts");
    if (isOtherKind)
        return true;
    return /\.(test|spec)\.ts$/.test(filePath);
}

// Moved to findFreePartPath.ts.

function writeSplitTexts(texts: Map<string, string>): void {
    for (const [path, text] of texts)
        writeFileSync(path, text);
}

// // Gives the old text of each file. undefined: the file did not exist.
// function writeSplitTexts(texts: Map<string, string>): Map<string, string | undefined> {
//     const oldTexts = new Map<string, string | undefined>();
//     for (const [path, text] of texts) {
//         const isOnDisk = existsSync(path);
//         oldTexts.set(path, isOnDisk ? readFileSync(path, "utf8") : undefined);
//         writeFileSync(path, text);
//     }
//     return oldTexts;
// }
//
// function resetFiles(oldTexts: Map<string, string | undefined>): void {
//     for (const [path, text] of oldTexts) {
//         if (text === undefined)
//             rmSync(path);
//         else
//             writeFileSync(path, text);
//     }
// }
//
// // The errors before the first cut are not the work of a cut, also when the baseline does not hold them.
// async function listKnownErrorKeys(repoRoot: string): Promise<string[]> {
//     const knownKeys = [...readTypeBaseline(repoRoot)];
//     for (const typeError of await executeTypeChecks(listTsconfigPaths(repoRoot)))
//         knownKeys.push(formatTypeErrorKey(typeError));
//     return knownKeys;
// }
//
// async function containsNewTypeError(repoRoot: string, knownKeys: string[]): Promise<boolean> {
//     const typeErrors = await executeTypeChecks(listTsconfigPaths(repoRoot));
//     return listNewTypeErrors(typeErrors, knownKeys).length > 0;
// }

// undefined: the file is not cut.
function buildCut(repoRoot: string, filePath: string, maxFileLines: number): { newPath: string; texts: Map<string, string> } | undefined {
    const isSkipped = isSkippedFile(filePath);
    if (isSkipped)
        return undefined;
    const splitLine = findSplitLine(createSource(filePath, readFileSync(filePath, "utf8")), maxFileLines);
    if (splitLine === undefined)
        return undefined;
    const newPath = findFreePartPath(filePath);
    const texts = buildSplitTexts(repoRoot, filePath, splitLine, newPath);
    return texts === undefined ? undefined : { newPath, texts };
}

// Gives the path of the new file, or undefined when the file is not cut.
function splitFile(repoRoot: string, filePath: string, maxFileLines: number): string | undefined {
    const cut = buildCut(repoRoot, filePath, maxFileLines);
    if (cut === undefined)
        return undefined;
    writeSplitTexts(cut.texts);
    return cut.newPath;
}

// The old file can still be long too: the cut adds an import line.
function addCut(report: SplitReport, queue: string[], filePaths: [string, string], maxFileLines: number): void {
    report.newFiles.push(filePaths[1]);
    for (const filePath of filePaths) {
        const isLong = countFileLines(filePath) > maxFileLines;
        if (isLong)
            queue.push(filePath);
    }
}

export function splitLongFiles(repoRoot: string, filePaths: string[], maxFileLines: number): SplitReport {
    const queue = [...filePaths];
    const report: SplitReport = { newFiles: [], leftFiles: [] };
    while (queue.length > 0) {
        const filePath = queue.shift()!;
        const newPath = splitFile(repoRoot, filePath, maxFileLines);
        if (newPath === undefined) {
            report.leftFiles.push(filePath);
            continue;
        }
        addCut(report, queue, [filePath, newPath], maxFileLines);
        report.leftFiles.push(...moveTests(repoRoot, filePath, newPath, maxFileLines));
    }
    // return { ...report, leftFiles: [...new Set(report.leftFiles)] };
    // after the last cut, so a test part takes no name that a source part needs
    // return addTestSplits(repoRoot, report, [...filePaths, ...report.newFiles], maxFileLines);
    return addPythonSplits(repoRoot, addTestSplits(repoRoot, report, [...filePaths, ...report.newFiles], maxFileLines), maxFileLines);
}

// The sketch flow gives each long file a split in each lap, so no file is marked as tried.
// // Only a file that goes to a helper uses its one split try.
// function listTriedSplitFiles(triedFiles: string[], lapFiles: string[], leftFiles: string[]): string[] {
//     const keptFiles: string[] = [];
//     for (const filePath of triedFiles) {
//         const isOfThisLap = lapFiles.includes(filePath) || leftFiles.includes(filePath);
//         if (!isOfThisLap)
//             keptFiles.push(filePath);
//     }
//     return [...keptFiles, ...leftFiles];
// }

function main(): void {
    const { repoRoot } = readDebtPaths(process.cwd());
    const maxFileLines = Number(process.argv[2]);
    const lapFiles = JSON.parse(process.argv[3]) as string[];
    const report = splitLongFiles(repoRoot, lapFiles, maxFileLines);
    // const state = readLapState(repoRoot);
    // writeLapState(repoRoot, { ...state, triedSplitFiles: listTriedSplitFiles(state.triedSplitFiles, lapFiles, report.leftFiles) });
    console.log(JSON.stringify({ ...report, needsAgent: report.leftFiles.length > 0 }));
}

if (import.meta.main) {
    main();
}
