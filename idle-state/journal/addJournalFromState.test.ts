import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildJournalAdditions } from "./addJournalFromState.ts";
import { buildAdditions, buildLogText, createEntry, createLocalLine, createPermissionsCommandText, createTimestamp, createTitleLine, createTwoDateLog, createTypedPromptLine, getSessionId } from "./journalTestHelpers.ts";
import type { JournalAddition } from "./journalTypes.ts";

function assertChatWithoutANameIsNamedByItsFirstPrompt(): void {
    // the log has no custom title line
    const lines = [createTypedPromptLine(createTimestamp(1, 9, 0), "please  fix the login page now today")];
    const additions = buildAdditions(lines, ["please fix the"]);
    // the name is the first 6 words of the first prompt
    assert.equal(additions[0]!.session.sessionName, "please fix the login page now");
}

function assertMissingJournalKeyThrows(): void {
    function buildWithoutJournalKey(): void {
        buildJournalAdditions({ sessionId: getSessionId() }, "");
    }
    assert.throws(buildWithoutJournalKey, /journal/);
}

function assertEmptyJournalGivesNoAdditions(): void {
    assert.deepEqual(buildAdditions([], []), []);
}

function assertAdditionHoldsTheChatFactsAndTheEntryFields(): void {
    // the chat was renamed once: the newest name counts
    const prompt = createTypedPromptLine(createTimestamp(1, 9, 0), "start the work");
    const lines = [createTitleLine("old name"), prompt, createTitleLine("new name")];
    const additions = buildAdditions(lines, ["start the work"]);
    const item = { time: "09:00", sentence: "Did a thing.", kind: "work", proof: "abc1234" };
    const session = { sessionId: getSessionId(), sessionName: "new name", startTime: "09:00", items: [item] };
    assert.deepEqual(additions, [{ date: "2030-01-01", session }]);
}

function assertChatAcrossMidnightGivesOneAdditionForEachDate(): void {
    const additions = buildAdditions(createTwoDateLog(), ["late work", "early work"]);
    assert.equal(additions.length, 2);
    assert.equal(additions[0]!.date, "2030-01-01");
    assert.equal(additions[1]!.date, "2030-01-02");
}

function assertStartTimeIsTheFirstLogLineOfTheDate(): void {
    // an answer line at 00:05 comes before the first prompt of the second date
    const lines = [
        createTitleLine("my chat"),
        createTypedPromptLine(createTimestamp(1, 23, 50), "late work"),
        { type: "assistant", timestamp: createTimestamp(2, 0, 5) },
        createTypedPromptLine(createTimestamp(2, 0, 20), "early work"),
    ];
    const additions = buildAdditions(lines, ["early work"]);
    assert.equal(additions[0]!.session.startTime, "00:05");
}

function assertChatNameSkipsACommandPrompt(): void {
    const lines = [createLocalLine(createPermissionsCommandText()), createTypedPromptLine(createTimestamp(1, 9, 5), "one two three four five six seven")];
    const additions = buildAdditions(lines, ["one two"]);
    assert.equal(additions[0]!.session.sessionName, "one two three four five six");
}

function assertChatWithOnlyCommandPromptsIsNamedByItsId(): void {
    const additions = buildAdditions([createLocalLine(createPermissionsCommandText())], ["<command-message>permissions</command-message>"]);
    assert.equal(additions[0]!.session.sessionName, "chat abcdef12");
}

function assertCustomTitleStaysWithACommandFirst(): void {
    const lines = [createTitleLine("my chat"), createLocalLine(createPermissionsCommandText())];
    const additions = buildAdditions(lines, ["<command-message>permissions</command-message>"]);
    assert.equal(additions[0]!.session.sessionName, "my chat");
}

test("test_chat_name_skips_a_command_prompt", assertChatNameSkipsACommandPrompt);
test("test_chat_with_only_command_prompts_is_named_by_its_id", assertChatWithOnlyCommandPromptsIsNamedByItsId);
test("test_custom_title_stays_with_a_command_first", assertCustomTitleStaysWithACommandFirst);
function buildMarkedAdditions(): JournalAddition[] {
    const entry = { ...createEntry("late work"), notVerified: "no commit with this hash" };
    const state = { sessionId: getSessionId(), journal: [entry], proofCorrectionRounds: 2 };
    return buildJournalAdditions(state, buildLogText(createTwoDateLog()));
}

function assertTheNotVerifiedMarkReachesTheJournalItem(): void {
    const item = buildMarkedAdditions()[0]!.session.items[0]!;
    assert.equal((item as { notVerified?: string }).notVerified, "no commit with this hash");
}

function assertTheRoundCountDoesNotReachTheJournal(): void {
    assert.doesNotMatch(JSON.stringify(buildMarkedAdditions()), /proofCorrectionRounds/);
}

test("test_not_verified_mark_reaches_the_journal_item", assertTheNotVerifiedMarkReachesTheJournalItem);
test("test_round_count_does_not_reach_the_journal", assertTheRoundCountDoesNotReachTheJournal);
test("test_chat_without_a_name_is_named_by_its_first_prompt", assertChatWithoutANameIsNamedByItsFirstPrompt);
test("test_missing_journal_key_throws", assertMissingJournalKeyThrows);
test("test_empty_journal_gives_no_additions", assertEmptyJournalGivesNoAdditions);
test("test_addition_holds_the_chat_facts_and_the_entry_fields", assertAdditionHoldsTheChatFactsAndTheEntryFields);
test("test_chat_across_midnight_gives_one_addition_for_each_date", assertChatAcrossMidnightGivesOneAdditionForEachDate);
test("test_start_time_is_the_first_log_line_of_the_date", assertStartTimeIsTheFirstLogLineOfTheDate);
