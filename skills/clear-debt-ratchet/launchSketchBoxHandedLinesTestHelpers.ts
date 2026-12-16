// test-helpers: fake laps for the tests of the lines that a box hands out.
import { writeFileSync } from "node:fs";
import type { SketchLap } from "./launchSketchBox.ts";
import type { DebtLog } from "./orderDebtFixes.ts";
import { createSettings } from "./startLapLaunchTestHelper.ts";
import { createDebt } from "./stuckItemsTestHelpers.ts";

export function getFunctionNameLine(): string {
    return "/r/a.js: Function names need a verb from FUNCTION_VERBS";
}

export function createFakeLap(repoRoot: string, functionNameLines: string[], renames: DebtLog["exportedFunctionsToRename"]): SketchLap {
    const log: DebtLog = { files: {}, total: 0, details: {}, exportedFunctionsToRename: renames };
    const debt = createDebt({ functionName: functionNameLines });
    const scan = { debt, typeErrors: [], loadFailures: [], lossLines: [] };
    return { settings: createSettings(repoRoot), log, splitFiles: [], scan, openPlaces: [] };
}

// The source file and the log are real: the globals box reads both.
export function createGlobalsLap(repoRoot: string, sourceText: string, messageLines: number[]): SketchLap {
    writeFileSync(`${repoRoot}/a.ts`, sourceText);
    const eslintMessages = [];
    for (const line of messageLines)
        eslintMessages.push({ line, column: 1, message: "No global variables: x" });
    const detail = { eslintLines: messageLines, eslintMessages, longCommentLines: [], lineCount: 5, missingTest: false };
    const log: DebtLog = { files: { "a.ts": messageLines.length }, total: messageLines.length, details: { "a.ts": detail } };
    writeFileSync(`${repoRoot}/log.json`, JSON.stringify(log));
    const globalLines: string[] = [];
    for (const line of messageLines)
        globalLines.push(`a.ts: No global variables: x${line}`);
    const debt = createDebt({ globalVariable: globalLines });
    return { settings: createSettings(repoRoot), log, splitFiles: [], scan: { debt, typeErrors: [], loadFailures: [], lossLines: [] }, openPlaces: [] };
}
