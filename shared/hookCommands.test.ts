// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { findBadCommandsInHooksJson, findHooksJsonFiles, getJavascriptRuntimes, getRepoRoot } from "./hookCommandsTestHelpers.ts";

test("test_every_hooks_json_command_has_a_space_after_the_program_name", () => {
    // Step: find every hooks.json in the repo, skipping node_modules and the two submodules.
    const hooksJsonFiles = findHooksJsonFiles(getRepoRoot(), "");
    assert.ok(hooksJsonFiles.length > 0, "no hooks.json files found");
    // Step: for each command that starts with bun or node, the next character must be a space.
    const badCommands: string[] = [];
    for (const relativePath of hooksJsonFiles)
        badCommands.push(...findBadCommandsInHooksJson(relativePath));
    assert.deepEqual(badCommands, []);
});

test("test_every_dispatch_json_hook_runs_with_bun", () => {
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
});

test("test_plugin_hooks_json_pre_tool_use_entry_matches_every_tool_name", () => {
    // Step: read the plugin hooks.json.
    const pluginHooksJson = JSON.parse(readFileSync(join(getRepoRoot(), "hooks/hooks.json"), "utf8"));
    // Step: a missing matcher means Claude Code runs the entry for every tool, ctx_execute and Read included.
    const pluginMatcher = pluginHooksJson.hooks.PreToolUse[0].matcher;
    assert.equal(pluginMatcher, undefined);
});

test("test_block_npm_test_hooks_json_matcher_matches_bash_and_ctx_execute_only", () => {
    // Step: read the stand-alone block-npm-test hooks.json.
    const blockNpmTestHooksJson = JSON.parse(readFileSync(join(getRepoRoot(), "block-npm-test/hooks.json"), "utf8"));
    // Step: its matcher must match Bash and the ctx_execute tool name, and must not match Read.
    const blockNpmTestMatcher = new RegExp(`^(${blockNpmTestHooksJson.hooks.PreToolUse[0].matcher})$`);
    assert.equal(blockNpmTestMatcher.test("Bash"), true);
    assert.equal(blockNpmTestMatcher.test("mcp__plugin_context-mode_context-mode__ctx_execute"), true);
    assert.equal(blockNpmTestMatcher.test("Read"), false);
});
