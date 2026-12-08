#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { executeHooks } from "./executeHooks.ts";
import { type HookEntry } from "../shared/settings.ts";

function test_assert_exit_2_with_stderr_becomes_a_block_reason(): void {
    const dir = mkdtempSync(`${tmpdir()}/dispatch-`);
    writeFileSync(`${dir}/deny.mjs`, `process.stderr.write("blocked: bad command"); process.exit(2);`);
    const hooks: HookEntry[] = [{ event: "Stop", command: ["node", `${dir}/deny.mjs`] }];
    const settings = { defaults: { debugLoggingEnabled: false, enablements: { deny: { Stop: true } }, values: {}, hooks: [] }, user: { enablements: {}, values: {}, hooks: [] }, dispatcherDir: dir };
    const result = executeHooks({ hook_event_name: "Stop", cwd: dir }, hooks, settings);
    assert.deepEqual(JSON.parse(result), { decision: "block", reason: "blocked: bad command" });
}

function test_assert_a_hook_disabled_in_settings_does_not_run(): void {
    const dir = mkdtempSync(`${tmpdir()}/dispatch-`);
    const markerPath = `${dir}/ran.txt`;
    writeFileSync(`${dir}/skip.mjs`, `import { writeFileSync } from "node:fs"; writeFileSync("${markerPath}", "ran");`);
    const hooks: HookEntry[] = [{ event: "Stop", command: ["node", `${dir}/skip.mjs`] }];
    const settings = { defaults: { debugLoggingEnabled: false, enablements: { skip: { Stop: false } }, values: {}, hooks: [] }, user: { enablements: {}, values: {}, hooks: [] }, dispatcherDir: dir };
    const result = executeHooks({ hook_event_name: "Stop", cwd: dir }, hooks, settings);
    assert.equal(existsSync(markerPath), false);
    assert.equal(result, "");
}

function test_assert_matcher_Bash_skips_tool_name_Edit(): void {
    const dir = mkdtempSync(`${tmpdir()}/dispatch-`);
    const markerPath = `${dir}/ran.txt`;
    writeFileSync(`${dir}/skip.mjs`, `import { writeFileSync } from "node:fs"; writeFileSync("${markerPath}", "ran");`);
    const hooks: HookEntry[] = [{ event: "PreToolUse", matcher: "Bash", command: ["node", `${dir}/skip.mjs`] }];
    const settings = { defaults: { debugLoggingEnabled: false, enablements: { skip: { PreToolUse: true } }, values: {}, hooks: [] }, user: { enablements: {}, values: {}, hooks: [] }, dispatcherDir: dir };
    const input = { hook_event_name: "PreToolUse", tool_name: "Edit", tool_input: { file_path: "x.ts" }, cwd: dir };
    const result = executeHooks(input, hooks, settings);
    assert.equal(existsSync(markerPath), false);
    assert.equal(result, "");
}

function test_assert_plain_stdout_on_SessionStart_becomes_additionalContext(): void {
    const dir = mkdtempSync(`${tmpdir()}/dispatch-`);
    writeFileSync(`${dir}/greet.mjs`, `console.log("hello from session start");`);
    const hooks: HookEntry[] = [{ event: "SessionStart", command: ["node", `${dir}/greet.mjs`] }];
    const settings = { defaults: { debugLoggingEnabled: false, enablements: { greet: { SessionStart: true } }, values: {}, hooks: [] }, user: { enablements: {}, values: {}, hooks: [] }, dispatcherDir: dir };
    const result = executeHooks({ hook_event_name: "SessionStart", cwd: dir }, hooks, settings);
    assert.deepEqual(JSON.parse(result), {
        hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: "hello from session start" },
    });
}

function test_assert_exit_1_with_stderr_shows_up_in_systemMessage(): void {
    const dir = mkdtempSync(`${tmpdir()}/dispatch-`);
    writeFileSync(`${dir}/oops.mjs`, `process.stderr.write("oops"); process.exit(1);`);
    const hooks: HookEntry[] = [{ event: "Stop", command: ["node", `${dir}/oops.mjs`] }];
    const settings = { defaults: { debugLoggingEnabled: false, enablements: { oops: { Stop: true } }, values: {}, hooks: [] }, user: { enablements: {}, values: {}, hooks: [] }, dispatcherDir: dir };
    const result = executeHooks({ hook_event_name: "Stop", cwd: dir }, hooks, settings);
    assert.deepEqual(JSON.parse(result), { systemMessage: "[hook oops.mjs failed, exit 1] oops" });
}

function test_assert_the_child_receives_input_settings_with_its_values_from_getValues(): void {
    const dir = mkdtempSync(`${tmpdir()}/dispatch-`);
    const echoScript = `import { readFileSync } from "node:fs"; const input = JSON.parse(readFileSync(0, "utf8")); console.log(JSON.stringify({ systemMessage: input.settings.ECHO_KEY + "|" + input.settings.SHARED_KEY }));`;
    writeFileSync(`${dir}/echo.mjs`, echoScript);
    const hooks: HookEntry[] = [{ event: "Stop", command: ["node", `${dir}/echo.mjs`] }];
    const settings = {
        defaults: { debugLoggingEnabled: false, enablements: { echo: { Stop: true } }, values: { shared: { SHARED_KEY: "from-shared" }, echo: { ECHO_KEY: "from-echo" } }, hooks: [] },
        user: { enablements: {}, values: {}, hooks: [] },
        dispatcherDir: dir,
    };
    const result = executeHooks({ hook_event_name: "Stop", cwd: dir }, hooks, settings);
    assert.deepEqual(JSON.parse(result), { systemMessage: "from-echo|from-shared" });
}

