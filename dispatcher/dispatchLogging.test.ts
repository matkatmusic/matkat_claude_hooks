#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { executeHooks } from "./executeHooks.ts";
import { type HookEntry } from "../shared/settings.ts";

function executeHookAndGetLogRoot(scriptText: string, hookName: string): string {
    const dir = mkdtempSync(`${tmpdir()}/dispatch-`);
    mkdirSync(`${dir}/.git`);
    writeFileSync(`${dir}/${hookName}.mjs`, scriptText);
    const hooks: HookEntry[] = [{ event: "Stop", command: ["node", `${dir}/${hookName}.mjs`] }];
    const settings = { defaults: { debugLoggingEnabled: false, enablements: { [hookName]: { Stop: true } }, values: {}, hooks: [] }, user: { enablements: {}, values: {}, hooks: [] }, dispatcherDir: dir };
    executeHooks({ hook_event_name: "Stop", session_id: "sess-1", cwd: dir }, hooks, settings);
    return dir;
}

interface DebugLogEntry {
    source: string;
    event: string;
    kind: string;
    input: unknown;
    stdout: string;
    stderr: string;
    status: number;
    signal: string | null;
    time: string;
}

function test_write_one_log_line_for_a_failing_hook(): void {
    const dir = executeHookAndGetLogRoot(`process.stderr.write("oops"); process.exit(1);`, "failing");
    const days = readdirSync(`${dir}/.claude_hooks/logs`);
    const logText = readFileSync(`${dir}/.claude_hooks/logs/${days[0]}/failing.log`, "utf8");
    assert.match(logText, /^\S+ session=sess-1 event=Stop exit-code: exit 1: oops\n$/);
}

function test_write_no_log_for_exit_2(): void {
    const dir = executeHookAndGetLogRoot(`process.stderr.write("blocked"); process.exit(2);`, "blocker");
    assert.equal(existsSync(`${dir}/.claude_hooks`), false);
}

function executeHookWithDebugSetting(debugLoggingEnabled: boolean): string {
    const dir = mkdtempSync(`${tmpdir()}/dispatch-`);
    mkdirSync(`${dir}/.git`);
    writeFileSync(`${dir}/echo.mjs`, `process.stdout.write("hello"); process.stderr.write("warn");`);
    const hooks: HookEntry[] = [{ event: "Stop", command: ["node", `${dir}/echo.mjs`] }];
    const settings = { defaults: { debugLoggingEnabled, enablements: { echo: { Stop: true } }, values: {}, hooks: [] }, user: { enablements: {}, values: {}, hooks: [] }, dispatcherDir: dir };
    executeHooks({ hook_event_name: "Stop", session_id: "sess-1", cwd: dir }, hooks, settings);
    return dir;
}

function test_write_no_debug_log_when_debug_logging_is_off(): void {
    const dir = executeHookWithDebugSetting(false);
    assert.equal(existsSync(`${dir}/.claude_hooks/debug`), false);
}

function listDebugLogLines(dir: string): string[] {
    const logText = readFileSync(`${dir}/.claude_hooks/debug/sess-1.jsonl`, "utf8");
    const trimmedLogText = logText.trim();
    return trimmedLogText.split("\n");
}

function assertEchoDebugEntry(entry: DebugLogEntry, dir: string): void {
    assert.equal(entry.source, "echo");
    assert.equal(entry.event, "Stop");
    assert.equal(entry.kind, "dispatched-hook");
    assert.deepEqual(entry.input, { hook_event_name: "Stop", session_id: "sess-1", cwd: dir, settings: {} });
    assert.equal(entry.stdout, "hello");
    assert.equal(entry.stderr, "warn");
    assert.equal(entry.status, 0);
    assert.equal(entry.signal, null);
    assert.match(entry.time, /^\d{4}-\d{2}-\d{2}T/);
}

function test_write_one_debug_line_with_input_and_output_when_debug_logging_is_on(): void {
    const dir = executeHookWithDebugSetting(true);
    const lines = listDebugLogLines(dir);
    assert.equal(lines.length, 1);
    const entry: DebugLogEntry = JSON.parse(lines[0]);
    assertEchoDebugEntry(entry, dir);
    assert.equal(readFileSync(`${dir}/.gitignore`, "utf8"), ".claude_hooks/\n");
}

function test_add_claude_hooks_to_gitignore_once_across_two_failures(): void {
    const dir = executeHookAndGetLogRoot(`process.exit(1);`, "failing");
    const settings = { defaults: { debugLoggingEnabled: false, enablements: { failing: { Stop: true } }, values: {}, hooks: [] }, user: { enablements: {}, values: {}, hooks: [] }, dispatcherDir: dir };
    const hooks: HookEntry[] = [{ event: "Stop", command: ["node", `${dir}/failing.mjs`] }];
    executeHooks({ hook_event_name: "Stop", session_id: "sess-1", cwd: dir }, hooks, settings);
    assert.equal(readFileSync(`${dir}/.gitignore`, "utf8"), ".claude_hooks/\n");
}

function main(): void {
    test("a failing hook writes one log line under .claude_hooks/logs", test_write_one_log_line_for_a_failing_hook);
    test("exit 2 writes no log", test_write_no_log_for_exit_2);
    test("debug logging off writes no debug log", test_write_no_debug_log_when_debug_logging_is_off);
    test("debug logging on writes one line with the input and output of the hook", test_write_one_debug_line_with_input_and_output_when_debug_logging_is_on);
    test(".gitignore gets .claude_hooks/ once across two failures", test_add_claude_hooks_to_gitignore_once_across_two_failures);
}

if (import.meta.main) {
    main();
}
