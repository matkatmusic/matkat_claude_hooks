import { test } from "node:test";
import { strict as assert } from "node:assert";
import { hasOpenDialog, inputBoxHoldsMessage, isInputBoxEmpty, hasBackgroundWorkDialog } from "./chatScreen.ts";

function test_hasOpenDialog_true_for_dialog_text(): void {
    // Scenario: the screen shows "Esc to cancel".  Step: check a screen with the text. Check for true.
    assert.equal(hasOpenDialog("Pick one\n  Enter to select · Esc to cancel"), true);
}

function test_hasOpenDialog_true_for_broken_line(): void {
    // Scenario: a narrow pane breaks the text over two lines.  Step: check a screen with "Esc to" then "cancel".
    assert.equal(hasOpenDialog("Enter to select · Esc to\ncancel"), true);
}

function test_hasOpenDialog_false_without_dialog_text(): void {
    // Scenario: a plain screen.  Step: check a screen without the text. Check for false.
    assert.equal(hasOpenDialog("❯ hello"), false);
}

function test_isInputBoxEmpty_true_for_empty_box(): void {
    // Scenario: the last ❯ line holds no text.  Step: check a screen with an empty box. Check for true.
    const screen = "some output\n\n──────────\n❯ \n──────────\n  ? for shortcuts";
    assert.equal(isInputBoxEmpty(screen), true);
}

function test_isInputBoxEmpty_false_for_box_with_text(): void {
    // Scenario: the last ❯ line holds typed text that wraps.  Step: check a screen with that box. Check for false.
    const screen = "some output\n\n──────────\n❯ @\"run jfred roadmap 2 page Planner 2\" replaces you, because you are\n  going to do the work\n──────────\n  ? for shortcuts";
    assert.equal(isInputBoxEmpty(screen), false);
}

function test_isInputBoxEmpty_true_when_only_an_older_prompt_holds_text(): void {
    // Scenario: an older prompt sits higher and the box is empty.  Step: check a screen with both. Check for true.
    const screen = "❯ some old prompt\n\n● done\n\n──────────\n❯ \n──────────\n  ? for shortcuts";
    assert.equal(isInputBoxEmpty(screen), true);
}

function test_isInputBoxEmpty_false_for_screen_with_no_box(): void {
    // Scenario: the screen has no ❯ line.  Step: check a screen with plain output only. Check for false.
    assert.equal(isInputBoxEmpty("some output\nmore output"), false);
}

function test_inputBoxHoldsMessage_true_when_last_prompt_line_holds_text(): void {
    // Scenario: the typed text sits in the input box.  Step: check a screen whose last ❯ line holds it.
    assert.equal(inputBoxHoldsMessage("output\n  ❯ hello world this is a long message\n", "hello world this is a long message"), true);
}

function test_inputBoxHoldsMessage_true_when_last_prompt_line_shows_pasted_text_marker(): void {
    // Scenario: a long text shows as a short marker.  Step: check a screen whose last ❯ line holds the marker.
    assert.equal(inputBoxHoldsMessage("output\n❯ [Pasted text +13 lines]\n", "line one of a long message"), true);
}

function test_inputBoxHoldsMessage_true_when_box_is_scrolled_to_the_end_of_a_long_text(): void {
    // Scenario: a long text scrolls in the box.  Step: check a screen with a middle part, then the end.
    const text = "[claude-tmux-team] From planner\nplease send the finished plan to the orchestrator job with the send command followed by your message in quotes.";
    assert.equal(inputBoxHoldsMessage("output\n❯ the orchestrator job with the send command\n  followed by your message in\n  quotes.\n-----\n  status line\n", text), true);
}

function test_inputBoxHoldsMessage_false_for_queued_message(): void {
    // Scenario: the message is queued and the box shows placeholder text.  Step: check a screen with both ❯ lines.
    assert.equal(inputBoxHoldsMessage("❯ hello world this is a long message\n❯ Press up to edit queued messages\n", "hello world this is a long message"), false);
}

function test_inputBoxHoldsMessage_false_without_prompt_line(): void {
    // Scenario: no input box on the screen.  Step: check a screen with no ❯ line. Check for false.
    assert.equal(inputBoxHoldsMessage("nothing here", "hello"), false);
}

function test_hasBackgroundWorkDialog_true_for_dialog_screen(): void {
    // Scenario: the chat shows the exit dialog for background work.  Step: check a screen with the dialog.
    const screen = " Background work is running\n The following will stop when you exit:\n\n subagent · Apply blocked handoff steps\n\n ❯ 1. Exit and stop tasks\n 2. Move to background and exit\n 3. Stay\n\n Enter to confirm · Esc to cancel";
    assert.equal(hasBackgroundWorkDialog(screen), true);
}

function test_hasBackgroundWorkDialog_false_for_idle_chat_screen(): void {
    // Scenario: the chat is idle with an empty input box.  Step: check a screen with an empty box.
    const screen = "some output\n\n──────────\n❯ \n──────────\n  ? for shortcuts";
    assert.equal(hasBackgroundWorkDialog(screen), false);
}

function test_hasBackgroundWorkDialog_false_for_other_dialog(): void {
    // Scenario: the chat shows another dialog.  Step: check a screen with that dialog. Check for false.
    assert.equal(hasBackgroundWorkDialog("Pick one\n  Enter to select · Esc to cancel"), false);
}

test("test_hasOpenDialog_true_for_dialog_text", test_hasOpenDialog_true_for_dialog_text);
test("test_hasOpenDialog_true_for_broken_line", test_hasOpenDialog_true_for_broken_line);
test("test_hasOpenDialog_false_without_dialog_text", test_hasOpenDialog_false_without_dialog_text);
test("test_isInputBoxEmpty_true_for_empty_box", test_isInputBoxEmpty_true_for_empty_box);
test("test_isInputBoxEmpty_false_for_box_with_text", test_isInputBoxEmpty_false_for_box_with_text);
test("test_isInputBoxEmpty_true_when_only_an_older_prompt_holds_text", test_isInputBoxEmpty_true_when_only_an_older_prompt_holds_text);
test("test_isInputBoxEmpty_false_for_screen_with_no_box", test_isInputBoxEmpty_false_for_screen_with_no_box);
test("test_inputBoxHoldsMessage_true_when_last_prompt_line_holds_text", test_inputBoxHoldsMessage_true_when_last_prompt_line_holds_text);
test("test_inputBoxHoldsMessage_true_when_last_prompt_line_shows_pasted_text_marker", test_inputBoxHoldsMessage_true_when_last_prompt_line_shows_pasted_text_marker);
test("test_inputBoxHoldsMessage_true_when_box_is_scrolled_to_the_end_of_a_long_text", test_inputBoxHoldsMessage_true_when_box_is_scrolled_to_the_end_of_a_long_text);
test("test_inputBoxHoldsMessage_false_for_queued_message", test_inputBoxHoldsMessage_false_for_queued_message);
test("test_inputBoxHoldsMessage_false_without_prompt_line", test_inputBoxHoldsMessage_false_without_prompt_line);
test("test_hasBackgroundWorkDialog_true_for_dialog_screen", test_hasBackgroundWorkDialog_true_for_dialog_screen);
test("test_hasBackgroundWorkDialog_false_for_idle_chat_screen", test_hasBackgroundWorkDialog_false_for_idle_chat_screen);
test("test_hasBackgroundWorkDialog_false_for_other_dialog", test_hasBackgroundWorkDialog_false_for_other_dialog);
