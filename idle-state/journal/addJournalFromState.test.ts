import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildJournalAdditions } from "./addJournalFromState.ts";
import { buildMarkedAdditions } from "./addJournalFromStateTestHelpers.ts";
import { buildAdditions, createLocalLine, createPermissionsCommandText, createTimestamp, createTitleLine, createTwoDateLog, createTypedPromptLine, getSessionId } from "./journalTestHelpers.ts";

test("test_chat_name_skips_a_command_prompt", () => {
    const lines = [createLocalLine(createPermissionsCommandText()), createTypedPromptLine(createTimestamp(1, 9, 5), "one two three four five six seven")];
    const additions = buildAdditions(lines, ["one two"]);
    assert.equal(additions[0]!.session.sessionName, "one two three four five six");
});

test("test_chat_with_only_command_prompts_is_named_by_its_id", () => {
    const additions = buildAdditions([createLocalLine(createPermissionsCommandText())], ["<command-message>permissions</command-message>"]);
    assert.equal(additions[0]!.session.sessionName, "chat abcdef12");
});

test("test_custom_title_stays_with_a_command_first", () => {
    const lines = [createTitleLine("my chat"), createLocalLine(createPermissionsCommandText())];
    const additions = buildAdditions(lines, ["<command-message>permissions</command-message>"]);
    assert.equal(additions[0]!.session.sessionName, "my chat");
});

test("test_not_verified_mark_reaches_the_journal_item", () => {
    const item = buildMarkedAdditions()[0]!.session.items[0]!;
    assert.equal((item as { notVerified?: string }).notVerified, "no commit with this hash");
});

test("test_round_count_does_not_reach_the_journal", () => {
    assert.doesNotMatch(JSON.stringify(buildMarkedAdditions()), /proofCorrectionRounds/);
});

test("test_chat_without_a_name_is_named_by_its_first_prompt", () => {
    // the log has no custom title line
    const lines = [createTypedPromptLine(createTimestamp(1, 9, 0), "please  fix the login page now today")];
    const additions = buildAdditions(lines, ["please fix the"]);
    // the name is the first 6 words of the first prompt
    assert.equal(additions[0]!.session.sessionName, "please fix the login page now");
});

test("test_missing_journal_key_throws", () => {
    function buildWithoutJournalKey(): void {
        buildJournalAdditions({ sessionId: getSessionId() }, "");
    }
    assert.throws(buildWithoutJournalKey, /journal/);
});

test("test_empty_journal_gives_no_additions", () => {
    assert.deepEqual(buildAdditions([], []), []);
});

test("test_addition_holds_the_chat_facts_and_the_entry_fields", () => {
    // the chat was renamed once: the newest name counts
    const prompt = createTypedPromptLine(createTimestamp(1, 9, 0), "start the work");
    const lines = [createTitleLine("old name"), prompt, createTitleLine("new name")];
    const additions = buildAdditions(lines, ["start the work"]);
    const item = { time: "09:00", sentence: "Did a thing.", kind: "work", proof: "abc1234" };
    const session = { sessionId: getSessionId(), sessionName: "new name", startTime: "09:00", items: [item] };
    assert.deepEqual(additions, [{ date: "2030-01-01", session }]);
});

test("test_chat_across_midnight_gives_one_addition_for_each_date", () => {
    const additions = buildAdditions(createTwoDateLog(), ["late work", "early work"]);
    assert.equal(additions.length, 2);
    assert.equal(additions[0]!.date, "2030-01-01");
    assert.equal(additions[1]!.date, "2030-01-02");
});

test("test_start_time_is_the_first_log_line_of_the_date", () => {
    // an answer line at 00:05 comes before the first prompt of the second date
    const lines = [
        createTitleLine("my chat"),
        createTypedPromptLine(createTimestamp(1, 23, 50), "late work"),
        { type: "assistant", timestamp: createTimestamp(2, 0, 5) },
        createTypedPromptLine(createTimestamp(2, 0, 20), "early work"),
    ];
    const additions = buildAdditions(lines, ["early work"]);
    assert.equal(additions[0]!.session.startTime, "00:05");
});
