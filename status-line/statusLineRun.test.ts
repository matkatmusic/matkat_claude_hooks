import assert from "node:assert/strict";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { createSessionId, createStatusInput, createStatusTree, executeScript, getRedEscape, getStatusPath } from "./statusLineRunTestHelpers.ts";

test("hooks.json: both status lines refresh on a timer", () => {
    const settings = JSON.parse(readFileSync(join(import.meta.dirname, "hooks.json"), "utf8"));
    assert.equal(typeof settings.statusLine.refreshInterval, "number");
    assert.equal(typeof settings.subagentStatusLine.refreshInterval, "number");
});

test("turn-counter not wired: line shows a red marker instead of 0 turns and dashes", () => {
    const result = executeScript(getStatusPath(), createStatusInput("Opus 5", createSessionId()));
    assert.equal(result.status, 0);
    const lines = result.stdout.split("\n");
    const countersLine = lines[1];
    assert.ok(countersLine.includes(getRedEscape()));
    assert.ok(!countersLine.includes(" 0 turns"));
    assert.ok(!countersLine.includes("Tokens In:"));
});

test("turn-counter wired: line shows the turn count and tokens", () => {
    const sessionId = createSessionId();
    const root = createStatusTree();
    mkdirSync(join(root, "state"));
    writeFileSync(join(root, "state", `${sessionId}.json`), JSON.stringify({ sittings: [{ start: 1, turns: 3, end: "", tokensIn: 100, tokensOut: 10 }] }));
    const result = executeScript(join(root, "status-line", "status.ts"), createStatusInput("Opus 5", sessionId));
    rmSync(root, { recursive: true, force: true });
    const countersLine = result.stdout.split("\n")[1];
    assert.ok(countersLine.includes("3 turns"));
    assert.ok(countersLine.includes("Tokens In:"));
});

test("unknown model: the first line shows the error text, the other lines still print", () => {
    const result = executeScript(getStatusPath(), createStatusInput("Nova 9", createSessionId()));
    assert.equal(result.status, 0);
    const lines = result.stdout.split("\n");
    assert.ok(lines[0].includes("Nova 9"));
    assert.ok(lines[0].includes(getRedEscape()));
    assert.ok(lines.length > 2);
});
