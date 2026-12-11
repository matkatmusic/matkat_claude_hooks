// test-helpers
import { strict as assert } from "node:assert";
import { existsSync } from "node:fs";
import { HookOutcome, createProjectFolder, getHookOutcome } from "./blockNpmTestRulesFixtures.ts";

export function test_assertSingleTestCommandRunsInBackground(command: string): void {
    assert.equal(getHookOutcome({ command }, createProjectFolder({})), HookOutcome.RunInBackground);
}

export function test_assertMultiPartTestCommandIsDenied(command: string): void {
    const project = createProjectFolder({});
    assert.equal(getHookOutcome({ command }, project), HookOutcome.DeniedWithoutRun);
    assert.equal(existsSync(`${project}/marker`), false);
}
