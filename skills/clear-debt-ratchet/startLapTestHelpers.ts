// test-helpers
/* Out of use: S_TURN_OFF_OLD.
import { writeFileSync } from "node:fs";
import type { DebtLog } from "./orderDebtFixes.ts";
import { createFolder } from "./skillBodyTestHelper.ts";
import type { LapSettings } from "./startFixLap.ts";

export function createSettings(repoRoot: string): LapSettings {
    return { maxHelpers: 2, filesPerAgent: 1, repoRoot, logPath: `${repoRoot}/log.json`, maxFileLines: 100 };
}

// A repo with one file that has a long comment line, so the lap needs only a fix.
export function createDebtRepo(): { repo: string; log: DebtLog } {
    const repo = createFolder();
    writeFileSync(`${repo}/a.ts`, "export {};\n");
    const detail = { eslintLines: [], eslintMessages: [], longCommentLines: [1], lineCount: 1, missingTest: false };
    const log: DebtLog = { files: { "a.ts": 1 }, total: 1, details: { "a.ts": detail } };
    writeFileSync(`${repo}/log.json`, JSON.stringify(log));
    return { repo, log };
}
*/
