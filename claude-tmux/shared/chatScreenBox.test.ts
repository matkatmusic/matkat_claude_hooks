import { test } from "node:test";
import { strict as assert } from "node:assert";
import { isDialogOpen, isMessageInInputBox, isInputBoxEmpty, isBackgroundWorkDialogOpen } from "./chatScreen.ts";

function test_assertHasOpenDialogIsTrueForDialogText(): void {
    // Scenario: the screen shows "Esc to cancel".  Step: check a screen with the text. Check for true.
    assert.equal(isDialogOpen("Pick one\n  Enter to select · Esc to cancel"), true);
}

function test_assertHasOpenDialogIsTrueForBrokenLine(): void {
    // Scenario: a narrow pane breaks the text over two lines.  Step: check a screen with "Esc to" then "cancel".
    assert.equal(isDialogOpen("Enter to select · Esc to\ncancel"), true);
}

function test_assertHasOpenDialogIsFalseWithoutDialogText(): void {
    // Scenario: a plain screen.  Step: check a screen without the text. Check for false.
    assert.equal(isDialogOpen("❯ hello"), false);
}

function test_isInputBoxEmpty_true_for_empty_box(): void {
    // Scenario: the last ❯ line holds no text.  Step: check a screen with an empty box. Check for true.
    const screen = "some output\n\n──────────\n❯ \n──────────\n  ? for shortcuts";
    assert.equal(isInputBoxEmpty(screen), true);
}

function test_isInputBoxEmpty_false_for_box_with_text(): void {
    // Scenario: the last ❯ line holds wrapped typed text. Step: check that screen. Check for false.
    const screen = "some output\n\n──────────\n❯ @\"run jfred roadmap 2 page Planner 2\" replaces you, because you are\n  going to do the work\n──────────\n  ? for shortcuts";
    assert.equal(isInputBoxEmpty(screen), false);
}

function test_isInputBoxEmpty_true_when_only_an_older_prompt_holds_text(): void {
    // Scenario: an older prompt sits higher and the box is empty. Step: check that screen. Check for true.
    const screen = "❯ some old prompt\n\n● done\n\n──────────\n❯ \n──────────\n  ? for shortcuts";
    assert.equal(isInputBoxEmpty(screen), true);
}

function test_isInputBoxEmpty_false_for_screen_with_no_box(): void {
    // Scenario: the screen has no ❯ line.  Step: check a screen with plain output only. Check for false.
    assert.equal(isInputBoxEmpty("some output\nmore output"), false);
}

function test_assertInputBoxHoldsMessageIsTrueWhenLastPromptLineHoldsText(): void {
    // Scenario: the typed text sits in the input box.  Step: check a screen whose last ❯ line holds it.
    assert.equal(isMessageInInputBox("output\n  ❯ hello world this is a long message\n", "hello world this is a long message"), true);
}

function test_assertInputBoxHoldsMessageIsTrueWhenLastPromptLineShowsPastedTextMarker(): void {
    // Scenario: a long text shows as a short marker. Step: check a screen with that marker.
    assert.equal(isMessageInInputBox("output\n❯ [Pasted text +13 lines]\n", "line one of a long message"), true);
}

function test_assertInputBoxHoldsMessageIsTrueWhenBoxIsScrolledToTheEndOfALongText(): void {
    // Scenario: a long text scrolls in the box.  Step: check a screen with a middle part, then the end.
    const text = "[claude-tmux-team] From planner\nplease send the finished plan to the orchestrator job with the send command followed by your message in quotes.";
    assert.equal(isMessageInInputBox("output\n❯ the orchestrator job with the send command\n  followed by your message in\n  quotes.\n-----\n  status line\n", text), true);
}

function test_assertInputBoxHoldsMessageIsFalseForQueuedMessage(): void {
    // Scenario: the message is queued and the box shows placeholder text.  Step: check a screen with both ❯ lines.
    assert.equal(isMessageInInputBox("❯ hello world this is a long message\n❯ Press up to edit queued messages\n", "hello world this is a long message"), false);
}

