#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildHelperSupervisorPrompt, buildHelpersCreatedNotice, getHelperBaseName, getHelperModel, getHelperWorkDirectory, parseNewHelperArguments, removeHelperSuffix } from "./tmuxHelper.ts";

function test_assertSupervisorPromptFillsDashedHandleAndBaseName(): void {
    // The template holds {supervisorHandle} and {supervisorBaseName}.
    const template = "[claude-tmux] your supervisor is {supervisorHandle}. send your reports and questions to it. if it is gone, use the ListAgents tool to find the newest {supervisorBaseName} chat.";
    // The supervisor chat is "X 1" and its base name is "X".
    const prompt = buildHelperSupervisorPrompt(template, "X 1", "X");
    // The handle is @ plus the chat name with each space replaced by "-".
    assert.equal(prompt, "[claude-tmux] your supervisor is @X-1. send your reports and questions to it. if it is gone, use the ListAgents tool to find the newest X chat.");
}

function test_assertHelpersCreatedNoticeFillsDashedHandlesJoinedByCommas(): void {
    // The template holds {helperHandles}.
    const template = "helpers have been created.  use them for work instead of your own subagents:  {helperHandles}";
    // Two helper chat names are given.
    const notice = buildHelpersCreatedNotice(template, ["X helper 1", "X helper 2"]);
    // Each name becomes @ plus the dashed name. The handles are joined with ", ".
    assert.equal(notice, "helpers have been created.  use them for work instead of your own subagents:  @X-helper-1, @X-helper-2");
}

function test_assertStripHelperSuffixRemovesTrailingHelperNumber(): void {
    // Chat name ends with ` helper 1`.  The base name is the chat name without that suffix.
    assert.equal(removeHelperSuffix("idea 4 helper 1"), "idea 4");
}

function test_assertStripHelperSuffixKeepsNameWithoutSuffix(): void {
    // Chat name has no helper suffix.  The base name is the same chat name.
    assert.equal(removeHelperSuffix("idea 4"), "idea 4");
}

function test_assertStripHelperSuffixRemovesOnlyTheLastSuffix(): void {
    // The name has helper in the middle and a suffix at the end. Only the end suffix goes.
    assert.equal(removeHelperSuffix("helper 2 idea helper 12"), "helper 2 idea");
}

function test_assertHelperBaseNameUsesClaudeTmuxName(): void {
    // The Claude tmux name is bed and the session title is bed 3.  The base name is bed.
    assert.equal(getHelperBaseName("bed", "bed 3"), "bed");
}

function test_assertHelperBaseNameRemovesHelperWordOfAHelperClaudeTmuxName(): void {
    // The Claude tmux name is "bed helper", with no number.  The base name drops the word helper.
    assert.equal(getHelperBaseName("bed helper", "bed helper 3"), "bed");
}

function test_assertHelperBaseNameUsesSessionTitleWithoutClaudeTmuxName(): void {
    // No Claude tmux name exists.  The base name is the session title without its helper suffix.
    assert.equal(getHelperBaseName(undefined, "idea 4 helper 1"), "idea 4");
}

function getHelperBaseNameWithoutAnyName(): string {
    return getHelperBaseName(undefined, undefined);
}

function test_assertHelperBaseNameThrowsWithoutAnyName(): void {
    // Neither a Claude tmux name nor a session title exists.  The function throws.
    assert.throws(getHelperBaseNameWithoutAnyName);
}

function test_assertHelperWorkDirectoryUsesTheClaudeTmuxWorkDirectory(): void {
    // The Claude tmux work directory is /project.  The current directory is /project/inner.  The result is /project.
    assert.equal(getHelperWorkDirectory("/project", "/project/inner"), "/project");
}

function test_assertHelperWorkDirectoryUsesTheCurrentDirectoryWithoutAClaudeTmuxWorkDirectory(): void {
    // No Claude tmux work directory exists and the current directory is /project/inner.  The work directory is the current directory.
    assert.equal(getHelperWorkDirectory(undefined, "/project/inner"), "/project/inner");
}

function test_assertHelperModelUsesDefaultWhenNoModelIsTyped(): void {
    // No model was typed.  The model is the default helper model.
    assert.equal(getHelperModel("", "sonnet"), "sonnet");
}

function test_assertHelperModelUsesTypedModel(): void {
    // A model word was typed.  The model is the typed model.
    assert.equal(getHelperModel("haiku", "sonnet"), "haiku");
}

function test_assertNewHelperArgumentsReadNumberOnly(): void {
    // The text is only a number.  The helper count is that number and the model is empty.
    assert.deepEqual(parseNewHelperArguments("3"), { helperCount: 3, model: "" });
}

