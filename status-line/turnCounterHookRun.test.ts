import { test } from "node:test";
import { strict as assert } from "node:assert";
import { tmpdir } from "node:os";
import { writeFile } from "node:fs/promises";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";

function getScratchRoot(): string {
    return "/private/tmp";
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

test("a Stop that follows a Stop-hook block is not counted", test_assertStopAfterStopHookBlockIsNotCounted);

test("SessionEnd keeps the tokens from the last Stop and sets end", test_assertSessionEndKeepsLastStopTokensAndSetsEnd);
