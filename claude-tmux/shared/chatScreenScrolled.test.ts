import { test } from "node:test";
import { strict as assert } from "node:assert";
import { isDialogOpen, isInputBoxEmpty, isMessageInInputBox, removeDimText } from "./chatScreen.ts";
import { buildBoxScreen, getHandoffCommand, getScrolledScreenLines } from "./chatScreenScrolledTestHelpers.ts";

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
