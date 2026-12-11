// test-helpers
import { type TestContext } from "node:test";
import { spawnSync } from "node:child_process";
import { rmSync } from "node:fs";

export function spawnScriptWithBun(scriptName: string, scriptArguments: string[], workDirectory: string) {
    return spawnSync("bun", [`${import.meta.dirname}/${scriptName}`, ...scriptArguments], { encoding: "utf8", cwd: workDirectory, env: { ...process.env, BUN_JSC_useTailCalls: "0" } });
}

export function registerCleanupAfterTest(t: TestContext, sessionTarget: string, markerPaths: string[]): void {
    function removeSessionAndMarkers(): void {
        spawnSync("tmux", ["kill-session", "-t", sessionTarget]);
        for (const markerPath of markerPaths)
            rmSync(markerPath, { force: true });
    }
    t.after(removeSessionAndMarkers);
}
