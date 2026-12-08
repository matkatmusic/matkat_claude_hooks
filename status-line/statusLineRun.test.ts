import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

function getStatusPath(): string {
    return join(import.meta.dirname, "status.ts");
}

function getRedEscape(): string {
    return "\x1b[31m";
}

function createStatusTree(): string {
    const root = mkdtempSync(join(tmpdir(), "status-line-test-"));
    cpSync(join(import.meta.dirname, "..", "shared"), join(root, "shared"), { recursive: true });
    cpSync(import.meta.dirname, join(root, "status-line"), { recursive: true });
    mkdirSync(join(root, "dispatcher"));
    const dispatch = { enablements: {}, values: { shared: { CLAUDE_HOOKS_SESSION_STATE_DIR: join(root, "state") } }, hooks: [] };
    writeFileSync(join(root, "dispatcher", "dispatch.json"), JSON.stringify(dispatch));
    return root;
}

function createSessionId(): string {
    const randomNumber = Math.random();
    const randomText = randomNumber.toString(36);
    const randomSuffix = randomText.slice(2);
    return `status-line-test-${Date.now()}-${randomSuffix}`;
}

function executeScript(scriptPath: string, input: object) {
    const result = spawnSync("bun", [scriptPath], {
        input: JSON.stringify(input),
        encoding: "utf8",
    });
    return result;
}

function createStatusInput(displayName: string, sessionId: string) {
    return { session_id: sessionId, model: { id: "x", display_name: displayName }, workspace: { current_dir: tmpdir() } };
}

function test_assertBothStatusLinesRefreshOnTimer(): void {
    const settings = JSON.parse(readFileSync(join(import.meta.dirname, "hooks.json"), "utf8"));
    assert.equal(typeof settings.statusLine.refreshInterval, "number");
    assert.equal(typeof settings.subagentStatusLine.refreshInterval, "number");
}

function test_assertUnwiredTurnCounterShowsRedMarker(): void {
    const result = executeScript(getStatusPath(), createStatusInput("Opus 5", createSessionId()));
    assert.equal(result.status, 0);
    const lines = result.stdout.split("\n");
    const countersLine = lines[1];
    assert.ok(countersLine.includes(getRedEscape()));
    assert.ok(!countersLine.includes(" 0 turns"));
    assert.ok(!countersLine.includes("Tokens In:"));
}

function test_assertWiredTurnCounterShowsTurnsAndTokens(): void {
    const sessionId = createSessionId();
    const root = createStatusTree();
    mkdirSync(join(root, "state"));
    writeFileSync(join(root, "state", `${sessionId}.json`), JSON.stringify({ sittings: [{ start: 1, turns: 3, end: "", tokensIn: 100, tokensOut: 10 }] }));
    const result = executeScript(join(root, "status-line", "status.ts"), createStatusInput("Opus 5", sessionId));
    rmSync(root, { recursive: true, force: true });
    const countersLine = result.stdout.split("\n")[1];
    assert.ok(countersLine.includes("3 turns"));
    assert.ok(countersLine.includes("Tokens In:"));
}

function test_assertUnknownModelShowsErrorAndOtherLinesPrint(): void {
    const result = executeScript(getStatusPath(), createStatusInput("Nova 9", createSessionId()));
    assert.equal(result.status, 0);
    const lines = result.stdout.split("\n");
    assert.ok(lines[0].includes("Nova 9"));
    assert.ok(lines[0].includes(getRedEscape()));
    assert.ok(lines.length > 2);
}

test("hooks.json: both status lines refresh on a timer", test_assertBothStatusLinesRefreshOnTimer);

test("turn-counter not wired: line shows a red marker instead of 0 turns and dashes", test_assertUnwiredTurnCounterShowsRedMarker);

test("turn-counter wired: line shows the turn count and tokens", test_assertWiredTurnCounterShowsTurnsAndTokens);

test("unknown model: the first line shows the error text, the other lines still print", test_assertUnknownModelShowsErrorAndOtherLinesPrint);
