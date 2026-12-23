import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { getDispatcherDirectory, getValues, readSettings } from "../../shared/settings.ts";
import { buildTeamRuleContext,getTeamRole, TeamRole } from "./teamRuleOnStart.ts";
import { getMainRuleText, getHelperRuleText, getSavedChatValuesFile } from "./teamRuleOnStartTestHelpers.ts";
import { RUN_VALUE_NAMES } from "./singleChat.ts";

// A test run inside a debt run chat holds the run values.
for (const runValueName of RUN_VALUE_NAMES)
    delete process.env[runValueName];

test("test_chat_start_saves_the_swap_values_by_session_id", (): void => {
    // Step 1: start the hook as a claude-tmux chat does, with its values and its session id.
    const sessionId = `saved-values-test-${process.pid}`;
    const chatValues = { CLAUDE_TMUX_NAME: "bed", CLAUDE_TMUX_CHAT_NUMBER: "4", CLAUDE_TMUX_MODEL: "haiku", CLAUDE_TMUX_WORK_DIRECTORY: "/work/bed", CLAUDE_TMUX_SWAP_PERCENT: "55" };
    const scriptResult = spawnSync("bun", [`${import.meta.dirname}/teamRuleOnStart.ts`], { encoding: "utf8", env: { ...process.env, ...chatValues, TMUX_PANE: "%99" }, input: JSON.stringify({ session_id: sessionId }) });
    assert.equal(scriptResult.status, 0, scriptResult.stderr);
    // Step 2: the file of this session id holds the swap values and no pane.
    const savedText = readFileSync(getSavedChatValuesFile(sessionId), "utf8");
    rmSync(getSavedChatValuesFile(sessionId));
    assert.deepEqual(JSON.parse(savedText), chatValues);
});

test("test_getTeamRole_returns_nothing_when_the_name_is_missing", (): void => {
    // Step: ask for the role of a chat with no CLAUDE_TMUX_NAME. Check that the answer is undefined.
    assert.equal(getTeamRole(undefined), undefined);
});

test("test_getTeamRole_returns_main_with_the_whole_name", (): void => {
    // Step: ask for the role of "bed". Check the role is main and the base name is "bed".
    assert.deepEqual(getTeamRole("bed"), { role: TeamRole.Main, baseName: "bed" });
});

test("test_getTeamRole_returns_helper_without_the_helper_suffix", (): void => {
    // Step: ask for the role of "bed helper". Check the role is helper and the base name is "bed".
    assert.deepEqual(getTeamRole("bed helper"), { role: TeamRole.Helper, baseName: "bed" });
});

test("test_buildTeamRuleContext_fills_the_main_rule", (): void => {
    // Step: build the context for "bed". Check that it is the main rule with the base name "bed".
    assert.equal(buildTeamRuleContext("bed", getMainRuleText(), getHelperRuleText()), "supervisor of bed");
});

test("test_buildTeamRuleContext_fills_the_helper_rule", (): void => {
    // Step: build the context for "bed helper". Check that it is the helper rule with the base name "bed".
    assert.equal(buildTeamRuleContext("bed helper", getMainRuleText(), getHelperRuleText()), "helper of bed");
});

test("test_buildTeamRuleContext_returns_nothing_when_the_name_is_missing", (): void => {
    // Step: build the context with no name. Check that the answer is undefined.
    assert.equal(buildTeamRuleContext(undefined, getMainRuleText(), getHelperRuleText()), undefined);
});

test("test_teamRuleOnStart_script_prints_nothing_without_CLAUDE_TMUX_NAME", (): void => {
    // Step: run the script with no CLAUDE_TMUX_NAME. Check that it exits 0 and prints nothing.
    const environment = { ...process.env };
    delete environment.CLAUDE_TMUX_NAME;
    const scriptResult = spawnSync("bun", [`${import.meta.dirname}/teamRuleOnStart.ts`], { encoding: "utf8", env: environment, input: "{}" });
    assert.equal(scriptResult.status, 0);
    assert.equal(scriptResult.stdout, "");
});

