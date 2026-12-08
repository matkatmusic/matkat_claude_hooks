import { test } from "node:test";
import { strict as assert } from "node:assert";
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { skillLine, typedLine } from "./ponytailUltraNudgeTestLines.ts";

function getStateDir() {
    const stateDir = `${tmpdir()}/ponytail-nudge-state-${process.pid}`;
    mkdirSync(stateDir, { recursive: true });
    return stateDir;
}

function removeStateDir() {
    rmSync(getStateDir(), { recursive: true, force: true });
}

function createSessionId(label: string) {
    const randomNumber = Math.random();
    const randomBase36Text = randomNumber.toString(36);
    const randomSuffix = randomBase36Text.slice(2);
    return `${label}-${Date.now()}-${randomSuffix}`;
}

function executeHook(home: string, input: object) {
    return execFileSync("bun", [`${import.meta.dirname}/ponytailUltraNudge.ts`], {
        input: JSON.stringify({ settings: { CLAUDE_HOOKS_SESSION_STATE_DIR: getStateDir() }, ...input }),
    });
}

function readStateFile(session: string) {
    return JSON.parse(readFileSync(`${getStateDir()}/${session}.json`, "utf8"));
}

function assertStateMarkingUltraInvokedExitsWithNoOutput() {
    const home = mkdtempSync(`${tmpdir()}/ponytail-nudge-`);
    const sessionId = createSessionId("no-such-transcript");
    const transcriptPath = `${home}/${sessionId}.jsonl`;
    writeFileSync(`${getStateDir()}/${sessionId}.json`, JSON.stringify({ ponytailUltraInvoked: true }));

    const output = executeHook(home, { transcript_path: transcriptPath });
    rmSync(`${getStateDir()}/${sessionId}.json`);
    assert.equal(output.toString(), "");
}

function assertTypedUltraCommandInTranscriptWritesStateKey() {
    const home = mkdtempSync(`${tmpdir()}/ponytail-nudge-`);
    const sessionId = createSessionId("session-a");
    const transcriptPath = `${home}/${sessionId}.jsonl`;
    writeFileSync(transcriptPath, `${typedLine("/ponytail:ponytail", "ultra")}\n`);

    executeHook(home, { transcript_path: transcriptPath });
    const state = readStateFile(sessionId);
    rmSync(`${getStateDir()}/${sessionId}.json`);
    assert.equal(state.ponytailUltraInvoked, true);
}

function assertTypedUltraPromptSetsFlagWithNoNudge() {
    const home = mkdtempSync(`${tmpdir()}/ponytail-nudge-`);
    const sessionId = createSessionId("session-b");
    const transcriptPath = `${home}/${sessionId}.jsonl`;
    writeFileSync(transcriptPath, "");

    const output = executeHook(home, { hook_event_name: "UserPromptSubmit", transcript_path: transcriptPath, prompt: "/ponytail ultra" });
    const state = readStateFile(sessionId);
    rmSync(`${getStateDir()}/${sessionId}.json`);
    assert.equal(output.toString(), "");
    assert.equal(state.ponytailUltraInvoked, true);
}

function assertPostToolUseOfUltraSkillCallSetsFlagWithNoOutput() {
    const home = mkdtempSync(`${tmpdir()}/ponytail-nudge-`);
    const sessionId = createSessionId("session-c");
    const transcriptPath = `${home}/${sessionId}.jsonl`;

    const output = executeHook(home, {
        hook_event_name: "PostToolUse",
        transcript_path: transcriptPath,
        tool_name: "Skill",
        tool_input: { skill: "ponytail:ponytail", args: "ultra" },
    });
    const state = readStateFile(sessionId);
    rmSync(`${getStateDir()}/${sessionId}.json`);
    assert.equal(output.toString(), "");
    assert.equal(state.ponytailUltraInvoked, true);
}

function assertPostToolUseOfNotUltraSkillCallDoesNotSetFlag() {
    const home = mkdtempSync(`${tmpdir()}/ponytail-nudge-`);
    const sessionId = createSessionId("session-d");
    const transcriptPath = `${home}/${sessionId}.jsonl`;

    const output = executeHook(home, {
        hook_event_name: "PostToolUse",
        transcript_path: transcriptPath,
        tool_name: "Skill",
        tool_input: { skill: "ponytail:ponytail", args: "not ultra" },
    });
    const stateFileExists = existsSync(`${getStateDir()}/${sessionId}.json`);
    rmSync(`${getStateDir()}/${sessionId}.json`, { force: true });
    assert.equal(output.toString(), "");
    assert.equal(stateFileExists, false);
}

