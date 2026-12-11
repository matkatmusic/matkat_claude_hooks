// test-helpers
import { strict as assert } from "node:assert";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { executeHook } from "./blockNpmTestFixtures.ts";

export function createNodeProject(prefix: string): string {
    const project = mkdtempSync(`${tmpdir()}/${prefix}`);
    writeFileSync(`${project}/package.json`, JSON.stringify({ scripts: { test: "node --test" } }));
    writeFileSync(`${project}/fast.test.js`, 'require("node:test").test("fast", () => {});');
    return project;
}

export function assertDeniedWithoutRun(command: string): void {
    const chatFolder = createNodeProject("unsafe-");
    const hook = executeHook(chatFolder, command);
    const output = JSON.parse(hook.stdout).hookSpecificOutput;
    assert.equal(output.permissionDecision, "deny");
    assert.doesNotMatch(output.permissionDecisionReason, /monitorTestRun/);
    assert.equal(existsSync(`${chatFolder}/marker`), false);
}