function test_assertNewHelperArgumentsReadNumberAndModel(): void {
    // The text is a number and a model word. The count is the number.
    assert.deepEqual(parseNewHelperArguments("3 opus"), { helperCount: 3, model: "opus" });
}

function test_assertNewHelperArgumentsReadModelOnly(): void {
    // The text is only a model word.  The helper count is 1 and the model is the word.
    assert.deepEqual(parseNewHelperArguments("opus"), { helperCount: 1, model: "opus" });
}

function test_assertNewHelperArgumentsReadEmptyText(): void {
    // The text is empty.  The helper count is 1 and the model is empty.
    assert.deepEqual(parseNewHelperArguments(""), { helperCount: 1, model: "" });
}

function parseModelThenNumberArguments(): ReturnType<typeof parseNewHelperArguments> {
    return parseNewHelperArguments("opus 3");
}

function test_assertNewHelperArgumentsThrowForModelThenNumber(): void {
    // The text is a model word and then a number.  The function throws.
    assert.throws(parseModelThenNumberArguments);
}

function parseZeroArguments(): ReturnType<typeof parseNewHelperArguments> {
    return parseNewHelperArguments("0");
}

function test_assertNewHelperArgumentsThrowForZero(): void {
    // The number is 0.  The function throws.
    assert.throws(parseZeroArguments);
}

function registerPromptAndSuffixTests(): void {
    test("test_buildHelperSupervisorPrompt_fills_dashed_handle_and_base_name", test_assertSupervisorPromptFillsDashedHandleAndBaseName);
    test("test_buildHelpersCreatedNotice_fills_dashed_handles_joined_by_commas", test_assertHelpersCreatedNoticeFillsDashedHandlesJoinedByCommas);
    test("test_removeHelperSuffix_removes_trailing_helper_number", test_assertStripHelperSuffixRemovesTrailingHelperNumber);
    test("test_removeHelperSuffix_keeps_name_without_suffix", test_assertStripHelperSuffixKeepsNameWithoutSuffix);
    test("test_removeHelperSuffix_removes_only_the_last_suffix", test_assertStripHelperSuffixRemovesOnlyTheLastSuffix);
}

function registerBaseNameAndWorkDirectoryTests(): void {
    test("test_getHelperBaseName_uses_claude_tmux_name", test_assertHelperBaseNameUsesClaudeTmuxName);
    test("test_getHelperBaseName_removes_helper_word_of_a_helper_claude_tmux_name", test_assertHelperBaseNameRemovesHelperWordOfAHelperClaudeTmuxName);
    test("test_getHelperBaseName_uses_session_title_without_claude_tmux_name", test_assertHelperBaseNameUsesSessionTitleWithoutClaudeTmuxName);
    test("test_getHelperBaseName_throws_without_any_name", test_assertHelperBaseNameThrowsWithoutAnyName);
    test("test_getHelperWorkDirectory_uses_the_claude_tmux_work_directory", test_assertHelperWorkDirectoryUsesTheClaudeTmuxWorkDirectory);
    test("test_getHelperWorkDirectory_uses_the_current_directory_without_a_claude_tmux_work_directory", test_assertHelperWorkDirectoryUsesTheCurrentDirectoryWithoutAClaudeTmuxWorkDirectory);
}

function registerModelAndArgumentTests(): void {
    test("test_getHelperModel_uses_default_when_no_model_is_typed", test_assertHelperModelUsesDefaultWhenNoModelIsTyped);
    test("test_getHelperModel_uses_typed_model", test_assertHelperModelUsesTypedModel);
    test("test_parseNewHelperArguments_reads_number_only", test_assertNewHelperArgumentsReadNumberOnly);
    test("test_parseNewHelperArguments_reads_number_and_model", test_assertNewHelperArgumentsReadNumberAndModel);
    test("test_parseNewHelperArguments_reads_model_only", test_assertNewHelperArgumentsReadModelOnly);
    test("test_parseNewHelperArguments_reads_empty_text", test_assertNewHelperArgumentsReadEmptyText);
    test("test_parseNewHelperArguments_throws_for_model_then_number", test_assertNewHelperArgumentsThrowForModelThenNumber);
    test("test_parseNewHelperArguments_throws_for_zero", test_assertNewHelperArgumentsThrowForZero);
}

function main(): void {
    registerPromptAndSuffixTests();
    registerBaseNameAndWorkDirectoryTests();
    registerModelAndArgumentTests();
}

if (import.meta.main) {
    main();
}