function assertNudgeOnEveryPromptWhenUltraIsNotInvokedYet() {
    const home = mkdtempSync(`${tmpdir()}/ponytail-nudge-`);
    const sessionId = createSessionId("session-e");
    const transcriptPath = `${home}/${sessionId}.jsonl`;
    writeFileSync(transcriptPath, "");

    const first = executeHook(home, { hook_event_name: "UserPromptSubmit", transcript_path: transcriptPath, prompt: "hello" });
    const second = executeHook(home, { hook_event_name: "UserPromptSubmit", transcript_path: transcriptPath, prompt: "again" });
    rmSync(`${getStateDir()}/${sessionId}.json`);
    assert.notEqual(first.toString(), "");
    assert.notEqual(second.toString(), "");
}

function assertFirstPromptStoresTranscriptOffsetOfOldLine(home: string, sessionId: string, transcriptPath: string) {
    const oldLine = `${typedLine("/ponytail:ponytail", "full")}\n`;
    writeFileSync(transcriptPath, oldLine);

    executeHook(home, { hook_event_name: "UserPromptSubmit", transcript_path: transcriptPath, prompt: "one" });
    assert.equal(readStateFile(sessionId).ponytailTranscriptOffset, Buffer.byteLength(oldLine));
}

function assertSecondPromptSkipsTheOldPartOfTheTranscript(home: string, sessionId: string, transcriptPath: string) {
    const ultraLine = `${typedLine("/ponytail:ponytail", "ultra")}\n`;
    writeFileSync(transcriptPath, ultraLine);
    writeFileSync(`${getStateDir()}/${sessionId}.json`, JSON.stringify({ ponytailTranscriptOffset: Buffer.byteLength(ultraLine) }));
    const output = executeHook(home, { hook_event_name: "UserPromptSubmit", transcript_path: transcriptPath, prompt: "two" });
    assert.notEqual(output.toString(), "");
    assert.equal(readStateFile(sessionId).ponytailUltraInvoked, undefined);
}

function assertSecondPromptReadsOnlyTheNewPartOfTheTranscript() {
    const home = mkdtempSync(`${tmpdir()}/ponytail-nudge-`);
    const sessionId = createSessionId("session-f");
    const transcriptPath = `${home}/${sessionId}.jsonl`;
    assertFirstPromptStoresTranscriptOffsetOfOldLine(home, sessionId, transcriptPath);
    assertSecondPromptSkipsTheOldPartOfTheTranscript(home, sessionId, transcriptPath);

    appendFileSync(transcriptPath, `${skillLine("ponytail:ponytail", "ultra")}\n`);
    const lastOutput = executeHook(home, { hook_event_name: "UserPromptSubmit", transcript_path: transcriptPath, prompt: "three" });
    const state = readStateFile(sessionId);
    rmSync(`${getStateDir()}/${sessionId}.json`);
    assert.equal(lastOutput.toString(), "");
    assert.equal(state.ponytailUltraInvoked, true);
}

function assertHalfWrittenLastLineIsReadOnTheNextPrompt() {
    const home = mkdtempSync(`${tmpdir()}/ponytail-nudge-`);
    const sessionId = createSessionId("session-g");
    const transcriptPath = `${home}/${sessionId}.jsonl`;
    const fullLine = skillLine("ponytail:ponytail", "ultra");
    writeFileSync(transcriptPath, fullLine.slice(0, 40));

    const first = executeHook(home, { hook_event_name: "UserPromptSubmit", transcript_path: transcriptPath, prompt: "one" });
    assert.notEqual(first.toString(), "");

    writeFileSync(transcriptPath, `${fullLine}\n`);
    const second = executeHook(home, { hook_event_name: "UserPromptSubmit", transcript_path: transcriptPath, prompt: "two" });
    const state = readStateFile(sessionId);
    rmSync(`${getStateDir()}/${sessionId}.json`);
    assert.equal(second.toString(), "");
    assert.equal(state.ponytailUltraInvoked, true);
}

test("state already marks ponytail ultra invoked: exits with no output, transcript is never read", assertStateMarkingUltraInvokedExitsWithNoOutput);
test("transcript shows the typed ultra command: writes the state key", assertTypedUltraCommandInTranscriptWritesStateKey);
test("typed ultra prompt sets the flag on that same prompt, with no nudge", assertTypedUltraPromptSetsFlagWithNoNudge);
test("PostToolUse of an ultra Skill call sets the flag, with no output", assertPostToolUseOfUltraSkillCallSetsFlagWithNoOutput);
test("PostToolUse of a Skill call with not-ultra args does not set the flag", assertPostToolUseOfNotUltraSkillCallDoesNotSetFlag);
test("no ultra yet: nudges on every prompt", assertNudgeOnEveryPromptWhenUltraIsNotInvokedYet);
test("second prompt reads only the new part of the transcript", assertSecondPromptReadsOnlyTheNewPartOfTheTranscript);
test("a half-written last line is read on the next prompt, not lost", assertHalfWrittenLastLineIsReadOnTheNextPrompt);
test("the shared state folder is removed after the last test", removeStateDir);
