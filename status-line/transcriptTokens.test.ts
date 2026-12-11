#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { tmpdir } from "node:os";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { buildGoodLine, buildSidecarTranscriptText, getScratchRoot, loadTranscriptTokens } from "./transcriptTokensTestHelpers.ts";

test("sums good lines once each, skips the rest", async () => {
    const { countTranscriptTokens } = await loadTranscriptTokens();
    const scratch = `${tmpdir()}/turn-counter-test-${Date.now()}.jsonl`;
    const lines = [
        buildGoodLine("msg_1", 10, 2),
        JSON.stringify({ message: {} }),
        "not json",
        buildGoodLine("msg_2", 5, 3),
        buildGoodLine("msg_1", 10, 2), // Claude Code re-logs the same message while streaming
        "",
    ];
    await writeFile(scratch, lines.join("\n"));
    assert.deepEqual(await countTranscriptTokens(scratch, getScratchRoot()), { in: 15, out: 5 });
    await unlink(scratch);
});

// Subagent and workflow tokens live in sibling files, and must be counted without double-counting
test("adds subagent files and dedupes ids shared with the parent", async () => {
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
});

test("no transcript path", async () => {
    const { countTranscriptTokens } = await loadTranscriptTokens();
    assert.equal(await countTranscriptTokens(undefined, getScratchRoot()), undefined);
});

test("missing transcript file", async () => {
    const { countTranscriptTokens } = await loadTranscriptTokens();
    assert.equal(await countTranscriptTokens("/no/such/file.jsonl", getScratchRoot()), undefined);
});
