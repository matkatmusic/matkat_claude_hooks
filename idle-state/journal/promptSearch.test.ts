import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildAdditions, createTimestamp, createTypedPromptLine, getFirstItemTime } from "./journalTestHelpers.ts";

function assertLaterEntrySearchesForward(): void {
    // two prompts hold the same words; an entry between them moves the search forward
    const lines = [
        createTypedPromptLine(createTimestamp(1, 9, 0), "run it again"),
        createTypedPromptLine(createTimestamp(1, 10, 0), "now change the color"),
        createTypedPromptLine(createTimestamp(1, 11, 0), "run it again"),
    ];
    const additions = buildAdditions(lines, ["now change the color", "run it again"]);
    // the second entry gets the later prompt
    assert.equal(additions[0]!.session.items[1]!.time, "11:00");
}

function assertTwoEntriesWithOnePromptStartShareTheFirstMatch(): void {
    // two prompts hold the same words; both entries name them
    const lines = [
        createTypedPromptLine(createTimestamp(1, 10, 23), "split the papercuts log"),
        createTypedPromptLine(createTimestamp(1, 10, 25), "split the papercuts log"),
    ];
    const additions = buildAdditions(lines, ["split the papercuts log", "split the papercuts log"]);
    const items = additions[0]!.session.items;
    // both entries get the time of the first prompt
    assert.equal(items[0]!.time, "10:23");
    assert.equal(items[1]!.time, "10:23");
}

function createThreePromptLog(): object[] {
    return [
        createTypedPromptLine(createTimestamp(1, 9, 0), "add the button"),
        createTypedPromptLine(createTimestamp(1, 10, 0), "change the color"),
        createTypedPromptLine(createTimestamp(1, 11, 0), "write the notes"),
    ];
}

function assertEntryWithAnEarlierPromptGetsItsTime(): void {
    // the second entry names a prompt before the prompt of the first entry
    const additions = buildAdditions(createThreePromptLog(), ["change the color", "add the button"]);
    assert.equal(additions[0]!.session.items[1]!.time, "09:00");
}

function assertEntryAfterABackwardMatchGetsTheLaterPrompt(): void {
    // the second entry goes back; the third entry names a later prompt
    const additions = buildAdditions(createThreePromptLog(), ["change the color", "add the button", "write the notes"]);
    assert.equal(additions[0]!.session.items[2]!.time, "11:00");
}

function createQuotePrompt(timestamp: string): object {
    return createTypedPromptLine(timestamp, "<!-- attach -->\n> quoted text\n\nThis assumption is wrong.");
}

function assertPromptWithAQuoteFirstIsMatched(): void {
    // the wanted words are after a quote block
    const lines = [createTypedPromptLine(createTimestamp(1, 9, 0), "hello"), createQuotePrompt(createTimestamp(1, 9, 30))];
    assert.equal(getFirstItemTime(lines, "This assumption is wrong."), "09:30");
}

function assertEntryWithAnEarlierQuotePromptGetsItsTime(): void {
    // the second entry names a quote prompt before the prompt of the first entry
    const lines = [createQuotePrompt(createTimestamp(1, 9, 0)), createTypedPromptLine(createTimestamp(1, 10, 0), "change the color")];
    const additions = buildAdditions(lines, ["change the color", "This assumption is wrong."]);
    assert.equal(additions[0]!.session.items[1]!.time, "09:00");
}

function assertLaterQuotePromptWinsOverAnEarlierOne(): void {
    // two quote prompts hold the wanted words; an entry between them moves the search forward
    const lines = [
        createQuotePrompt(createTimestamp(1, 9, 0)),
        createTypedPromptLine(createTimestamp(1, 10, 0), "change the color"),
        createQuotePrompt(createTimestamp(1, 11, 0)),
    ];
    const additions = buildAdditions(lines, ["change the color", "This assumption is wrong."]);
    assert.equal(additions[0]!.session.items[1]!.time, "11:00");
}

function assertPromptThatStartsWithTheWordsWins(): void {
    // an earlier prompt only includes the words; a later prompt starts with them
    const lines = [
        createQuotePrompt(createTimestamp(1, 9, 0)),
        createTypedPromptLine(createTimestamp(1, 10, 0), "This assumption is wrong. Fix it."),
    ];
    assert.equal(getFirstItemTime(lines, "This assumption is wrong."), "10:00");
}

function assertEntryWithoutAMatchingPromptThrows(): void {
    const lines = [createTypedPromptLine(createTimestamp(1, 9, 0), "hello there")];
    function buildWithUnknownStart(): void {
        buildAdditions(lines, ["no such prompt"]);
    }
    assert.throws(buildWithUnknownStart, /no such prompt/);
}

function assertLogWithoutPromptsStillThrows(): void {
    function buildTheAdditions(): void {
        buildAdditions([], ["hello"]);
    }
    assert.throws(buildTheAdditions, /no prompt in the chat log/);
}

test("test_log_without_prompts_still_throws", assertLogWithoutPromptsStillThrows);
test("test_later_entry_searches_forward", assertLaterEntrySearchesForward);
test("test_two_entries_with_one_prompt_start_share_the_first_match", assertTwoEntriesWithOnePromptStartShareTheFirstMatch);
test("test_entry_with_an_earlier_prompt_gets_its_time", assertEntryWithAnEarlierPromptGetsItsTime);
test("test_entry_after_a_backward_match_gets_the_later_prompt", assertEntryAfterABackwardMatchGetsTheLaterPrompt);
test("test_prompt_with_a_quote_first_is_matched", assertPromptWithAQuoteFirstIsMatched);
test("test_entry_with_an_earlier_quote_prompt_gets_its_time", assertEntryWithAnEarlierQuotePromptGetsItsTime);
test("test_later_quote_prompt_wins_over_an_earlier_one", assertLaterQuotePromptWinsOverAnEarlierOne);
test("test_prompt_that_starts_with_the_words_wins", assertPromptThatStartsWithTheWordsWins);
test("test_entry_without_a_matching_prompt_throws", assertEntryWithoutAMatchingPromptThrows);
