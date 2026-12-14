// test-helpers Shared by the test files of the lap rules.
// import type { LapFacts } from "./lapAction.ts";
// import { createEmptyLapState, type LapState } from "./lapState.ts";
import type { TypeCheckError } from "./typeChecks.ts";

// export function buildLapFacts(changes: Partial<LapFacts>): LapFacts {
//     return { total: 5, splitFiles: [], debtLines: ["a.ts:1: x"], hasRenames: false, hasValueJobs: false, testFormLines: [], renameLines: [], hasRestWork: true, ...changes };
// }
//
// export function buildLapState(changes: Partial<LapState>): LapState {
//     return { ...createEmptyLapState(), ...changes };
// }

export function buildTypeError(filePath: string, line: number, message = "bad type"): TypeCheckError {
    return { tsconfigPath: "/repo/tsconfig.json", filePath, line, code: "TS2322", message };
}
