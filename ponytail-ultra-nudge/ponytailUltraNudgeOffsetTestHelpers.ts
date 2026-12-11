// test-helpers
import { strict as assert } from "node:assert";
import { writeFileSync } from "node:fs";
import { buildTypedLine } from "./ponytailUltraNudgeTestLines.ts";
import { executeHook, getStateDir, readStateFile } from "./ponytailUltraNudgeTestRun.ts";

export function assertFirstPromptStoresTranscriptOffsetOfOldLine(home: string, sessionId: string, transcriptPath: string) {
    const oldLine = `${buildTypedLine("/ponytail:ponytail", "full")}\n`;
    writeFileSync(transcriptPath, oldLine);

    executeHook(home, { hook_event_name: "UserPromptSubmit", transcript_path: transcriptPath, prompt: "one" });
    assert.equal(readStateFile(sessionId).ponytailTranscriptOffset, Buffer.byteLength(oldLine));
}

export function assertSecondPromptSkipsTheOldPartOfTheTranscript(home: string, sessionId: string, transcriptPath: string) {
    const ultraLine = `${buildTypedLine("/ponytail:ponytail", "ultra")}\n`;
    writeFileSync(transcriptPath, ultraLine);
    writeFileSync(`${getStateDir()}/${sessionId}.json`, JSON.stringify({ ponytailTranscriptOffset: Buffer.byteLength(ultraLine) }));
    const output = executeHook(home, { hook_event_name: "UserPromptSubmit", transcript_path: transcriptPath, prompt: "two" });
    assert.notEqual(output.toString(), "");
    assert.equal(readStateFile(sessionId).ponytailUltraInvoked, undefined);
}
