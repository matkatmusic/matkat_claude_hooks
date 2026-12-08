// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { executeHooks } from "./executeHooks.ts";
import type { HookEntry } from "../shared/settings.ts";

function writeJsonOutputScript(scriptPath: string, output: object): void {
    writeFileSync(scriptPath, `console.log(JSON.stringify(${JSON.stringify(output)}));`);
}

function createHooks(event: string, dir: string, names: string[]): HookEntry[] {
    const hooks: HookEntry[] = [];
    for (const name of names)
        hooks.push({ event, command: ["node", `${dir}/${name}.mjs`] });
    return hooks;
}

function createSettings(event: string, dir: string, names: string[]): Parameters<typeof executeHooks>[2] {
    const enablements: Record<string, Record<string, boolean>> = {};
    for (const name of names)
        enablements[name] = { [event]: true };
    return { defaults: { debugLoggingEnabled: false, enablements, values: {}, hooks: [] }, user: { enablements: {}, values: {}, hooks: [] }, dispatcherDir: dir };
}

function createPreToolUseInput(dir: string): Parameters<typeof executeHooks>[0] {
    return { hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: "ls" }, cwd: dir };
}

function writeObserveScript(scriptPath: string, seenPath: string): void {
    writeFileSync(
        scriptPath,
        `import { readFileSync, writeFileSync } from "node:fs";
     const input = JSON.parse(readFileSync(0, "utf8"));
     writeFileSync("${seenPath}", JSON.stringify(input.tool_input));`,
    );
}

function assertPreToolUseUpdatedInputChainsToNextChildAndReachesFinalOutput(): void {
    const dir = mkdtempSync(`${tmpdir()}/dispatch-`);
    const seenPath = `${dir}/seen.json`;
    writeJsonOutputScript(`${dir}/rewrite.mjs`, { hookSpecificOutput: { hookEventName: "PreToolUse", updatedInput: { command: "ls -la" } } });
    writeObserveScript(`${dir}/observe.mjs`, seenPath);
    const hooks = createHooks("PreToolUse", dir, ["rewrite", "observe"]);
    const settings = createSettings("PreToolUse", dir, ["rewrite", "observe"]);
    const result = executeHooks(createPreToolUseInput(dir), hooks, settings);
    assert.deepEqual(JSON.parse(readFileSync(seenPath, "utf8")), { command: "ls -la" });
    assert.deepEqual(JSON.parse(result), {
        hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "allow", updatedInput: { command: "ls -la" } },
    });
}
test("PreToolUse updatedInput chains to the next child and reaches the final output", assertPreToolUseUpdatedInputChainsToNextChildAndReachesFinalOutput);
