import { test } from "node:test";
import { strict as assert } from "node:assert";
import { HookOutcome, createProjectFolder, getHookOutcome } from "./blockNpmTestRulesFixtures.ts";
import { test_assertMultiPartTestCommandIsDenied, test_assertSingleTestCommandRunsInBackground } from "./blockNpmTestRulesCommandsAsserts.ts";
import { listMultiPartTestCommands, listOtherCommands, listSingleTestCommands } from "./blockNpmTestRulesCommandsTestHelpers.ts";

test("test_single_test_command_runs_in_background", { timeout: 300000 }, () => {
    for (const command of listSingleTestCommands()) {
        test_assertSingleTestCommandRunsInBackground(command);
    }
});

test("test_multi_part_test_command_is_denied_without_a_run", () => {
    for (const command of listMultiPartTestCommands()) {
        test_assertMultiPartTestCommandIsDenied(command);
    }
});

test("test_command_that_is_not_a_test_passes", () => {
    for (const command of listOtherCommands()) {
        const project = createProjectFolder({ build: "bun build viewer.ts", "test:baseline": "bun test" });
        assert.equal(getHookOutcome({ command }, project), HookOutcome.Silent, command);
    }
});

test("test_bun_run_script_passes_in_a_folder_without_package_json", () => {
    assert.equal(getHookOutcome({ command: "bun run script.ts" }, createProjectFolder()), HookOutcome.Silent);
});

test("test_test_command_behind_rtk_proxy_is_blocked", () => {
    // The command shape that passed the hook: a cd chain, rtk proxy before the test, and a pipe.
    const command = "cd x && rtk proxy git add y && rtk proxy bun test 2>&1 | head -5";
    assert.equal(getHookOutcome({ command }, createProjectFolder({})), HookOutcome.DeniedWithoutRun);
});

test("test_test_command_in_rtk_run_c_is_blocked", () => {
    // rtk gives the text after -c or --command to a shell, like bash -c.
    assert.equal(getHookOutcome({ command: 'rtk run -c "bun test"' }, createProjectFolder({})), HookOutcome.DeniedWithoutRun);
    assert.equal(getHookOutcome({ command: 'rtk run --command "bun test"' }, createProjectFolder({})), HookOutcome.DeniedWithoutRun);
});

test("test_test_command_behind_an_rtk_flag_is_blocked", () => {
    // A flag of rtk can stand before the subcommand, or before the test command.
    assert.equal(getHookOutcome({ command: "rtk -v proxy bun test" }, createProjectFolder({})), HookOutcome.RunInBackground);
    assert.equal(getHookOutcome({ command: "rtk -v bun test" }, createProjectFolder({})), HookOutcome.RunInBackground);
});

test("test_quoted_test_command_behind_rtk_proxy_is_blocked", () => {
    // The whole test command is one quoted word.
    assert.equal(getHookOutcome({ command: 'rtk proxy "bun test"' }, createProjectFolder({})), HookOutcome.DeniedWithoutRun);
});
