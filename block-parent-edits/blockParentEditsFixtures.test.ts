#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { executeHook } from "./blockParentEditsHelpers.ts";

interface TranscriptEntry {
    type?: string;
    message?: { content?: unknown };
}

interface ToolUseBlock {
    type?: string;
    name?: string;
    input: { command: string };
}

interface ExpectedEntry {
    expected: string;
}

function getContentBlocksFromEntry(entry: TranscriptEntry): ToolUseBlock[] {
    const isAssistant = entry.type === "assistant";
    if (!isAssistant)
        return [];
    const content = entry.message?.content;
    const isContentArray = Array.isArray(content);
    if (!isContentArray)
        return [];
    return content;
}

function isBashToolUseBlock(block: ToolUseBlock): boolean {
    const isToolUse = block.type === "tool_use";
    const isBashName = block.name === "Bash";
    return isToolUse && isBashName;
}

function getBashCommandsFromEntry(entry: TranscriptEntry): string[] {
    const commands: string[] = [];
    const blocks = getContentBlocksFromEntry(entry);
    for (let b = 0; b < blocks.length; b++) {
        const block = blocks[b];
        const isBash = isBashToolUseBlock(block);
        if (isBash)
            commands.push(block.input.command);
    }
    return commands;
}

function findBashCommandsInTranscript(transcriptPath: string): string[] {
    const lines = readFileSync(transcriptPath, "utf8").split("\n");
    const foundCommands: string[] = [];
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!line)
            continue;
        foundCommands.push(...getBashCommandsFromEntry(JSON.parse(line)));
    }
    return foundCommands;
}

function getHookDecision(transcript_path: string, command: string): string {
    const output = executeHook({ session_id: "test-session", transcript_path, tool_name: "Bash", tool_input: { command } });
    const isDenied = /"permissionDecision":"deny"/.test(output);
    return isDenied ? "deny" : "allow";
}

function collectMismatchesForSession(fixturesDir: string, sessionId: string, expectedEntries: ExpectedEntry[]): string[] {
    const transcript_path = `${fixturesDir}/${sessionId}.jsonl`;
    const foundCommands = findBashCommandsInTranscript(transcript_path);
    assert.equal(foundCommands.length, expectedEntries.length, `${sessionId}: command count`);
    const mismatches: string[] = [];
    for (let i = 0; i < foundCommands.length; i++) {
        const command = foundCommands[i];
        const actual = getHookDecision(transcript_path, command);
        const expectedLabel = expectedEntries[i].expected;
        const isMatch = actual === expectedLabel;
        if (!isMatch)
            mismatches.push(`${sessionId}: ${command.replace(/\n/g, "\\n").slice(0, 80)} expected ${expectedLabel} got ${actual}`);
    }
    return mismatches;
}

function test_is_real_fable_transcripts_hook_decisions_match_hand_labeled_expected_json(): void {
    const fixturesDir = `${import.meta.dirname}/fixtures/block-parent-edits`;
    const expected = JSON.parse(readFileSync(`${fixturesDir}/expected.json`, "utf8"));
    const sessionIds = Object.keys(expected);
    const mismatches: string[] = [];
    for (let s = 0; s < sessionIds.length; s++) {
        const sessionId = sessionIds[s];
        mismatches.push(...collectMismatchesForSession(fixturesDir, sessionId, expected[sessionId]));
    }
    assert.deepEqual(mismatches, []);
}

function main(): void {
    test("real taskTools-86 fable transcripts: hook decisions match hand-labeled expected.json", test_is_real_fable_transcripts_hook_decisions_match_hand_labeled_expected_json);
}

if (import.meta.main) {
    main();
}
