#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { tmpdir } from "node:os";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { findSidechainPaths } from "./sidechainPaths.ts";

async function assertOnlySidechainFilesAreFound(): Promise<void> {
    const sessionDir = `${tmpdir()}/sidechain-test-${Date.now()}`;
    await mkdir(`${sessionDir}/subagents`, { recursive: true });
    await writeFile(`${sessionDir}/subagents/agent-x.jsonl`, "");
    await writeFile(`${sessionDir}/subagents/notes.txt`, "");
    const paths = await findSidechainPaths(`${sessionDir}.jsonl`, "/no/such/folder");
    assert.deepEqual(paths, [`${sessionDir}/subagents/agent-x.jsonl`]);
    await rm(sessionDir, { recursive: true });
}

function main(): void {
    test("finds only the sidechain files of a session", assertOnlySidechainFilesAreFound);
}

if (import.meta.main) {
    main();
}
