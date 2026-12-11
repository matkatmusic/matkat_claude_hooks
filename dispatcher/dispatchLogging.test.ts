#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { executeHooks } from "./executeHooks.ts";
import { type HookEntry } from "../shared/settings.ts";
import { executeHookAndGetLogRoot, executeHookWithDebugSetting } from "./dispatchLoggingTestHelpers.ts";

test("a failing hook writes one log line under .claude_hooks/logs", () => {
    const dir = executeHookAndGetLogRoot(`process.stderr.write("oops"); process.exit(1);`, "failing");
    const days = readdirSync(`${dir}/.claude_hooks/logs`);
    const logText = readFileSync(`${dir}/.claude_hooks/logs/${days[0]}/failing.log`, "utf8");
    assert.match(logText, /^\S+ session=sess-1 event=Stop exit-code: exit 1: oops\n$/);
});

test("exit 2 writes no log", () => {
    const dir = executeHookAndGetLogRoot(`process.stderr.write("blocked"); process.exit(2);`, "blocker");
    assert.equal(existsSync(`${dir}/.claude_hooks`), false);
});

test("debug logging off writes no debug log", () => {
    const dir = executeHookWithDebugSetting(false);
    assert.equal(existsSync(`${dir}/.claude_hooks/debug`), false);
});

test("debug logging on writes one line with the input and output of the hook", () => {
    const dir = executeHookWithDebugSetting(true);
    const logText = readFileSync(`${dir}/.claude_hooks/debug/sess-1.jsonl`, "utf8");
    const lines = logText.trim().split("\n");
    assert.equal(lines.length, 1);
    const { time, ...entryWithoutTime } = JSON.parse(lines[0]);
    const input = { hook_event_name: "Stop", session_id: "sess-1", cwd: dir, settings: {} };
    assert.deepEqual(entryWithoutTime, { source: "echo", event: "Stop", kind: "dispatched-hook", input, stdout: "hello", stderr: "warn", status: 0, signal: null });
    assert.match(time, /^\d{4}-\d{2}-\d{2}T/);
    assert.equal(readFileSync(`${dir}/.gitignore`, "utf8"), ".claude_hooks/\n");
});

test(".gitignore gets .claude_hooks/ once across two failures", () => {
    const dir = executeHookAndGetLogRoot(`process.exit(1);`, "failing");
    const settings = { defaults: { debugLoggingEnabled: false, enablements: { failing: { Stop: true } }, values: {}, hooks: [] }, user: { enablements: {}, values: {}, hooks: [] }, dispatcherDir: dir };
    const hooks: HookEntry[] = [{ event: "Stop", command: ["node", `${dir}/failing.mjs`] }];
    executeHooks({ hook_event_name: "Stop", session_id: "sess-1", cwd: dir }, hooks, settings);
    assert.equal(readFileSync(`${dir}/.gitignore`, "utf8"), ".claude_hooks/\n");
});
