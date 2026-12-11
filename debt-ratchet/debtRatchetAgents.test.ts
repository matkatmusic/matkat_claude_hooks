// Workflow agents of one chat share session_id: each agent needs its own block count and debt total.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { executeHook } from "./debtRatchetTestHelpers.ts";
import { createStopInput, createLedgerDir, blockThreeTimes } from "./debtRatchetAgentsTestHelpers.ts";

test("the same agent is released after three blocks", () => {
    const input = createStopInput(createLedgerDir(), "SubagentStop", "agent-a");
    blockThreeTimes(input);
    assert.equal(executeHook({ ...input, stop_hook_active: true }), "");
});

test("blocks of one agent do not count for another", () => {
    const ledgerDir = createLedgerDir();
    blockThreeTimes(createStopInput(ledgerDir, "SubagentStop", "agent-a"));
    const secondAgent = createStopInput(ledgerDir, "SubagentStop", "agent-b");
    assert.match(executeHook({ ...secondAgent, stop_hook_active: true }), /"decision":"block"/);
});

test("the debt total of one agent is not used for another", () => {
    const ledgerDir = createLedgerDir();
    executeHook(createStopInput(ledgerDir, "SubagentStop", "agent-a"));
    assert.match(executeHook(createStopInput(ledgerDir, "SubagentStop", "agent-b")), /Style debt is 10 and must drop to 0 or fewer/);
});

test("a main chat stop keeps the session file names", () => {
    const ledgerDir = createLedgerDir();
    executeHook(createStopInput(ledgerDir, "Stop", undefined));
    assert.equal(existsSync(`${ledgerDir}/shared-session.json`), true);
    assert.equal(existsSync(`${ledgerDir}/shared-session.blocks`), true);
});

test("a SubagentStop without agent_id fails", () => {
    const input = createStopInput(createLedgerDir(), "SubagentStop", undefined);
    const run = spawnSync("bun", [`${import.meta.dirname}/debtRatchet.ts`], { input: JSON.stringify(input), encoding: "utf8" });
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /agent_id/);
});
