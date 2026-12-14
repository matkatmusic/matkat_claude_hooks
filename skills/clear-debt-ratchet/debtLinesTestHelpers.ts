// test-helpers
// import { strict as assert } from "node:assert";
// import { listDebtLines } from "./debtLines.ts";
// import { LapActionName, selectLapAction } from "./lapAction.ts";
// import { buildLapFacts, buildLapState } from "./lapTestHelper.ts";
import type { DebtLog } from "./orderDebtFixes.ts";

export function buildLog(lineCount: number): DebtLog {
    const detail = { eslintLines: [3], eslintMessages: [{ line: 3, column: 1, message: "bad name" }], longCommentLines: [7], lineCount, missingTest: true };
    const cleanDetail = { eslintLines: [], eslintMessages: [], longCommentLines: [], lineCount, missingTest: false };
    return { files: { "/b.ts": 3, "/a.ts": 0 }, total: 3, details: { "/b.ts": detail, "/a.ts": cleanDetail } };
}

// A log with the same message on each given line of /b.ts.
export function buildLogOfLines(lines: number[]): DebtLog {
    const log = buildLog(10);
    const eslintMessages = [];
    for (const line of lines)
        eslintMessages.push({ line, column: 1, message: "bad name" });
    log.details["/b.ts"] = { ...log.details["/b.ts"], eslintMessages, longCommentLines: [], missingTest: false };
    return log;
}

// // The action of a call when the last lap started with other debt entry lines.
// export function assertActionAfterLines(lastLines: number[], lines: number[], action: LapActionName): void {
//     const state = buildLapState({ lapCount: 1, lastLapDebtLines: listDebtLines(buildLogOfLines(lastLines)) });
//     const facts = buildLapFacts({ debtLines: listDebtLines(buildLogOfLines(lines)) });
//     assert.equal(selectLapAction(facts, state).action, action);
// }
