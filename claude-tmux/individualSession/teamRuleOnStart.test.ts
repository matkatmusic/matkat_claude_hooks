import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { readFileSync, rmSync } from "node:fs";
import { getDispatcherDirectory } from "../../shared/settings.ts";
import { buildTeamRuleContext, getTeamRole, TeamRole } from "./teamRuleOnStart.ts";

function getMainRuleText(): string {
    return "supervisor of {baseName}";
}

function getHelperRuleText(): string {
    return "helper of {baseName}";
}

function test_getTeamRole_returns_nothing_when_the_name_is_missing(): void {
    // Step: ask for the role of a chat with no CLAUDE_TMUX_NAME. Check that the answer is undefined.
    assert.equal(getTeamRole(undefined), undefined);
}

function test_getTeamRole_returns_main_with_the_whole_name(): void {
    // Step: ask for the role of "bed". Check the role is main and the base name is "bed".
    assert.deepEqual(getTeamRole("bed"), { role: TeamRole.Main, baseName: "bed" });
}

function test_getTeamRole_returns_helper_without_the_helper_suffix(): void {
    // Step: ask for the role of "bed helper". Check the role is helper and the base name is "bed".
    assert.deepEqual(getTeamRole("bed helper"), { role: TeamRole.Helper, baseName: "bed" });
}

function test_buildTeamRuleContext_fills_the_main_rule(): void {
    // Step: build the context for "bed". Check that it is the main rule with the base name "bed".
    assert.equal(buildTeamRuleContext("bed", getMainRuleText(), getHelperRuleText()), "supervisor of bed");
}

function test_buildTeamRuleContext_fills_the_helper_rule(): void {
    // Step: build the context for "bed helper". Check that it is the helper rule with the base name "bed".
    assert.equal(buildTeamRuleContext("bed helper", getMainRuleText(), getHelperRuleText()), "helper of bed");
}

function test_buildTeamRuleContext_returns_nothing_when_the_name_is_missing(): void {
    // Step: build the context with no name. Check that the answer is undefined.
    assert.equal(buildTeamRuleContext(undefined, getMainRuleText(), getHelperRuleText()), undefined);
}

function test_assertScriptPrintsNothingWithoutClaudeTmuxName(): void {
    // Step: run the script with no CLAUDE_TMUX_NAME. Check that it exits 0 and prints nothing.
    const environment = { ...process.env };
    delete environment.CLAUDE_TMUX_NAME;
    const scriptResult = spawnSync("bun", [`${import.meta.dirname}/teamRuleOnStart.ts`], { encoding: "utf8", env: environment, input: "{}" });
    assert.equal(scriptResult.status, 0);
    assert.equal(scriptResult.stdout, "");
}

function test_assertScriptPrintsTheHelperRuleAsAdditionalContext(): void {
    // Step: run the script with CLAUDE_TMUX_NAME "bed helper". Check that the output holds the helper rule for "bed".
    const sessionId = `team-rule-test-${process.pid}`;
    const scriptResult = spawnSync("bun", [`${import.meta.dirname}/teamRuleOnStart.ts`], { encoding: "utf8", env: { ...process.env, CLAUDE_TMUX_NAME: "bed helper" }, input: JSON.stringify({ session_id: sessionId }) });
    rmSync(getSavedChatValuesFile(sessionId), { force: true });
    assert.equal(scriptResult.status, 0);
    const output = JSON.parse(scriptResult.stdout);
    assert.equal(output.hookSpecificOutput.hookEventName, "SessionStart");
    assert.match(output.hookSpecificOutput.additionalContext, /You are a helper of the team bed\./);
}

function getSavedChatValuesFile(sessionId: string): string {
    return `${getDispatcherDirectory()}/claude-tmux-chats/${sessionId}.json`;
}

function test_assertChatStartSavesTheSwapValuesBySessionId(): void {
    // Step 1: start the hook as a claude-tmux chat does, with its values and its session id.
    const sessionId = `saved-values-test-${process.pid}`;
    const chatValues = { CLAUDE_TMUX_NAME: "bed", CLAUDE_TMUX_CHAT_NUMBER: "4", CLAUDE_TMUX_MODEL: "haiku", CLAUDE_TMUX_WORK_DIRECTORY: "/work/bed", CLAUDE_TMUX_SWAP_PERCENT: "55" };
    const scriptResult = spawnSync("bun", [`${import.meta.dirname}/teamRuleOnStart.ts`], { encoding: "utf8", env: { ...process.env, ...chatValues, TMUX_PANE: "%99" }, input: JSON.stringify({ session_id: sessionId }) });
    assert.equal(scriptResult.status, 0, scriptResult.stderr);
    // Step 2: the file of this session id holds the swap values and no pane.
    const savedText = readFileSync(getSavedChatValuesFile(sessionId), "utf8");
    rmSync(getSavedChatValuesFile(sessionId));
    assert.deepEqual(JSON.parse(savedText), chatValues);
}

test("test_chat_start_saves_the_swap_values_by_session_id", test_assertChatStartSavesTheSwapValuesBySessionId);
test("test_getTeamRole_returns_nothing_when_the_name_is_missing",test_getTeamRole_returns_nothing_when_the_name_is_missing);
test("test_getTeamRole_returns_main_with_the_whole_name", test_getTeamRole_returns_main_with_the_whole_name);
test("test_getTeamRole_returns_helper_without_the_helper_suffix", test_getTeamRole_returns_helper_without_the_helper_suffix);
test("test_buildTeamRuleContext_fills_the_main_rule", test_buildTeamRuleContext_fills_the_main_rule);
test("test_buildTeamRuleContext_fills_the_helper_rule", test_buildTeamRuleContext_fills_the_helper_rule);
test("test_buildTeamRuleContext_returns_nothing_when_the_name_is_missing", test_buildTeamRuleContext_returns_nothing_when_the_name_is_missing);
test("test_teamRuleOnStart_script_prints_nothing_without_CLAUDE_TMUX_NAME", test_assertScriptPrintsNothingWithoutClaudeTmuxName);
test("test_teamRuleOnStart_script_prints_the_helper_rule_as_additional_context", test_assertScriptPrintsTheHelperRuleAsAdditionalContext);