function test_assertInputBoxHoldsMessageIsFalseWithoutPromptLine(): void {
    // Scenario: no input box on the screen.  Step: check a screen with no ❯ line. Check for false.
    assert.equal(isMessageInInputBox("nothing here", "hello"), false);
}

function test_assertHasBackgroundWorkDialogIsTrueForDialogScreen(): void {
    // Scenario: the chat shows the exit dialog for background work.  Step: check a screen with the dialog.
    const screen = " Background work is running\n The following will stop when you exit:\n\n subagent · Apply blocked handoff steps\n\n ❯ 1. Exit and stop tasks\n 2. Move to background and exit\n 3. Stay\n\n Enter to confirm · Esc to cancel";
    assert.equal(isBackgroundWorkDialogOpen(screen), true);
}

function test_assertHasBackgroundWorkDialogIsFalseForIdleChatScreen(): void {
    // Scenario: the chat is idle with an empty input box.  Step: check a screen with an empty box.
    const screen = "some output\n\n──────────\n❯ \n──────────\n  ? for shortcuts";
    assert.equal(isBackgroundWorkDialogOpen(screen), false);
}

function test_assertHasBackgroundWorkDialogIsFalseForOtherDialog(): void {
    // Scenario: the chat shows another dialog.  Step: check a screen with that dialog. Check for false.
    assert.equal(isBackgroundWorkDialogOpen("Pick one\n  Enter to select · Esc to cancel"), false);
}

test("test_hasOpenDialog_true_for_dialog_text", test_assertHasOpenDialogIsTrueForDialogText);
test("test_hasOpenDialog_true_for_broken_line", test_assertHasOpenDialogIsTrueForBrokenLine);
test("test_hasOpenDialog_false_without_dialog_text", test_assertHasOpenDialogIsFalseWithoutDialogText);
test("test_isInputBoxEmpty_true_for_empty_box", test_isInputBoxEmpty_true_for_empty_box);
test("test_isInputBoxEmpty_false_for_box_with_text", test_isInputBoxEmpty_false_for_box_with_text);
test("test_isInputBoxEmpty_true_when_only_an_older_prompt_holds_text", test_isInputBoxEmpty_true_when_only_an_older_prompt_holds_text);
test("test_isInputBoxEmpty_false_for_screen_with_no_box", test_isInputBoxEmpty_false_for_screen_with_no_box);
test("test_inputBoxHoldsMessage_true_when_last_prompt_line_holds_text", test_assertInputBoxHoldsMessageIsTrueWhenLastPromptLineHoldsText);
test("test_inputBoxHoldsMessage_true_when_last_prompt_line_shows_pasted_text_marker", test_assertInputBoxHoldsMessageIsTrueWhenLastPromptLineShowsPastedTextMarker);
test("test_inputBoxHoldsMessage_true_when_box_is_scrolled_to_the_end_of_a_long_text", test_assertInputBoxHoldsMessageIsTrueWhenBoxIsScrolledToTheEndOfALongText);
test("test_inputBoxHoldsMessage_false_for_queued_message", test_assertInputBoxHoldsMessageIsFalseForQueuedMessage);
test("test_inputBoxHoldsMessage_false_without_prompt_line", test_assertInputBoxHoldsMessageIsFalseWithoutPromptLine);
test("test_hasBackgroundWorkDialog_true_for_dialog_screen", test_assertHasBackgroundWorkDialogIsTrueForDialogScreen);
test("test_hasBackgroundWorkDialog_false_for_idle_chat_screen", test_assertHasBackgroundWorkDialogIsFalseForIdleChatScreen);
test("test_hasBackgroundWorkDialog_false_for_other_dialog", test_assertHasBackgroundWorkDialogIsFalseForOtherDialog);
