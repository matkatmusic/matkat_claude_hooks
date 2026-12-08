#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildHelperSupervisorPrompt, buildHelpersCreatedNotice, getHelperBaseName, getHelperModel, getHelperWorkDirectory, parseNewHelperArguments, stripHelperSuffix } from "./tmuxHelper.ts";

test("test_buildHelperSupervisorPrompt_fills_dashed_handle_and_base_name", () => {
    // The template holds {supervisorHandle} and {supervisorBaseName}.
    const template = "[claude-tmux] your supervisor is {supervisorHandle}. send your reports and questions to it. if it is gone, use the ListAgents tool to find the newest {supervisorBaseName} chat.";
    // The supervisor chat is "X 1" and its base name is "X".
    const prompt = buildHelperSupervisorPrompt(template, "X 1", "X");
    // The handle is @ plus the chat name with each space replaced by "-".
    assert.equal(prompt, "[claude-tmux] your supervisor is @X-1. send your reports and questions to it. if it is gone, use the ListAgents tool to find the newest X chat.");
});

test("test_buildHelpersCreatedNotice_fills_dashed_handles_joined_by_commas", () => {
    // The template holds {helperHandles}.
    const template = "helpers have been created.  use them for work instead of your own subagents:  {helperHandles}";
    // Two helper chat names are given.
    const notice = buildHelpersCreatedNotice(template, ["X helper 1", "X helper 2"]);
    // Each name becomes @ plus the name with spaces replaced by "-", and the handles are joined with ", ".
    assert.equal(notice, "helpers have been created.  use them for work instead of your own subagents:  @X-helper-1, @X-helper-2");
});

test("test_stripHelperSuffix_removes_trailing_helper_number", () => {
    // Chat name ends with ` helper 1`.
    // The base name is the chat name without that suffix.
    assert.equal(stripHelperSuffix("idea 4 helper 1"), "idea 4");
});

test("test_stripHelperSuffix_keeps_name_without_suffix", () => {
    // Chat name has no helper suffix.
    // The base name is the same chat name.
    assert.equal(stripHelperSuffix("idea 4"), "idea 4");
});

test("test_stripHelperSuffix_removes_only_the_last_suffix", () => {
    // Chat name has helper in the middle and a suffix at the end.
    // Only the suffix at the end is removed.
    assert.equal(stripHelperSuffix("helper 2 idea helper 12"), "helper 2 idea");
});



test("test_getHelperBaseName_uses_claude_tmux_name", () => {
    // The Claude tmux name is bed and the session title is bed 3.
    // The base name is the Claude tmux name.
    assert.equal(getHelperBaseName("bed", "bed 3"), "bed");
});


test("test_getHelperBaseName_removes_helper_word_of_a_helper_claude_tmux_name", () => {
    // A helper chat has the Claude tmux name "bed helper", with no number.
    // The base name is the Claude tmux name without the word helper.
    assert.equal(getHelperBaseName("bed helper", "bed helper 3"), "bed");
});

test("test_getHelperBaseName_uses_session_title_without_claude_tmux_name", () => {
    // No Claude tmux name exists.
    // The base name is the session title without its helper suffix.
    assert.equal(getHelperBaseName(undefined, "idea 4 helper 1"), "idea 4");
});

test("test_getHelperBaseName_throws_without_any_name", () => {
    // Neither a Claude tmux name nor a session title exists.
    // The function throws.
    assert.throws(() => getHelperBaseName(undefined, undefined));
});

test("test_getHelperWorkDirectory_uses_the_claude_tmux_work_directory", () => {
    // The Claude tmux work directory is /project and the current directory is /project/inner.
    // The work directory is the Claude tmux work directory.
    assert.equal(getHelperWorkDirectory("/project", "/project/inner"), "/project");
});

test("test_getHelperWorkDirectory_uses_the_current_directory_without_a_claude_tmux_work_directory", () => {
    // No Claude tmux work directory exists and the current directory is /project/inner.
    // The work directory is the current directory.
    assert.equal(getHelperWorkDirectory(undefined, "/project/inner"), "/project/inner");
});

test("test_getHelperModel_uses_default_when_no_model_is_typed", () => {
    // No model was typed.
    // The model is the default helper model.
    assert.equal(getHelperModel("", "sonnet"), "sonnet");
});

test("test_getHelperModel_uses_typed_model", () => {
    // A model word was typed.
    // The model is the typed model.
    assert.equal(getHelperModel("haiku", "sonnet"), "haiku");
});

test("test_parseNewHelperArguments_reads_number_only", () => {
    // The text is only a number.
    // The helper count is that number and the model is empty.
    assert.deepEqual(parseNewHelperArguments("3"), { helperCount: 3, model: "" });
});

test("test_parseNewHelperArguments_reads_number_and_model", () => {
    // The text is a number and then a model word.
    // The helper count is the number and the model is the word.
    assert.deepEqual(parseNewHelperArguments("3 opus"), { helperCount: 3, model: "opus" });
});

