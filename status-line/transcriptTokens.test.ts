#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { tmpdir } from "node:os";
import { mkdir, unlink, writeFile } from "node:fs/promises";

function getScratchRoot(): string {
    return "/private/tmp";
}

async function loadTranscriptTokens() {
    return await import("./transcriptTokens.ts");
}

function buildGoodLine(id: string, inputTokens: number, outputTokens: number): string {
    return JSON.stringify({ message: { id, usage: { input_tokens: inputTokens, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, output_tokens: outputTokens } } });
}

function buildMixedTranscriptText(): string {
    const lines = [
        buildGoodLine("msg_1", 10, 2),
        JSON.stringify({ message: {} }),
        "not json",
        buildGoodLine("msg_2", 5, 3),
        buildGoodLine("msg_1", 10, 2), // Claude Code re-logs the same message while streaming
        "",
    ];
    return lines.join("\n");
}

function buildSidecarTranscriptText(): string {
    const lines = [
        buildGoodLine("msg_b", 100, 40),
        buildGoodLine("msg_a", 10, 2), // already counted in the parent
    ];
    return lines.join("\n");
}

async function assertGoodLinesAreSummedOnceEach(): Promise<void> {
    const { countTranscriptTokens } = await loadTranscriptTokens();
    const scratch = `${tmpdir()}/turn-counter-test-${Date.now()}.jsonl`;
    await writeFile(scratch, buildMixedTranscriptText());
    assert.deepEqual(await countTranscriptTokens(scratch, getScratchRoot()), { in: 15, out: 5 });
    await unlink(scratch);
}

// Subagent and workflow tokens live in sibling files, and must be counted without double-counting
async function assertSubagentFilesAreAddedAndSharedIdsAreDeduped(): Promise<void> {
    const { countTranscriptTokens } = await loadTranscriptTokens();
    const sessionId = `sess-${Date.now()}`;
    const parent = `${tmpdir()}/${sessionId}.jsonl`;
    const sidecar = `${tmpdir()}/${sessionId}/subagents/agent-x.jsonl`;
    await mkdir(`${tmpdir()}/${sessionId}/subagents`, { recursive: true });
    await writeFile(parent, buildGoodLine("msg_a", 10, 2));
    await writeFile(sidecar, buildSidecarTranscriptText());
    assert.deepEqual(await countTranscriptTokens(parent, getScratchRoot()), { in: 110, out: 42 });
    await unlink(sidecar);
    await unlink(parent);
}

async function assertNoTranscriptPathGivesUndefined(): Promise<void> {
    const { countTranscriptTokens } = await loadTranscriptTokens();
    assert.equal(await countTranscriptTokens(undefined, getScratchRoot()), undefined);
}

async function assertMissingTranscriptFileGivesUndefined(): Promise<void> {
    const { countTranscriptTokens } = await loadTranscriptTokens();
    assert.equal(await countTranscriptTokens("/no/such/file.jsonl", getScratchRoot()), undefined);
}

function main(): void {
    test("sums good lines once each, skips the rest", assertGoodLinesAreSummedOnceEach);
    test("adds subagent files and dedupes ids shared with the parent", assertSubagentFilesAreAddedAndSharedIdsAreDeduped);
    test("no transcript path", assertNoTranscriptPathGivesUndefined);
    test("missing transcript file", assertMissingTranscriptFileGivesUndefined);
}

if (import.meta.main) {
    main();
}
