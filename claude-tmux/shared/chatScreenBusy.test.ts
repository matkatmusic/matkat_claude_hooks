import { test } from "node:test";
import { strict as assert } from "node:assert";
import { isChatBusy } from "./chatScreen.ts";
import { buildScreen, getBusyFooter, getIdleFooter, getShellFooter } from "./chatScreenBusyTestHelpers.ts";

test("test_isChatBusy_true_for_busy_line_with_seconds", () => {
    // Scenario: a busy line shows seconds. Step: check that screen. Check for true.
    const screen = "✽ Waiting for the build to finish before testing… (23s · thinking)\n\n──────────\n❯ \n──────────\n  ? for shortcuts";
    assert.equal(isChatBusy(screen), true);
});

test("test_isChatBusy_true_for_busy_line_with_minutes", () => {
    // Scenario: a busy line shows minutes. Step: check that screen. Check for true.
    const screen = "✶ Waiting for the build to finish before testing… (9m 23s)\n\n──────────\n❯ \n──────────\n  ? for shortcuts";
    assert.equal(isChatBusy(screen), true);
});

test("test_isChatBusy_false_for_finished_turn_line", () => {
    // Scenario: the turn is over and the screen shows the done line. Step: check that screen.
    const screen = "✻ Crunched for 1m 41s · done 12:36 AM\n\n──────────\n❯ \n──────────\n  ? for shortcuts";
    assert.equal(isChatBusy(screen), false);
});

test("test_isChatBusy_true_for_task_list_header_without_time_and_busy_footer", () => {
    // Scenario: the task list header shows no time. Step: check a screen with the busy footer.
    const screen = buildScreen("✢ Watch files and run the type check…\n  ⎿  ◼ Watch files and run the type check\n     … +194 tasks (9 open, 185 done)", getBusyFooter());
    assert.equal(isChatBusy(screen), true);
});

test("test_isChatBusy_true_for_busy_line_without_time_and_busy_footer", () => {
    // Scenario: the busy line shows no time. Step: check that screen with the busy footer.
    const screen = buildScreen("✳ Working…", getBusyFooter());
    assert.equal(isChatBusy(screen), true);
});

test("test_isChatBusy_true_for_no_busy_line_and_busy_footer", () => {
    // Scenario: a tool runs and the screen has no busy line.  Step: check a screen with the busy footer.
    const screen = buildScreen("  ⎿  $ bun test tests/views/rows.test.ts", getBusyFooter());
    assert.equal(isChatBusy(screen), true);
});

test("test_isChatBusy_true_for_busy_line_with_hours_and_busy_footer", () => {
    // Scenario: the turn is longer than one hour. Step: check a screen with the busy footer.
    const screen = buildScreen("✻ Working… (1h 2m 3s · ↓ 9k tokens)", getBusyFooter());
    assert.equal(isChatBusy(screen), true);
});

test("test_isChatBusy_false_for_idle_footer", () => {
    // Scenario: the turn is over. Step: check an empty box with the idle footer. Check for false.
    const screen = buildScreen("⏺ Done.", getIdleFooter());
    assert.equal(isChatBusy(screen), false);
});

test("test_isChatBusy_false_while_only_a_background_command_runs", () => {
    // Scenario: the turn is over and a background command runs.  Step: check a screen with the shell footer.
    const screen = buildScreen("⏺ The command runs in the background.", getShellFooter());
    assert.equal(isChatBusy(screen), false);
});

test("test_isChatBusy_false_when_only_the_chat_text_says_esc_to_interrupt", () => {
    // Scenario: the chat text above the box holds the phrase.  Step: check that screen with the idle footer.
    const screen = buildScreen("⏺ The footer says esc to interrupt.", getIdleFooter());
    assert.equal(isChatBusy(screen), false);
});

test("test_isChatBusy_looks_only_below_the_last_prompt_line", () => {
    // Scenario: an old prompt stays above, and text after it holds the phrase.  Step: check with the idle footer.
    const screen = buildScreen("❯ what does the footer say?\n⏺ It says esc to interrupt.", getIdleFooter());
    assert.equal(isChatBusy(screen), false);
});

test("test_isChatBusy_false_for_a_screen_without_a_prompt_line", () => {
    // Scenario: a dialog hides the input box.  Step: check a screen with the phrase and no prompt line.
    assert.equal(isChatBusy("Do you want to proceed?\n  1. Yes\n  esc to interrupt"), false);
});

test("test_isChatBusy_true_for_busy_line_with_seconds_and_a_cut_footer", () => {
    // Scenario: a narrow pane cuts the footer. Step: check a timed busy line with that footer.
    const screen = buildScreen("✻ Working… (12s)", "  ⏵⏵ auto mode on (shift+tab to cycle) · esc to…");
    assert.equal(isChatBusy(screen), true);
});

test("test_isChatBusy_false_when_indented_chat_text_quotes_a_time", () => {
    // Scenario: an idle chat reply quotes a busy time. Step: check that screen with the idle footer.
    const screen = buildScreen("⏺ Found it.\n  - Cause: the code looks for a time like …(12s in the status line.", getIdleFooter());
    assert.equal(isChatBusy(screen), false);
});

test("test_isChatBusy_false_when_chat_text_holds_an_indented_busy_line", () => {
    // Scenario: the chat is idle and its reply shows an indented busy line.  Step: check with the idle footer.
    const screen = buildScreen("⏺ An example:\n  ✳ Working… (12s)", getIdleFooter());
    assert.equal(isChatBusy(screen), false);
});

test("test_isChatBusy_true_for_a_busy_line_with_each_spinner_mark", () => {
    // Scenario: the spinner mark changes while the chat works. The footer is cut.  Step: check each mark.
    for (const spinnerMark of ["✻", "✽", "✶", "✳", "✢", "·"]) {
        const screen = buildScreen(`${spinnerMark} Run the stranger test after the reader move… (12s)`, "  ⏵⏵ auto mode on · esc to…");
        assert.equal(isChatBusy(screen), true, spinnerMark);
    }
});

test("test_isChatBusy_false_for_busy_line_with_hours_and_a_cut_footer", () => {
    // Scenario: the time pattern does not read hours. This keeps the old answer.  Step: check with a cut footer.
    const screen = buildScreen("✻ Working… (1h 2m 3s · ↓ 9k tokens)", "  ⏵⏵ auto mode on · esc to…");
    assert.equal(isChatBusy(screen), false);
});
