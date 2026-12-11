// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildHelperSupervisorPrompt, buildHelpersCreatedNotice, getHelperBaseName, getHelperWorkDirectory, removeHelperSuffix } from "./tmuxHelper.ts";

// function test_assertSupervisorPromptFillsDashedHandleAndBaseName(): void {
//     // The template holds {supervisorHandle} and {supervisorBaseName}.
//     const template = "[claude-tmux] your supervisor is {supervisorHandle}. send your reports and questions to it. if it is gone, use the ListAgents tool to find the newest {supervisorBaseName} chat.";
//     // The supervisor chat is "X 1" and its base name is "X".
//     const prompt = buildHelperSupervisorPrompt(template, "X 1", "X");
//     // The handle is @ plus the chat name with each space replaced by "-".
//     assert.equal(prompt, "[claude-tmux] your supervisor is @X-1. send your reports and questions to it. if it is gone, use the ListAgents tool to find the newest X chat.");
// }

// test("test_buildHelperSupervisorPrompt_fills_dashed_handle_and_base_name", test_assertSupervisorPromptFillsDashedHandleAndBaseName);

test("test_buildHelpersCreatedNotice_fills_dashed_handles_joined_by_commas", (): void => {
    // The template holds {helperHandles}.
    const template = "helpers have been created.  use them for work instead of your own subagents:  {helperHandles}";
    // Two helper chat names are given.
    const notice = buildHelpersCreatedNotice(template, ["X helper 1", "X helper 2"]);
    // Each name becomes @ plus the dashed name. The handles are joined with ", ".
    assert.equal(notice, "helpers have been created.  use them for work instead of your own subagents:  @X-helper-1, @X-helper-2");
});

test("test_removeHelperSuffix_removes_trailing_helper_number", (): void => {
    // Chat name ends with ` helper 1`.  The base name is the chat name without that suffix.
    assert.equal(removeHelperSuffix("idea 4 helper 1"), "idea 4");
});

test("test_removeHelperSuffix_keeps_name_without_suffix", (): void => {
    // Chat name has no helper suffix.  The base name is the same chat name.
    assert.equal(removeHelperSuffix("idea 4"), "idea 4");
});

test("test_removeHelperSuffix_removes_only_the_last_suffix", (): void => {
    // The name has helper in the middle and a suffix at the end. Only the end suffix goes.
    assert.equal(removeHelperSuffix("helper 2 idea helper 12"), "helper 2 idea");
});

test("test_getHelperBaseName_uses_claude_tmux_name", (): void => {
    // The Claude tmux name is bed and the session title is bed 3.  The base name is bed.
    assert.equal(getHelperBaseName("bed", "bed 3"), "bed");
});

test("test_getHelperBaseName_removes_helper_word_of_a_helper_claude_tmux_name", (): void => {
    // The Claude tmux name is "bed helper", with no number.  The base name drops the word helper.
    assert.equal(getHelperBaseName("bed helper", "bed helper 3"), "bed");
});

test("test_getHelperBaseName_uses_session_title_without_claude_tmux_name", (): void => {
    // No Claude tmux name exists.  The base name is the session title without its helper suffix.
    assert.equal(getHelperBaseName(undefined, "idea 4 helper 1"), "idea 4");
});

test("test_getHelperBaseName_throws_without_any_name", (): void => {
    // Neither a Claude tmux name nor a session title exists.  The function throws.
    function getHelperBaseNameWithoutAnyName(): string {
        return getHelperBaseName(undefined, undefined);
    }
    assert.throws(getHelperBaseNameWithoutAnyName);
});

test("test_getHelperWorkDirectory_uses_the_claude_tmux_work_directory", (): void => {
    // The Claude tmux work directory is /project.  The current directory is /project/inner.  The result is /project.
    assert.equal(getHelperWorkDirectory("/project", "/project/inner"), "/project");
});

test("test_getHelperWorkDirectory_uses_the_current_directory_without_a_claude_tmux_work_directory", (): void => {
    // No Claude tmux work directory exists and the current directory is /project/inner.  The work directory is the current directory.
    assert.equal(getHelperWorkDirectory(undefined, "/project/inner"), "/project/inner");
});
