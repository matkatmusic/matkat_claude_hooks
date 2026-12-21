// test-helpers
import { strict as assert } from "node:assert";
import { resolve } from "node:path";
// import { readFileSync } from "node:fs";
// import { getLoopWorkflowCopyPath } from "./fixWorkflowFolder.ts";
import { buildBodyFromLog } from "./skillBodyTestHelper.ts";

export function getStartDebtSessionCommandLine(helperCount: number): string {
    return `bun "${resolve(import.meta.dirname, "startDebtSession.ts")}" ${helperCount}`;
}

export function assertCommandTextGivesTheHelperCount(commandText: string, helperCount: number): void {
    const { body } = buildBodyFromLog(commandText, ["a.ts"], []);
    assert.ok(body.split("\n").includes(getStartDebtSessionCommandLine(helperCount)));
}

export function assertCommandTextThrowsForTheExtraWord(commandText: string, extraWord: string): void {
    assert.throws(buildBodyFromLog.bind(null, commandText, ["a.ts"], []), new RegExp(`extra word: ${extraWord}`));
}

// export function assertCommandTextGivesTheFilesPerAgent(commandText: string, filesPerAgent: number): void {
//     const { repo } = buildBodyFromLog(commandText, ["a.ts"], []);
//     assert.ok(readFileSync(getLoopWorkflowCopyPath(repo), "utf8").includes(`const filesPerAgent = ${filesPerAgent}\n`));
// }

// export function assertCommandTextThrowsForTheFilesPerAgent(commandText: string): void {
//     assert.throws(buildBodyFromLog.bind(null, commandText, ["a.ts"], []), /files per agent/);
// }

// export function assertCommandTextGivesTheMaxHelpers(commandText: string, maxHelpers: number): void {
//     const { repo } = buildBodyFromLog(commandText, ["a.ts"], []);
//     assert.ok(readFileSync(getLoopWorkflowCopyPath(repo), "utf8").includes(`const maxHelpers = ${maxHelpers}\n`));
// }

export function assertCommandTextThrowsForTheNumberOfHelpers(commandText: string): void {
    assert.throws(buildBodyFromLog.bind(null, commandText, ["a.ts"], []), /number of helpers/);
}
