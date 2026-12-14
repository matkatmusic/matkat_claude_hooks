// test-helpers
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { resolve } from "node:path";

// export function executePythonCheck(filePath: string): SpawnSyncReturns<string> {
//     return spawnSync("bun", [resolve(import.meta.dirname, "checkPythonDebt.ts"), filePath], { encoding: "utf8" });
// }
export function executeDebtCheck(...programArguments: string[]): SpawnSyncReturns<string> {
    return spawnSync("bun", [resolve(import.meta.dirname, "checkDebt.ts"), ...programArguments], { encoding: "utf8" });
}
