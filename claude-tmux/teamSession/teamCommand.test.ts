import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { parseTeamArguments, buildChatName, buildDirectorPaneCommand, buildDetachedSizeFlags } from "./teamCommand.ts";
import { wrapShellWord } from "../shared/chatSwap.ts";

function assertDetachedSizeFlagsHoldColumnsAndRows() {
    // Scenario: the size flags come from two dispatch values.  Step: build flags for 240 and 70. Check the list.
    const flags = buildDetachedSizeFlags({ CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DETACHED_COLUMNS: "240", CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DETACHED_ROWS: "70" });
    assert.deepEqual(flags, ["-x", "240", "-y", "70"]);
}
test("test_buildDetachedSizeFlags_returns_columns_and_rows_flags", assertDetachedSizeFlagsHoldColumnsAndRows);

function assertParseTeamArgumentsReturnsGivenName() {
    // Scenario: --name gives the team name.  Step: parse --name "feature X". Check the name.
    assert.equal(parseTeamArguments(["--name", "feature X"], "fable").name, "feature X");
}
test("test_parseTeamArguments_returns_given_name", assertParseTeamArgumentsReturnsGivenName);

function parseEmptyArgumentList() {
    parseTeamArguments([], "fable");
}

function assertParseTeamArgumentsThrowsWithoutName() {
    // Scenario: a call with no --name fails.  Step: parse an empty list. Check that it throws.
    assert.throws(parseEmptyArgumentList);
}
test("test_parseTeamArguments_throws_without_name", assertParseTeamArgumentsThrowsWithoutName);

function assertParseTeamArgumentsUsesDefaultModel() {
    // Scenario: no --model means the default model.  Step: parse --name only. Check the model is the default.
    assert.equal(parseTeamArguments(["--name", "feature X"], "fable").model, "fable");
}
test("test_parseTeamArguments_uses_default_model", assertParseTeamArgumentsUsesDefaultModel);

function assertParseTeamArgumentsUsesGivenModel() {
    // Scenario: --model overrides the default.  Step: parse --name and --model opus. Check the model.
    assert.equal(parseTeamArguments(["--name", "feature X", "--model", "opus"], "fable").model, "opus");
}
test("test_parseTeamArguments_uses_given_model", assertParseTeamArgumentsUsesGivenModel);

function parseArgumentListWithParentFlag() {
    parseTeamArguments(["--name", "feature X", "--parent", "other"], "fable");
}

function assertParseTeamArgumentsRejectsParentFlag() {
    // Scenario: startJobTeam.ts replaces --parent.  Step: parse --parent. Check that it throws.
    assert.throws(parseArgumentListWithParentFlag);
}
test("test_parseTeamArguments_rejects_the_parent_flag", assertParseTeamArgumentsRejectsParentFlag);

function assertParseTeamArgumentsAcceptsTeamFlag() {
    // Scenario: `claude-tmux --team --name X` passes --team on.  Step: parse the three words. Check name and model.
    assert.deepEqual(parseTeamArguments(["--team", "--name", "feature X"], "fable"), { name: "feature X", model: "fable" });
}
test("test_parseTeamArguments_accepts_the_team_flag", assertParseTeamArgumentsAcceptsTeamFlag);

function assertBuildChatNameJoinsNameJobAndNumber() {
    // Scenario: the chat name is team name, job, number.  Step: build the name. Check the text.
    assert.equal(buildChatName("feature X", "orchestrator", 1), "feature X orchestrator 1");
}
test("test_buildChatName_joins_name_job_and_number", assertBuildChatNameJoinsNameJobAndNumber);

function assertWrapShellWordEscapesSingleQuote() {
    // Scenario: a single quote inside a word must survive the shell.  Step: wrap "it's". Check the quoting.
    assert.equal(wrapShellWord("it's"), "'it'\\''s'");
}
test("test_wrapShellWord_escapes_single_quote", assertWrapShellWordEscapesSingleQuote);

function assertDirectorPaneCommandKeepsNameAndStartingTextAsArguments() {
    // Scenario: the name and starting text stay one argument each.  Step 1: build the command with a three-line text.
    const startingText = "first line it's\nsecond \"line\"\n- third line";
    const command = buildDirectorPaneCommand("feature X orchestrator 1", "fable", startingText);
    // Step 2: run it with a fake claude and a fake zsh that evals its second argument.
    const script = `claude() { printf '%s\\n' "$#"; printf '%s\\n%s' "$5" "$6"; }; zsh() { eval "$2"; }; ${command}`;
    const result = spawnSync("sh", ["-c", script], { encoding: "utf8" });
    // Step 3: check claude gets six arguments: the fifth is "--", the sixth is the text.
    assert.equal(result.stdout, `6\n--\n${startingText}`);
}
test("test_buildDirectorPaneCommand_keeps_name_and_starting_text_as_arguments", assertDirectorPaneCommandKeepsNameAndStartingTextAsArguments);

function assertDirectorPaneCommandHasNoTextArgumentForEmptyStartingText() {
    // Scenario: a job chat has no starting text, so claude gets no "--".  Step 1: build the command with empty text.
    const command = buildDirectorPaneCommand("feature X planner 1", "sonnet", "");
    // Step 2: run it with a fake claude and a fake zsh that evals its second argument.
    const script = `claude() { printf '%s\\n' "$#"; printf '%s\\n' "$@"; }; zsh() { eval "$2"; }; ${command}`;
    const result = spawnSync("sh", ["-c", script], { encoding: "utf8" });
    // Step 3: check that claude gets exactly four arguments: --name, the name, --model, the model.
    assert.equal(result.stdout, "4\n--name\nfeature X planner 1\n--model\nsonnet\n");
}
test("test_buildDirectorPaneCommand_has_no_text_argument_for_empty_starting_text", assertDirectorPaneCommandHasNoTextArgumentForEmptyStartingText);
