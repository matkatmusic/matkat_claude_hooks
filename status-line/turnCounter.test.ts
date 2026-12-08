// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { tmpdir } from "node:os";
import { writeFile } from "node:fs/promises";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import type { Sitting } from "../shared/sessionState.ts";
import { applyEvent } from "./turnCounter.ts";

function getScratchRoot(): string {
    return "/private/tmp";
}

function getSampleEvents(): string[] {
    return [
        "SessionStart",
        "Stop",
        "Stop",
        "StopFailure",
        "SessionEnd",
        "SessionStart",
        "Stop",
    ];
}

function computeSittingsAfterEvents(): Sitting[] {
    const events = getSampleEvents();
    let sittings: Sitting[] = [];
    let clock = 1000;
    for (const event of events)
        sittings = applyEvent(sittings, event, clock++);
    return sittings;
}

function createSessionId(): string {
    const randomNumber = Math.random();
    const randomText = randomNumber.toString(36);
    const randomSuffix = randomText.slice(2);
    return `sess-${Date.now()}-${randomSuffix}`;
}

function createTranscriptLine(id: string, inTok: number, outTok: number): string {
    return JSON.stringify({ message: { id, usage: { input_tokens: inTok, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, output_tokens: outTok } } });
}

function executeHookEvent(sessionId: string, stateDir: string, transcriptPath: string | undefined, input: object) {
    const settings = { CLAUDE_HOOKS_SESSION_STATE_DIR: stateDir, CLAUDE_HOOKS_STATUS_LINE_SCRATCH_ROOT: getScratchRoot(), CLAUDE_HOOKS_STATUS_LINE_KEEP_DAYS: "14" };
    return spawnSync("bun", [`${import.meta.dirname}/turnCounter.ts`], {
        input: JSON.stringify({ session_id: sessionId, transcript_path: transcriptPath, settings, ...input }),
        encoding: "utf8",
    });
}

function readStateAndRemoveStateDir(stateDir: string, sessionId: string) {
    const state = JSON.parse(readFileSync(`${stateDir}/${sessionId}.json`, "utf8"));
    rmSync(stateDir, { recursive: true, force: true });
    return state;
}

function test_assertResumeAppendsSecondSitting(): void {
    const sittings = computeSittingsAfterEvents();
    assert.equal(sittings.length, 2);
}

function test_assertFailedTurnsCount(): void {
    const sittings = computeSittingsAfterEvents();
    assert.equal(sittings[0].turns, 3);
}

function test_assertSessionEndStampsClosedSitting(): void {
    const sittings = computeSittingsAfterEvents();
    assert.equal(sittings[0].end, 1004);
}

function test_assertLiveSittingHasNoEnd(): void {
    const sittings = computeSittingsAfterEvents();
    assert.equal(sittings[1].end, "");
}

function test_assertStatusLineSumsTurnsAcrossSittings(): void {
    const sittings = computeSittingsAfterEvents();
    let total = 0;
    for (const sitting of sittings)
        total += sitting.turns;
    assert.equal(total, 4);
}

function test_assertStopWithNoSittingIsIgnored(): void {
    assert.deepEqual(applyEvent([], "Stop", 1), []);
}

function test_assertOtherEventsChangeNothing(): void {
    const sittings = computeSittingsAfterEvents();
    assert.deepEqual(applyEvent(sittings, "PreToolUse", 1), sittings);
}

function test_assertResyncStampsTokensOntoCurrentSitting(): void {
    let withTokens = applyEvent([], "SessionStart", 1);
    withTokens = applyEvent(withTokens, "Stop", 2, { in: 100, out: 20 });
    assert.deepEqual(withTokens[0], { start: 1, turns: 1, end: "", tokensIn: 100, tokensOut: 20 });
    withTokens = applyEvent(withTokens, "Stop", 3, { in: 150, out: 35 });
    assert.equal(withTokens[0].tokensIn, 150, "resync overwrites, doesn't add");
    withTokens = applyEvent(withTokens, "Stop", 4);
    assert.equal(withTokens[0].tokensIn, 150, "no tokens passed leaves the prior totals in place");
}

function test_assertStopAfterStopHookBlockIsNotCounted(): void {
    const stateDir = mkdtempSync(`${tmpdir()}/turn-counter-state-`);
    const sessionId = createSessionId();
    executeHookEvent(sessionId, stateDir, undefined, { hook_event_name: "SessionStart" });
    executeHookEvent(sessionId, stateDir, undefined, { hook_event_name: "Stop", stop_hook_active: false });
    executeHookEvent(sessionId, stateDir, undefined, { hook_event_name: "Stop", stop_hook_active: true });
    const state = readStateAndRemoveStateDir(stateDir, sessionId);
    assert.equal(state.sittings[0].turns, 1);
}

async function test_assertSessionEndKeepsLastStopTokensAndSetsEnd(): Promise<void> {
    const stateDir = mkdtempSync(`${tmpdir()}/turn-counter-state-`);
    const sessionId = createSessionId();
    const transcript = `${stateDir}/${sessionId}.jsonl`;
    await writeFile(transcript, createTranscriptLine("msg_1", 10, 2));
    executeHookEvent(sessionId, stateDir, transcript, { hook_event_name: "SessionStart" });
    executeHookEvent(sessionId, stateDir, transcript, { hook_event_name: "Stop" });
    await writeFile(transcript, [createTranscriptLine("msg_1", 10, 2), createTranscriptLine("msg_2", 50, 7)].join("\n"));
    executeHookEvent(sessionId, stateDir, transcript, { hook_event_name: "SessionEnd" });
    const state = readStateAndRemoveStateDir(stateDir, sessionId);
    assert.equal(state.sittings[0].tokensIn, 10);
    assert.equal(state.sittings[0].tokensOut, 2);
    assert.equal(typeof state.sittings[0].end, "number");
}

test("resume appends a second sitting", test_assertResumeAppendsSecondSitting);

test("failed turns count too", test_assertFailedTurnsCount);

test("SessionEnd stamps the sitting it closes", test_assertSessionEndStampsClosedSitting);

test("the live sitting has no end yet", test_assertLiveSittingHasNoEnd);

test("status line sums turns across sittings", test_assertStatusLineSumsTurnsAcrossSittings);

test("a Stop with no sitting is ignored", test_assertStopWithNoSittingIsIgnored);

test("other events change nothing", test_assertOtherEventsChangeNothing);

test("a resync stamps its tokens onto the current sitting, overwriting the prior total", test_assertResyncStampsTokensOntoCurrentSitting);

test("a Stop that follows a Stop-hook block is not counted", test_assertStopAfterStopHookBlockIsNotCounted);

test("SessionEnd keeps the tokens from the last Stop and sets end", test_assertSessionEndKeepsLastStopTokensAndSetsEnd);
