// test-helpers
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { getLoopWorkflowCopyPath } from "./fixWorkflowFolder.ts";
import { buildBodyFromLog } from "./skillBodyTestHelper.ts";

export function assertCommandTextGivesTheFilesPerAgent(commandText: string, filesPerAgent: number): void {
    const { repo } = buildBodyFromLog(commandText, ["a.ts"], []);
    assert.ok(readFileSync(getLoopWorkflowCopyPath(repo), "utf8").includes(`const filesPerAgent = ${filesPerAgent}\n`));
}

export function assertCommandTextThrowsForTheFilesPerAgent(commandText: string): void {
    assert.throws(buildBodyFromLog.bind(null, commandText, ["a.ts"], []), /files per agent/);
}

export function assertCommandTextGivesTheMaxHelpers(commandText: string, maxHelpers: number): void {
    const { repo } = buildBodyFromLog(commandText, ["a.ts"], []);
    assert.ok(readFileSync(getLoopWorkflowCopyPath(repo), "utf8").includes(`const maxHelpers = ${maxHelpers}\n`));
}

export function assertCommandTextThrowsForTheNumberOfHelpers(commandText: string): void {
    assert.throws(buildBodyFromLog.bind(null, commandText, ["a.ts"], []), /number of helpers/);
}
