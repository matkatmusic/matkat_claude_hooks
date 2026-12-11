import { test } from "node:test";
import { strict as assert } from "node:assert";
import { tmpdir } from "node:os";
import { writeFile } from "node:fs/promises";
import { mkdtempSync } from "node:fs";
import { createSessionId, createTranscriptLine, executeHookEvent, readStateAndRemoveStateDir } from "./turnCounterHookRunTestHelpers";

test("a Stop that follows a Stop-hook block is not counted", () => {
    const stateDir = mkdtempSync(`${tmpdir()}/turn-counter-state-`);
    const sessionId = createSessionId();
    executeHookEvent(sessionId, stateDir, undefined, { hook_event_name: "SessionStart" });
    executeHookEvent(sessionId, stateDir, undefined, { hook_event_name: "Stop", stop_hook_active: false });
    executeHookEvent(sessionId, stateDir, undefined, { hook_event_name: "Stop", stop_hook_active: true });
    const state = readStateAndRemoveStateDir(stateDir, sessionId);
    assert.equal(state.sittings[0].turns, 1);
});

test("SessionEnd keeps the tokens from the last Stop and sets end", async () => {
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
});
