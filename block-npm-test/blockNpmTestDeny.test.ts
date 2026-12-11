// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { executeHook, getHookSettings, getHookTestEnv, getMonitorLogPaths, waitForLog } from "./blockNpmTestFixtures.ts";
import { assertDeniedWithoutRun, createNodeProject } from "./blockNpmTestDenyTestHelpers.ts";

// Obsolete: two commands are now multi-part, so nothing runs.


// Obsolete: a command with cd is now multi-part, so nothing runs.

// Obsolete: a command with mkdir and cd is now multi-part, so nothing runs.

test("test_another_command_next_to_a_test_is_denied_without_a_run", () => {
    assertDeniedWithoutRun("touch marker && bun test");
    assertDeniedWithoutRun("bun test; touch marker");
    assertDeniedWithoutRun("bun test\ntouch marker");
    assertDeniedWithoutRun("bun test & touch marker");
    assertDeniedWithoutRun("bun test || touch marker");
});

test("test_command_substitution_is_denied_without_a_run", () => {
    assertDeniedWithoutRun("cd $(touch marker) && bun test");
    assertDeniedWithoutRun("bun test `touch marker`");
});

test("test_pipes_and_file_redirects_are_denied_without_a_run", () => {
    assertDeniedWithoutRun("bun test | tee marker");
    assertDeniedWithoutRun("bun test > marker");
    assertDeniedWithoutRun("bun test 2>&1marker");
});

test("test_a_command_hidden_by_quotes_or_a_shell_is_denied_without_a_run", () => {
    assertDeniedWithoutRun('A="x bun test x" touch marker; bun test');
    assertDeniedWithoutRun("A=x bun test touch marker; bun test");
    assertDeniedWithoutRun('bash -c "bun test"');
});

// Obsolete: 2>&1 is now multi-part, so nothing runs.


// Obsolete: a command with cd is now multi-part, so nothing runs.

// Obsolete: a command with cd is now multi-part, so nothing runs.


// Obsolete: a command with cd is now multi-part, so nothing runs.

test("test_plain_bun_test_in_a_plain_folder_is_denied", () => {
    // The chat folder has no package.json and the command has no cd.
    const plainFolder = mkdtempSync(`${tmpdir()}/plain-same-`);
    const hook = executeHook(plainFolder, "bun test");
    // The hook denies the call and starts one background run, which finishes.
    const logPaths = getMonitorLogPaths(hook.stdout);
    assert.equal(logPaths.length, 1, hook.stdout);
    waitForLog(logPaths[0]);
});

test("test_two_runs_in_one_millisecond_get_different_logs", () => {
    const plainFolder = mkdtempSync(`${tmpdir()}/plain-same-time-`);
    const clockPath = `${plainFolder}/frozenClock.js`;
    writeFileSync(clockPath, "Date.now = () => 1000000000000;\n");
    const input = JSON.stringify({ cwd: plainFolder, tool_input: { command: "bun test" }, settings: getHookSettings() });
    const logPaths: string[] = [];
    for (let runNumber = 0; runNumber < 2; runNumber++) {
        const hook = spawnSync("bun", ["--preload", clockPath, `${import.meta.dirname}/blockNpmTest.ts`], { input, encoding: "utf8", env: getHookTestEnv() });
        logPaths.push(getMonitorLogPaths(hook.stdout)[0]);
    }
    assert.notEqual(logPaths[0], logPaths[1]);
});

test("test_plain_bun_run_test_in_a_node_project_is_denied", () => {
    // The chat folder is a node project and the command has no cd.
    const project = createNodeProject("same-folder-");
    const hook = executeHook(project, "bun run test");
    // The hook denies the call and starts one background run, which finishes.
    const logPaths = getMonitorLogPaths(hook.stdout);
    assert.equal(logPaths.length, 1, hook.stdout);
    assert.match(waitForLog(logPaths[0]), /exit code: 0/);
});
