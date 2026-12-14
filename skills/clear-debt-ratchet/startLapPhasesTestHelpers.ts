// test-helpers
import { writeFileSync } from "node:fs";
import { listTestFileMessages } from "./debtPhases.ts";
// import { createEmptyLapState, writeLapState } from "./lapState.ts";
import type { DebtLog } from "./orderDebtFixes.ts";
import { createDebtRepo } from "./startLapLaunchTestHelper.ts";

// a.ts has style debt, b.test.ts has test file form debt.
export function createFormRepo(): { repo: string; log: DebtLog } {
    const { repo, log } = createDebtRepo();
    writeFileSync(`${repo}/b.test.ts`, "const x = 1;\n");
    const message = { line: 1, column: 1, message: listTestFileMessages()[0] };
    const detail = { eslintLines: [1], eslintMessages: [message], longCommentLines: [], lineCount: 1, missingTest: false };
    const bothLog: DebtLog = { files: { ...log.files, "b.test.ts": 1 }, total: 2, details: { ...log.details, "b.test.ts": detail } };
    writeFileSync(`${repo}/log.json`, JSON.stringify(bothLog));
    return { repo, log: bothLog };
}

// // The test guard put one file of the form repo back to its old text.
// export function createPutBackRepo(putBackFile: string): { repo: string; log: DebtLog } {
//     const { repo, log } = createFormRepo();
//     writeLapState(repo, { ...createEmptyLapState(), putBackFiles: [`${repo}/${putBackFile}`] });
//     return { repo, log };
// }
//
// // The only debt is in a.ts, and the test guard put a.ts back.
// export function createPutBackSourceRepo(): { repo: string; log: DebtLog } {
//     const { repo, log } = createDebtRepo();
//     writeLapState(repo, { ...createEmptyLapState(), putBackFiles: [`${repo}/a.ts`] });
//     return { repo, log };
// }
