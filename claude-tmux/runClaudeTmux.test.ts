import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";

function executeScriptWithBun(scriptName: string, scriptArguments: string[], workDirectory: string) {
    return spawnSync("bun", [`${import.meta.dirname}/${scriptName}`, ...scriptArguments], { encoding: "utf8", cwd: workDirectory, env: { ...process.env, BUN_JSC_useTailCalls: "0" } });
}

function test_assertTeamFlagStartsTeamMode(): void {
    // Scenario: claude-tmux starts with the --team flag and no name.  Step 1: run runClaudeTmux.ts with only --team.
    const result = executeScriptWithBun("runClaudeTmux.ts", ["--team"], import.meta.dirname);
    // Step 2: check that it fails and the error comes from team mode.
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /claude-tmux --team needs --name/);
}

function test_assertNoTeamFlagStartsOneChatMode(): void {
    // Scenario: claude-tmux starts with no arguments.  Step 1: run runClaudeTmux.ts with no arguments.
    const result = executeScriptWithBun("runClaudeTmux.ts", [], import.meta.dirname);
    // Step 2: check that it fails and the error comes from one-chat mode.
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /claude-tmux needs --name/);
    // Step 3: check that the error does not come from team mode.
    assert.doesNotMatch(result.stderr, /--team needs/);
}

test("test_runClaudeTmux_with_the_team_flag_starts_team_mode", test_assertTeamFlagStartsTeamMode);
test("test_runClaudeTmux_without_the_team_flag_starts_one_chat_mode", test_assertNoTeamFlagStartsOneChatMode);
