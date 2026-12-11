// test-helpers
import { spawnSync } from "node:child_process";

export function executeScriptWithBun(scriptName: string, scriptArguments: string[], workDirectory: string) {
    return spawnSync("bun", [`${import.meta.dirname}/${scriptName}`, ...scriptArguments], { encoding: "utf8", cwd: workDirectory, env: { ...process.env, BUN_JSC_useTailCalls: "0" } });
}