test("test_parseNewHelperArguments_reads_model_only", () => {
    // The text is only a model word.
    // The helper count is 1 and the model is the word.
    assert.deepEqual(parseNewHelperArguments("opus"), { helperCount: 1, model: "opus" });
});

test("test_parseNewHelperArguments_reads_empty_text", () => {
    // The text is empty.
    // The helper count is 1 and the model is empty.
    assert.deepEqual(parseNewHelperArguments(""), { helperCount: 1, model: "" });
});

test("test_parseNewHelperArguments_throws_for_model_then_number", () => {
    // The text is a model word and then a number.
    // The function throws.
    assert.throws(() => parseNewHelperArguments("opus 3"));
});

test("test_parseNewHelperArguments_throws_for_zero", () => {
    // The number is 0.
    // The function throws.
    assert.throws(() => parseNewHelperArguments("0"));
});

test("test_tmuxNewHelper_throws_outside_a_git_repository", () => {
    // Step 1: make a folder that is not inside a git repository.
    const plainFolder = mkdtempSync(join(tmpdir(), "tmux-helper-plain-"));
    // Step 2: prove that git fails in that folder.
    const gitCheck = spawnSync("git", ["-C", plainFolder, "rev-parse"], { encoding: "utf8" });
    assert.notEqual(gitCheck.status, 0);
    // Step 3: run the script with a copy of the environment that has no swap or name values.
    const environment: NodeJS.ProcessEnv = { ...process.env, TMUX_PANE: "%999" };
    delete environment.CLAUDE_TMUX_SWAP_PERCENT;
    delete environment.CLAUDE_TMUX_NAME;
    delete environment.CLAUDE_TMUX_WORK_DIRECTORY;
    const scriptResult = spawnSync("bun", [`${import.meta.dirname}/tmuxHelper.ts`], {
        encoding: "utf8",
        cwd: plainFolder,
        input: JSON.stringify({ prompt: "/tmux-new-helper", cwd: plainFolder, session_title: "t", transcript_path: join(plainFolder, "t.jsonl") }),
        env: environment,
    });
    // Step 4: the script fails and tells the user a git repository is needed.
    assert.notEqual(scriptResult.status, 0);
    assert.match(scriptResult.stderr, /inside a git repository/);
});

test("test_tmuxNewHelper_starts_in_the_claude_tmux_work_directory_not_the_payload_directory", () => {
    // Step 1: make a git repository for the payload directory and a plain folder for the Claude tmux work directory.
    const payloadRepository = mkdtempSync(join(tmpdir(), "tmux-helper-payload-"));
    const initResult = spawnSync("git", ["init", payloadRepository], { encoding: "utf8" });
    assert.equal(initResult.status, 0);
    const claudeTmuxWorkDirectory = mkdtempSync(join(tmpdir(), "tmux-helper-work-"));
    // Step 2: run the script with the Claude tmux work directory set, no swap or name values, and a tmux folder that holds no server.
    const emptyTmuxFolder = mkdtempSync(join(tmpdir(), "tmux-helper-socket-"));
    const environment: NodeJS.ProcessEnv = { ...process.env, TMUX_PANE: "%999", TMUX_TMPDIR: emptyTmuxFolder, CLAUDE_TMUX_WORK_DIRECTORY: claudeTmuxWorkDirectory };
    delete environment.TMUX;
    delete environment.CLAUDE_TMUX_SWAP_PERCENT;
    delete environment.CLAUDE_TMUX_NAME;
    const scriptResult = spawnSync("bun", [`${import.meta.dirname}/tmuxHelper.ts`], {
        encoding: "utf8",
        cwd: payloadRepository,
        input: JSON.stringify({ prompt: "/tmux-new-helper", cwd: payloadRepository, session_title: "t", transcript_path: join(payloadRepository, "t.jsonl") }),
        env: environment,
    });
    // Step 3: the script checks the plain Claude tmux work directory, so it fails with the git repository error.
    assert.notEqual(scriptResult.status, 0);
    assert.match(scriptResult.stderr, /inside a git repository/);
});

test("test_tmux_helper_ignores_the_tmux_switch_prompt", () => {
    // Step 1: make a copy of the environment that has no tmux pane.
    const environment: NodeJS.ProcessEnv = { ...process.env };
    delete environment.TMUX_PANE;
    // Step 2: run the script with the /tmux-switch prompt.
    const scriptResult = spawnSync("bun", [`${import.meta.dirname}/tmuxHelper.ts`], {
        encoding: "utf8",
        input: JSON.stringify({ prompt: "/tmux-switch", cwd: join(import.meta.dirname, "..", "..") }),
        env: environment,
    });
    // Step 3: the script exits with code 0 and prints nothing.
    assert.equal(scriptResult.status, 0);
    assert.equal(scriptResult.stdout, "");
});
