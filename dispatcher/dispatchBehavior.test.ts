#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { executeHooks } from "./executeHooks.ts";
import { type HookEntry } from "../shared/settings.ts";

test("exit 2 with stderr becomes a block reason", () => {
    const dir = mkdtempSync(`${tmpdir()}/dispatch-`);
    writeFileSync(`${dir}/deny.mjs`, `process.stderr.write("blocked: bad command"); process.exit(2);`);
    const hooks: HookEntry[] = [{ event: "Stop", command: ["node", `${dir}/deny.mjs`] }];
    const settings = { defaults: { debugLoggingEnabled: false, enablements: { deny: { Stop: true } }, values: {}, hooks: [] }, user: { enablements: {}, values: {}, hooks: [] }, dispatcherDir: dir };
    const result = executeHooks({ hook_event_name: "Stop", cwd: dir }, hooks, settings);
    assert.deepEqual(JSON.parse(result), { decision: "block", reason: "blocked: bad command" });
});

test("a hook disabled in settings does not run", () => {
    const dir = mkdtempSync(`${tmpdir()}/dispatch-`);
    const markerPath = `${dir}/ran.txt`;
    writeFileSync(`${dir}/skip.mjs`, `import { writeFileSync } from "node:fs"; writeFileSync("${markerPath}", "ran");`);
    const hooks: HookEntry[] = [{ event: "Stop", command: ["node", `${dir}/skip.mjs`] }];
    const settings = { defaults: { debugLoggingEnabled: false, enablements: { skip: { Stop: false } }, values: {}, hooks: [] }, user: { enablements: {}, values: {}, hooks: [] }, dispatcherDir: dir };
    const result = executeHooks({ hook_event_name: "Stop", cwd: dir }, hooks, settings);
    assert.equal(existsSync(markerPath), false);
    assert.equal(result, "");
});

test("matcher Bash skips tool_name Edit", () => {
    const dir = mkdtempSync(`${tmpdir()}/dispatch-`);
    const markerPath = `${dir}/ran.txt`;
    writeFileSync(`${dir}/skip.mjs`, `import { writeFileSync } from "node:fs"; writeFileSync("${markerPath}", "ran");`);
    const hooks: HookEntry[] = [{ event: "PreToolUse", matcher: "Bash", command: ["node", `${dir}/skip.mjs`] }];
    const settings = { defaults: { debugLoggingEnabled: false, enablements: { skip: { PreToolUse: true } }, values: {}, hooks: [] }, user: { enablements: {}, values: {}, hooks: [] }, dispatcherDir: dir };
    const input = { hook_event_name: "PreToolUse", tool_name: "Edit", tool_input: { file_path: "x.ts" }, cwd: dir };
    const result = executeHooks(input, hooks, settings);
    assert.equal(existsSync(markerPath), false);
    assert.equal(result, "");
});

test("plain stdout on SessionStart becomes additionalContext", () => {
    const dir = mkdtempSync(`${tmpdir()}/dispatch-`);
    writeFileSync(`${dir}/greet.mjs`, `console.log("hello from session start");`);
    const hooks: HookEntry[] = [{ event: "SessionStart", command: ["node", `${dir}/greet.mjs`] }];
    const settings = { defaults: { debugLoggingEnabled: false, enablements: { greet: { SessionStart: true } }, values: {}, hooks: [] }, user: { enablements: {}, values: {}, hooks: [] }, dispatcherDir: dir };
    const result = executeHooks({ hook_event_name: "SessionStart", cwd: dir }, hooks, settings);
    assert.deepEqual(JSON.parse(result), {
        hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: "hello from session start" },
    });
});

test("exit 1 with stderr shows up in systemMessage", () => {
    const dir = mkdtempSync(`${tmpdir()}/dispatch-`);
    writeFileSync(`${dir}/oops.mjs`, `process.stderr.write("oops"); process.exit(1);`);
    const hooks: HookEntry[] = [{ event: "Stop", command: ["node", `${dir}/oops.mjs`] }];
    const settings = { defaults: { debugLoggingEnabled: false, enablements: { oops: { Stop: true } }, values: {}, hooks: [] }, user: { enablements: {}, values: {}, hooks: [] }, dispatcherDir: dir };
    const result = executeHooks({ hook_event_name: "Stop", cwd: dir }, hooks, settings);
    assert.deepEqual(JSON.parse(result), { systemMessage: "[hook oops.mjs failed, exit 1] oops" });
});

test("the child receives input.settings with its values from getValues", () => {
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
});

test("Stop with nothing to say returns empty string", () => {
    const dir = mkdtempSync(`${tmpdir()}/dispatch-`);
    writeFileSync(`${dir}/quiet.mjs`, `process.exit(0);`);
    const hooks: HookEntry[] = [{ event: "Stop", command: ["node", `${dir}/quiet.mjs`] }];
    const settings = { defaults: { debugLoggingEnabled: false, enablements: { quiet: { Stop: true } }, values: {}, hooks: [] }, user: { enablements: {}, values: {}, hooks: [] }, dispatcherDir: dir };
    const result = executeHooks({ hook_event_name: "Stop", cwd: dir }, hooks, settings);
    assert.equal(result, "");
});

test("Stop and SubagentStop hooks are skipped while the session has a stop-hooks-off marker", () => {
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
});

test("Stop hooks run when the stop-hooks-off marker belongs to another session", () => {
    const dir = mkdtempSync(`${tmpdir()}/dispatch-`);
    mkdirSync(`${dir}/stop-hooks-off`);
    writeFileSync(`${dir}/stop-hooks-off/sess-2`, "");
    const ranPath = `${dir}/ran.txt`;
    writeFileSync(`${dir}/mark.mjs`, `import { appendFileSync } from "node:fs"; appendFileSync("${ranPath}", "ran");`);
    const hooks: HookEntry[] = [{ event: "Stop", command: ["node", `${dir}/mark.mjs`] }];
    const settings = { defaults: { debugLoggingEnabled: false, enablements: { mark: { Stop: true } }, values: {}, hooks: [] }, user: { enablements: {}, values: {}, hooks: [] }, dispatcherDir: dir };
    executeHooks({ hook_event_name: "Stop", session_id: "sess-1", cwd: dir }, hooks, settings);
    assert.equal(existsSync(ranPath), true);
});

test("a non-Stop hook still runs while the stop-hooks-off marker exists", () => {
    const dir = mkdtempSync(`${tmpdir()}/dispatch-`);
    mkdirSync(`${dir}/stop-hooks-off`);
    writeFileSync(`${dir}/stop-hooks-off/sess-1`, "");
    const ranPath = `${dir}/ran.txt`;
    writeFileSync(`${dir}/mark.mjs`, `import { appendFileSync } from "node:fs"; appendFileSync("${ranPath}", "ran");`);
    const hooks: HookEntry[] = [{ event: "PreToolUse", command: ["node", `${dir}/mark.mjs`] }];
    const settings = { defaults: { debugLoggingEnabled: false, enablements: { mark: { PreToolUse: true } }, values: {}, hooks: [] }, user: { enablements: {}, values: {}, hooks: [] }, dispatcherDir: dir };
    executeHooks({ hook_event_name: "PreToolUse", tool_name: "Bash", session_id: "sess-1", cwd: dir }, hooks, settings);
    assert.equal(existsSync(ranPath), true);
});
