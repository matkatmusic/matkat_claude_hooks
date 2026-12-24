import { test } from "node:test";
import { strict as assert } from "node:assert";
import { isDialogOpen, isInputBoxEmpty, isMessageInInputBox, removeDimText } from "./chatScreen.ts";
import { buildBoxScreen, getBorderLineAfterSuggestion, getHandoffCommand, getPromptLineWithSuggestion, getScrolledScreenLines } from "./chatScreenScrolledTestHelpers.ts";

test("test_isMessageInInputBox_finds_a_long_command_when_the_prompt_mark_is_scrolled_out", () => {
    const screen = getScrolledScreenLines().join("\n");
    assert.equal(isMessageInInputBox(screen, getHandoffCommand()), true);
    assert.equal(isInputBoxEmpty(screen), false);
});

test("test_a_box_with_a_visible_prompt_mark_holds_the_long_command", () => {
    const screen = buildBoxScreen(`❯ ${getHandoffCommand()}`);
    assert.equal(isMessageInInputBox(screen, getHandoffCommand()), true);
    assert.equal(isInputBoxEmpty(screen), false);
});

test("test_an_empty_box_under_a_named_border_stays_empty", () => {
    const screen = buildBoxScreen("❯ ");
    assert.equal(isMessageInInputBox(screen, getHandoffCommand()), false);
    assert.equal(isInputBoxEmpty(screen), true);
});

test("test_a_box_with_a_dim_suggestion_is_empty", () => {
    const screen = removeDimText(buildBoxScreen("❯ \x1b[2mTry \"fix the tests\"\x1b[0m"));
    assert.equal(isMessageInInputBox(screen, getHandoffCommand()), false);
    assert.equal(isInputBoxEmpty(screen), true);
});

test("test_a_dim_suggestion_that_ends_on_the_border_line_leaves_an_empty_box", () => {
    const screen = removeDimText(`${getPromptLineWithSuggestion()}\n${getBorderLineAfterSuggestion()}`);
    assert.equal(isInputBoxEmpty(screen), true);
    assert.equal(screen.split("\n").length, 2);
});

test("test_a_dim_suggestion_of_two_lines_leaves_an_empty_box", () => {
    const screen = removeDimText(`${getPromptLineWithSuggestion()}\n  the second line\n${getBorderLineAfterSuggestion()}`);
    assert.equal(isInputBoxEmpty(screen), true);
    assert.equal(screen.split("\n").length, 3);
});

test("test_typed_text_after_dim_text_keeps_the_box_full", () => {
    const screen = removeDimText(`❯ \x1b[2mhint\x1b[0m hello\n${getBorderLineAfterSuggestion()}`);
    assert.equal(isInputBoxEmpty(screen), false);
});

test("test_typed_text_with_no_dim_text_keeps_the_box_full", () => {
    const screen = removeDimText(`❯ hello\n${getBorderLineAfterSuggestion()}`);
    assert.equal(isInputBoxEmpty(screen), false);
});

test("test_a_box_with_short_text_holds_only_that_text", () => {
    const screen = buildBoxScreen("❯ hello");
    assert.equal(isMessageInInputBox(screen, "hello"), true);
    assert.equal(isMessageInInputBox(screen, getHandoffCommand()), false);
    assert.equal(isInputBoxEmpty(screen), false);
});

test("test_an_open_dialog_with_more_rows_above_reads_as_a_dialog_and_no_box", () => {
    const screen = " Pick one\n   ↑ 3 more\n   2. Stay\n\n Enter to select · Esc to cancel";
    assert.equal(isDialogOpen(screen), true);
    assert.equal(isMessageInInputBox(screen, getHandoffCommand()), false);
    assert.equal(isInputBoxEmpty(screen), false);
});