function readHookContext(extraEnvironment: Record<string, string>): string {
    const sessionId = `run-rule-test-${process.pid}`;
    const environment: NodeJS.ProcessEnv = { ...process.env, CLAUDE_TMUX_NAME: "bed helper" };
    delete environment.CLAUDE_TMUX_REPORTS;
    const scriptResult = spawnSync("bun", [`${import.meta.dirname}/teamRuleOnStart.ts`], { encoding: "utf8", env: { ...environment, ...extraEnvironment }, input: JSON.stringify({ session_id: sessionId }) });
    rmSync(getSavedChatValuesFile(sessionId), { force: true });
    assert.equal(scriptResult.status, 0, scriptResult.stderr);
    return JSON.parse(scriptResult.stdout).hookSpecificOutput.additionalContext;
}

function readFilledRule(ruleKey: string): string {
    return getValues(readSettings(getDispatcherDirectory()), "claude-tmux")[ruleKey].replaceAll("{baseName}", "bed");
}

test("test_teamRuleOnStart_gives_a_run_helper_the_run_helper_rule_when_reports_are_off", (): void => {
    assert.equal(readHookContext({ CLAUDE_TMUX_REPORTS: "off" }), readFilledRule("CLAUDE_HOOKS_CLAUDE_TMUX_RUN_HELPER_RULE"));
});

test("test_teamRuleOnStart_gives_a_helper_the_helper_rule_without_CLAUDE_TMUX_REPORTS", (): void => {
    assert.equal(readHookContext({}), readFilledRule("CLAUDE_HOOKS_CLAUDE_TMUX_HELPER_TEAM_RULE"));
});

function runHookForMainChat(extraEnvironment: Record<string, string>): { output: string; isValuesFileSaved: boolean } {
    const sessionId = `run-overseer-test-${process.pid}`;
    const environment: NodeJS.ProcessEnv = { ...process.env, CLAUDE_TMUX_NAME: "bed" };
    delete environment.CLAUDE_TMUX_REPORTS;
    const scriptResult = spawnSync("bun", [`${import.meta.dirname}/teamRuleOnStart.ts`], { encoding: "utf8", env: { ...environment, ...extraEnvironment }, input: JSON.stringify({ session_id: sessionId }) });
    const isValuesFileSaved = existsSync(getSavedChatValuesFile(sessionId));
    rmSync(getSavedChatValuesFile(sessionId), { force: true });
    assert.equal(scriptResult.status, 0, scriptResult.stderr);
    return { output: scriptResult.stdout, isValuesFileSaved };
}

test("test_teamRuleOnStart_gives_a_run_overseer_no_team_rule_and_saves_its_values", (): void => {
    assert.deepEqual(runHookForMainChat({ CLAUDE_TMUX_REPORTS: "off" }), { output: "", isValuesFileSaved: true });
});

test("test_teamRuleOnStart_gives_a_main_chat_of_another_team_the_main_rule", (): void => {
    const output = JSON.parse(runHookForMainChat({}).output);
    assert.equal(output.hookSpecificOutput.additionalContext, readFilledRule("CLAUDE_HOOKS_CLAUDE_TMUX_MAIN_TEAM_RULE"));
});

test("test_teamRuleOnStart_script_prints_the_helper_rule_as_additional_context", (): void => {
    // Step: run the script with CLAUDE_TMUX_NAME "bed helper". Check that the output holds the helper rule for "bed".
    const sessionId = `team-rule-test-${process.pid}`;
    const scriptResult = spawnSync("bun", [`${import.meta.dirname}/teamRuleOnStart.ts`], { encoding: "utf8", env: { ...process.env, CLAUDE_TMUX_NAME: "bed helper" }, input: JSON.stringify({ session_id: sessionId }) });
    rmSync(getSavedChatValuesFile(sessionId), { force: true });
    assert.equal(scriptResult.status, 0);
    const output = JSON.parse(scriptResult.stdout);
    assert.equal(output.hookSpecificOutput.hookEventName, "SessionStart");
    assert.match(output.hookSpecificOutput.additionalContext, /You are a helper of the team bed\./);
});