function test_assert_Stop_with_nothing_to_say_returns_empty_string(): void {
    const dir = mkdtempSync(`${tmpdir()}/dispatch-`);
    writeFileSync(`${dir}/quiet.mjs`, `process.exit(0);`);
    const hooks: HookEntry[] = [{ event: "Stop", command: ["node", `${dir}/quiet.mjs`] }];
    const settings = { defaults: { debugLoggingEnabled: false, enablements: { quiet: { Stop: true } }, values: {}, hooks: [] }, user: { enablements: {}, values: {}, hooks: [] }, dispatcherDir: dir };
    const result = executeHooks({ hook_event_name: "Stop", cwd: dir }, hooks, settings);
    assert.equal(result, "");
}

function test_assert_Stop_and_SubagentStop_hooks_are_skipped_while_the_session_has_a_stop_hooks_off_marker(): void {
    const dir = mkdtempSync(`${tmpdir()}/dispatch-`);
    mkdirSync(`${dir}/stop-hooks-off`);
    writeFileSync(`${dir}/stop-hooks-off/sess-1`, "");
    const ranPath = `${dir}/ran.txt`;
    writeFileSync(`${dir}/mark.mjs`, `import { appendFileSync } from "node:fs"; appendFileSync("${ranPath}", "ran");`);
    const hooks: HookEntry[] = [
        { event: "Stop", command: ["node", `${dir}/mark.mjs`] },
        { event: "SubagentStop", command: ["node", `${dir}/mark.mjs`] },
    ];
    const settings = { defaults: { debugLoggingEnabled: false, enablements: { mark: { Stop: true, SubagentStop: true } }, values: {}, hooks: [] }, user: { enablements: {}, values: {}, hooks: [] }, dispatcherDir: dir };
    executeHooks({ hook_event_name: "Stop", session_id: "sess-1", cwd: dir }, hooks, settings);
    executeHooks({ hook_event_name: "SubagentStop", session_id: "sess-1", cwd: dir }, hooks, settings);
    assert.equal(existsSync(ranPath), false);
}

function test_assert_Stop_hooks_run_when_the_stop_hooks_off_marker_belongs_to_another_session(): void {
    const dir = mkdtempSync(`${tmpdir()}/dispatch-`);
    mkdirSync(`${dir}/stop-hooks-off`);
    writeFileSync(`${dir}/stop-hooks-off/sess-2`, "");
    const ranPath = `${dir}/ran.txt`;
    writeFileSync(`${dir}/mark.mjs`, `import { appendFileSync } from "node:fs"; appendFileSync("${ranPath}", "ran");`);
    const hooks: HookEntry[] = [{ event: "Stop", command: ["node", `${dir}/mark.mjs`] }];
    const settings = { defaults: { debugLoggingEnabled: false, enablements: { mark: { Stop: true } }, values: {}, hooks: [] }, user: { enablements: {}, values: {}, hooks: [] }, dispatcherDir: dir };
    executeHooks({ hook_event_name: "Stop", session_id: "sess-1", cwd: dir }, hooks, settings);
    assert.equal(existsSync(ranPath), true);
}

function test_assert_a_non_Stop_hook_still_runs_while_the_stop_hooks_off_marker_exists(): void {
    const dir = mkdtempSync(`${tmpdir()}/dispatch-`);
    mkdirSync(`${dir}/stop-hooks-off`);
    writeFileSync(`${dir}/stop-hooks-off/sess-1`, "");
    const ranPath = `${dir}/ran.txt`;
    writeFileSync(`${dir}/mark.mjs`, `import { appendFileSync } from "node:fs"; appendFileSync("${ranPath}", "ran");`);
    const hooks: HookEntry[] = [{ event: "PreToolUse", command: ["node", `${dir}/mark.mjs`] }];
    const settings = { defaults: { debugLoggingEnabled: false, enablements: { mark: { PreToolUse: true } }, values: {}, hooks: [] }, user: { enablements: {}, values: {}, hooks: [] }, dispatcherDir: dir };
    executeHooks({ hook_event_name: "PreToolUse", tool_name: "Bash", session_id: "sess-1", cwd: dir }, hooks, settings);
    assert.equal(existsSync(ranPath), true);
}

function main(): void {
    test("exit 2 with stderr becomes a block reason", test_assert_exit_2_with_stderr_becomes_a_block_reason);
    test("a hook disabled in settings does not run", test_assert_a_hook_disabled_in_settings_does_not_run);
    test("matcher Bash skips tool_name Edit", test_assert_matcher_Bash_skips_tool_name_Edit);
    test("plain stdout on SessionStart becomes additionalContext", test_assert_plain_stdout_on_SessionStart_becomes_additionalContext);
    test("exit 1 with stderr shows up in systemMessage", test_assert_exit_1_with_stderr_shows_up_in_systemMessage);
    test("the child receives input.settings with its values from getValues", test_assert_the_child_receives_input_settings_with_its_values_from_getValues);
    test("Stop with nothing to say returns empty string", test_assert_Stop_with_nothing_to_say_returns_empty_string);
    test("Stop and SubagentStop hooks are skipped while the session has a stop-hooks-off marker", test_assert_Stop_and_SubagentStop_hooks_are_skipped_while_the_session_has_a_stop_hooks_off_marker);
    test("Stop hooks run when the stop-hooks-off marker belongs to another session", test_assert_Stop_hooks_run_when_the_stop_hooks_off_marker_belongs_to_another_session);
    test("a non-Stop hook still runs while the stop-hooks-off marker exists", test_assert_a_non_Stop_hook_still_runs_while_the_stop_hooks_off_marker_exists);
}

if (import.meta.main) {
    main();
}
