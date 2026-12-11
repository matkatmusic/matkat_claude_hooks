// test-helpers
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

export function buildPromptLine(): string {
    return JSON.stringify({ type: "user", message: { content: "hi" }, timestamp: "2026-10-16T11:42:00.000Z" });
}

export function buildToolUseLine(name: string, input: object): string {
    return JSON.stringify({ type: "assistant", message: { content: [{ type: "tool_use", name, input }] } });
}

export function writeDispatcherDir(readerEnabled: boolean): string {
    const dir = mkdtempSync(`${tmpdir()}/idle-state-dispatcher-`);
    const dispatch = { enablements: { idleStateReader: { UserPromptSubmit: readerEnabled } }, values: {} };
    writeFileSync(`${dir}/dispatch.json`, JSON.stringify(dispatch));
    return dir;
}
