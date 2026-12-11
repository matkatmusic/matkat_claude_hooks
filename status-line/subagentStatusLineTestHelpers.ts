// test-helpers
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export function getSubagentStatusPath(): string {
    return join(import.meta.dirname, "subagentStatusLine.ts");
}

export function getRedEscape(): string {
    return "\x1b[31m";
}

export function executeSubagentStatus(modelId: string, recordedEffort: string) {
    const dir = mkdtempSync(join(tmpdir(), "status-line-sub-"));
    const subagentsDir = join(dir, "t", "subagents");
    mkdirSync(subagentsDir, { recursive: true });
    writeFileSync(join(subagentsDir, "agent-a1.jsonl"), `{"effort":"${recordedEffort}"}`);
    writeFileSync(join(subagentsDir, "agent-a1.meta.json"), JSON.stringify({ agentType: "general" }));
    const task = { id: "a1", description: "work", startTime: Date.now(), model: modelId, tokenCount: 5 };
    const result = spawnSync("bun", [getSubagentStatusPath()], {
        input: JSON.stringify({ transcript_path: join(dir, "t.jsonl"), tasks: [task] }),
        env: process.env,
        encoding: "utf8",
    });
    assert.equal(result.status, 0);
    return JSON.parse(result.stdout.trim());
}
