// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readdirSync, readFileSync, type Dirent } from "node:fs";
import { join } from "node:path";

function getRepoRoot(): string {
    return new URL("..", import.meta.url).pathname;
}

function getSkippedFolderNames(): string[] {
    return ["node_modules", ".git"];
}

function getSkippedRelativeFolders(): string[] {
    return ["tests/external/tmux_lib", "typesafe-template/mod/typesafe-checks"];
}

function getJavascriptRuntimes(): string[] {
    return ["bun", "node"];
}

function isSkippedFolder(entryName: string, relativePath: string): boolean {
    const isSkippedName = getSkippedFolderNames().includes(entryName);
    const isSkippedSubmodule = getSkippedRelativeFolders().includes(relativePath);
    return isSkippedName || isSkippedSubmodule;
}

function findHooksJsonFilesInEntry(folder: string, relativeFolder: string, entry: Dirent): string[] {
    const relativePath = relativeFolder === "" ? entry.name : `${relativeFolder}/${entry.name}`;
    const isDirectory = entry.isDirectory();
    if (!isDirectory) {
        const isHooksJson = entry.name === "hooks.json";
        return isHooksJson ? [relativePath] : [];
    }
    const isSkipped = isSkippedFolder(entry.name, relativePath);
    if (isSkipped)
        return [];
    return findHooksJsonFiles(join(folder, entry.name), relativePath);
}

function findHooksJsonFiles(folder: string, relativeFolder: string): string[] {
    const found: string[] = [];
    const entries = readdirSync(folder, { withFileTypes: true });
    for (const entry of entries)
        found.push(...findHooksJsonFilesInEntry(folder, relativeFolder, entry));
    return found;
}

function collectCommandStringsFromObject(value: object, commands: string[]): void {
    for (const [key, child] of Object.entries(value)) {
        if (key === "command") {
            if (typeof child === "string")
                commands.push(child);
        }
        collectCommandStrings(child, commands);
    }
}

function collectCommandStrings(value: unknown, commands: string[]): void {
    const isArray = Array.isArray(value);
    if (isArray) {
        for (const item of value)
            collectCommandStrings(item, commands);
        return;
    }
    if (value === null)
        return;
    if (typeof value !== "object")
        return;
    collectCommandStringsFromObject(value, commands);
}

function isMissingSpaceAfterRuntime(command: string): boolean {
    for (const runtime of getJavascriptRuntimes()) {
        const startsWithRuntime = command.startsWith(runtime);
        if (startsWithRuntime) {
            if (command[runtime.length] !== " ")
                return true;
        }
    }
    return false;
}

function findBadCommandsInHooksJson(relativePath: string): string[] {
    const commands: string[] = [];
    const hooksJson = JSON.parse(readFileSync(join(getRepoRoot(), relativePath), "utf8"));
    collectCommandStrings(hooksJson, commands);
    const badCommands: string[] = [];
    for (const command of commands) {
        const isMissingSpace = isMissingSpaceAfterRuntime(command);
        if (isMissingSpace)
            badCommands.push(`${relativePath}: ${command}`);
    }
    return badCommands;
}

function test_validateEveryHooksJsonCommandHasSpaceAfterProgramName(): void {
    // Step: find every hooks.json in the repo, skipping node_modules and the two submodules.
    const hooksJsonFiles = findHooksJsonFiles(getRepoRoot(), "");
    assert.ok(hooksJsonFiles.length > 0, "no hooks.json files found");
    // Step: for each command that starts with bun or node, the next character must be a space.
    const badCommands: string[] = [];
    for (const relativePath of hooksJsonFiles)
        badCommands.push(...findBadCommandsInHooksJson(relativePath));
    assert.deepEqual(badCommands, []);
}
test("test_every_hooks_json_command_has_a_space_after_the_program_name", test_validateEveryHooksJsonCommandHasSpaceAfterProgramName);

function test_validateEveryDispatchJsonHookRunsWithBun(): void {
    // Step: read every hook entry in dispatcher/dispatch.json.
    const dispatchJson = JSON.parse(readFileSync(join(getRepoRoot(), "dispatcher/dispatch.json"), "utf8"));
    // Step: each command array that starts with a JavaScript runtime must start with bun.
    const badCommands: string[] = [];
    for (const hook of dispatchJson.hooks) {
        const program = hook.command[0];
        const isJavascriptRuntime = getJavascriptRuntimes().includes(program);
        if (isJavascriptRuntime) {
            if (program !== "bun")
                badCommands.push(JSON.stringify(hook.command));
        }
    }
    assert.deepEqual(badCommands, []);
}
test("test_every_dispatch_json_hook_runs_with_bun", test_validateEveryDispatchJsonHookRunsWithBun);

function test_validatePluginHooksJsonPreToolUseEntryMatchesEveryToolName(): void {
    // Step: read the plugin hooks.json.
    const pluginHooksJson = JSON.parse(readFileSync(join(getRepoRoot(), "hooks/hooks.json"), "utf8"));
    // Step: a missing matcher means Claude Code runs the entry for every tool, ctx_execute and Read included.
    const pluginMatcher = pluginHooksJson.hooks.PreToolUse[0].matcher;
    assert.equal(pluginMatcher, undefined);
}
test("test_plugin_hooks_json_pre_tool_use_entry_matches_every_tool_name", test_validatePluginHooksJsonPreToolUseEntryMatchesEveryToolName);

function test_validateBlockNpmTestHooksJsonMatcherMatchesBashAndCtxExecuteOnly(): void {
    // Step: read the stand-alone block-npm-test hooks.json.
    const blockNpmTestHooksJson = JSON.parse(readFileSync(join(getRepoRoot(), "block-npm-test/hooks.json"), "utf8"));
    // Step: its matcher must match Bash and the ctx_execute tool name, and must not match Read.
    const blockNpmTestMatcher = new RegExp(`^(${blockNpmTestHooksJson.hooks.PreToolUse[0].matcher})$`);
    assert.equal(blockNpmTestMatcher.test("Bash"), true);
    assert.equal(blockNpmTestMatcher.test("mcp__plugin_context-mode_context-mode__ctx_execute"), true);
    assert.equal(blockNpmTestMatcher.test("Read"), false);
}
test("test_block_npm_test_hooks_json_matcher_matches_bash_and_ctx_execute_only", test_validateBlockNpmTestHooksJsonMatcherMatchesBashAndCtxExecuteOnly);
