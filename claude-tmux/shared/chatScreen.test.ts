import { test } from "node:test";
import { strict as assert } from "node:assert";
import { removeDimText, isInputBoxEmpty } from "./chatScreen.ts";

test("test_removeDimText_makes_an_input_box_with_only_a_dim_suggestion_empty", () => {
    // Scenario: a grey suggestion is not typed text.  Step 1: build a prompt line with a dim suggestion.
    const promptLine = "\x1b[39m❯\xa0\x1b[2mit still crashes: <paste error>\x1b[0m";
    // Step 2: remove the dim text.
    const screen = removeDimText(promptLine);
    // Step 3: the input box counts as empty.
    assert.equal(isInputBoxEmpty(screen), true);
});

test("test_removeDimText_keeps_typed_text_in_an_input_box", () => {
    // Scenario: typed text is not dim. Step 1: build a prompt line with normal text.
    const promptLine = "\x1b[39m❯\xa0fix the bug\x1b[0m";
    // Step 2: remove the dim text.
    const screen = removeDimText(promptLine);
    // Step 3: the input box does not count as empty.
    assert.equal(isInputBoxEmpty(screen), false);
});

test("test_removeDimText_keeps_normal_text_after_a_dim_run", () => {
    // Scenario: normal text after a dim run stays. Step 1: build a dim run, then normal text.
    const line = "\x1b[2mgrey words\x1b[0m normal words";
    // Step 2: remove the dim text.
    const screen = removeDimText(line);
    // Step 3: only the normal text is left.
    assert.equal(screen, " normal words");
});

test("test_removeDimText_leaves_no_escape_sequences", () => {
    // Scenario: the result is plain text.  Step 1: build a line with colour codes, a dim run, and bold.
    const line = "\x1b[38;5;81mfunction\x1b[39m \x1b[2m56\x1b[0m \x1b[1m\x1b[32mdone\x1b[0m";
    // Step 2: remove the dim text.
    const screen = removeDimText(line);
    // Step 3: no escape character is left.
    assert.equal(screen.includes("\x1b"), false);
});
