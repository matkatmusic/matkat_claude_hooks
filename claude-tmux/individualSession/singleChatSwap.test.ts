import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildSwapRecordPath, writeSwapRecord, readSwapRecord, getSwapFailedAction, validateSwapPercentText } from "./singleChat.ts";

test("test_buildSwapRecordPath_puts_the_session_file_in_the_claude_tmux_folder", () => {
    // Scenario: a state folder and an old session id.  Step: build the path. Check the file name.
    assert.equal(buildSwapRecordPath("/s", "sess-1"), "/s/claude-tmux/sess-1.json");
});

test("test_writeSwapRecord_then_readSwapRecord_returns_the_same_record", () => {
    // Scenario: write a record into a missing folder, then read it.  Step 1: choose the path.
    const swapRecordPath = join(mkdtempSync(join(tmpdir(), "single-chat-")), "claude-tmux", "sess-1.json");
    // Step 2: write the record.
    const swapRecord = { newChatName: "bed 2", newPane: "%5", isNewChatReady: false };
    writeSwapRecord(swapRecordPath, swapRecord);
    // Step 3: read the record. Check that it equals the written record.
    assert.deepEqual(readSwapRecord(swapRecordPath), swapRecord);
});

test("test_getSwapFailedAction_undoes_the_swap_without_a_record", () => {
    // Scenario: no swap record exists.  Step: ask for the action. Check that the swap is undone.
    assert.equal(getSwapFailedAction(undefined), "undoSwap");
});

test("test_getSwapFailedAction_undoes_the_swap_when_no_new_pane_exists", () => {
    // Scenario: the record has an empty new pane.  Step: ask for the action. Check that the swap is undone.
    assert.equal(getSwapFailedAction({ newChatName: "bed 2", newPane: "", isNewChatReady: false }), "undoSwap");
});

test("test_getSwapFailedAction_closes_the_new_chat_when_it_is_not_ready", () => {
    // Scenario: the new chat is not ready.  Step: ask for the action. Check the new chat closes.
    assert.equal(getSwapFailedAction({ newChatName: "bed 2", newPane: "%5", isNewChatReady: false }), "closeNewChatAndUndoSwap");
});

test("test_getSwapFailedAction_keeps_the_new_chat_when_it_is_ready", () => {
    // Scenario: the new chat is ready.  Step: ask for the action. Check that the new chat is kept.
    assert.equal(getSwapFailedAction({ newChatName: "bed 2", newPane: "%5", isNewChatReady: true }), "keepNewChat");
});

test("test_validateSwapPercentText_accepts_a_missing_value", () => {
    // Scenario: the swap percent is not set.  Step: validate undefined. Check that it does not throw.
    function validateUndefinedSwapPercentText(): void {
        validateSwapPercentText(undefined);
    }
    assert.doesNotThrow(validateUndefinedSwapPercentText);
});

test("test_validateSwapPercentText_accepts_1", () => {
    // Scenario: the swap percent is the lowest allowed number.  Step: validate "1". Check that it does not throw.
    function validateSwapPercentTextOne(): void {
        validateSwapPercentText("1");
    }
    assert.doesNotThrow(validateSwapPercentTextOne);
});

test("test_validateSwapPercentText_accepts_100", () => {
    // Scenario: the swap percent is the highest allowed number.  Step: validate "100". Check that it does not throw.
    function validateSwapPercentTextOneHundred(): void {
        validateSwapPercentText("100");
    }
    assert.doesNotThrow(validateSwapPercentTextOneHundred);
});

test("test_validateSwapPercentText_rejects_abc", () => {
    // Scenario: the swap percent is not a number.  Step: validate "abc". Check that it throws the swap percent error.
    function validateSwapPercentTextAbc(): void {
        validateSwapPercentText("abc");
    }
    assert.throws(validateSwapPercentTextAbc, /CLAUDE_TMUX_SWAP_PERCENT/);
});

test("test_validateSwapPercentText_rejects_0", () => {
    // Scenario: the swap percent is too low.  Step: validate "0". Check that it throws.
    function validateSwapPercentTextZero(): void {
        validateSwapPercentText("0");
    }
    assert.throws(validateSwapPercentTextZero, /CLAUDE_TMUX_SWAP_PERCENT/);
});

test("test_validateSwapPercentText_rejects_101", () => {
    // Scenario: the swap percent is too high.  Step: validate "101". Check that it throws.
    function validateSwapPercentTextOneHundredOne(): void {
        validateSwapPercentText("101");
    }
    assert.throws(validateSwapPercentTextOneHundredOne, /CLAUDE_TMUX_SWAP_PERCENT/);
});

test("test_validateSwapPercentText_rejects_2_point_5", () => {
    // Scenario: the swap percent is not a whole number.  Step: validate "2.5". Check that it throws.
    function validateSwapPercentTextTwoPointFive(): void {
        validateSwapPercentText("2.5");
    }
    assert.throws(validateSwapPercentTextTwoPointFive, /CLAUDE_TMUX_SWAP_PERCENT/);
});

test("test_validateSwapPercentText_rejects_an_empty_value", () => {
    // Scenario: the swap percent is an empty text.  Step: validate "". Check that it throws the swap percent error.
    function validateSwapPercentTextEmpty(): void {
        validateSwapPercentText("");
    }
    assert.throws(validateSwapPercentTextEmpty, /CLAUDE_TMUX_SWAP_PERCENT/);
});
