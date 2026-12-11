// test-helpers
import { spawnSync, type SpawnSyncReturns } from "node:child_process";

export function executeDispatch(stdinText: string): SpawnSyncReturns<string> {
    const dispatchPath = `${import.meta.dirname}/dispatch.ts`;
    return spawnSync("bun", [dispatchPath], { input: stdinText, encoding: "utf8" });
}
