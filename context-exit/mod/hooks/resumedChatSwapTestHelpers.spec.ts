// @ts-ignore bun:test has no types in this tsconfig
import { test, expect } from "bun:test";
import { getResumedChatEnvironment, getSavedValuesText } from "./resumedChatSwapTestHelpers";

test("test_getResumedChatEnvironment_has_only_tmux_pane", () => {
    // Ask for the environment of a resumed chat.
    const environment = getResumedChatEnvironment();
    // Check that the only key is the live tmux pane.
    expect(environment).toEqual({ TMUX_PANE: "%7" });
});

test("test_getSavedValuesText_carries_swap_percent", () => {
    // Build the saved values text with a swap percent of 60.
    const savedValues = JSON.parse(getSavedValuesText("60"));
    // Check that the swap percent is the value we passed in.
    expect(savedValues.CLAUDE_TMUX_SWAP_PERCENT).toBe("60");
});

test("test_getSavedValuesText_keeps_empty_swap_percent", () => {
    // Build the saved values text with an empty swap percent.
    const savedValues = JSON.parse(getSavedValuesText(""));
    // Check that the empty string stays in place.
    expect(savedValues.CLAUDE_TMUX_SWAP_PERCENT).toBe("");
});

test("test_getSavedValuesText_keeps_out_of_range_swap_percent", () => {
    // Build the saved values text with a swap percent above 100.
    const savedValues = JSON.parse(getSavedValuesText("101"));
    // Check that the number stays as it is.
    expect(savedValues.CLAUDE_TMUX_SWAP_PERCENT).toBe("101");
});

test("test_getSavedValuesText_holds_saved_chat_name", () => {
    // Build the saved values text.
    const savedValues = JSON.parse(getSavedValuesText("60"));
    // Check the saved chat name.
    expect(savedValues.CLAUDE_TMUX_NAME).toBe("bed");
});

test("test_getSavedValuesText_holds_saved_chat_number", () => {
    // Build the saved values text.
    const savedValues = JSON.parse(getSavedValuesText("60"));
    // Check the saved chat number.
    expect(savedValues.CLAUDE_TMUX_CHAT_NUMBER).toBe("4");
});

test("test_getSavedValuesText_holds_saved_model", () => {
    // Build the saved values text.
    const savedValues = JSON.parse(getSavedValuesText("60"));
    // Check the saved model.
    expect(savedValues.CLAUDE_TMUX_MODEL).toBe("haiku");
});

test("test_getSavedValuesText_holds_saved_work_directory", () => {
    // Build the saved values text.
    const savedValues = JSON.parse(getSavedValuesText("60"));
    // Check the saved work directory.
    expect(savedValues.CLAUDE_TMUX_WORK_DIRECTORY).toBe("/work/bed");
});

test("test_getSavedValuesText_holds_old_tmux_pane", () => {
    // Build the saved values text.
    const savedValues = JSON.parse(getSavedValuesText("60"));
    // Check that the saved pane differs from the live pane of a resumed chat.
    expect(savedValues.TMUX_PANE).toBe("%99");
    expect(savedValues.TMUX_PANE).not.toBe(getResumedChatEnvironment().TMUX_PANE);
});
