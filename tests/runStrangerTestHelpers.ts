// test-helpers
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

export function createDispatchClone(): string {
    const clone = mkdtempSync(path.join(tmpdir(), "run-stranger-dispatch-"));
    mkdirSync(path.join(clone, "dispatcher"));
    const settings = { enablements: { "hook-a": { Stop: true, SubagentStop: false } }, values: {} };
    writeFileSync(path.join(clone, "dispatcher", "dispatch.json"), JSON.stringify(settings));
    writeFileSync(path.join(clone, "dispatcher", "user-dispatch.json"), JSON.stringify(settings));
    return clone;
}

export function createClone(): string {
    const clone = mkdtempSync(path.join(tmpdir(), "run-stranger-"));
    mkdirSync(path.join(clone, "dispatcher"));
    const userDispatch = { enablements: { "blockBashEdits": { PreToolUse: true } }, values: { shared: { KEY: "old" } } };
    writeFileSync(path.join(clone, "dispatcher", "user-dispatch.json"), JSON.stringify(userDispatch));
    return clone;
}
