import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { isStartingWork, getNudgeText, getNoIdNote, getReason } from "./nudgeTaskList.ts";

function test_match_replies_that_announce_work_is_starting(): void {
    assert.ok(isStartingWork("There are 4 things to do here."));
    assert.ok(isStartingWork("Starting on the parser now."));
    assert.ok(isStartingWork("starting with the hook file"));
    assert.ok(isStartingWork("Registering the hook, then fanning out three subagents."));
}

function test_assert_ordinary_replies_are_ignored(): void {
    assert.ok(!isStartingWork("Done. Tests pass."));
    assert.ok(!isStartingWork("The build is starting up slowly."));
}

function test_match_whole_words_only(): void {
    assert.ok(!isStartingWork("I am restarting once the cache clears."));
    assert.ok(!isStartingWork("The things to doctor are listed."));
    assert.ok(isStartingWork("Okay, starting on it."));
}

function test_assert_phrases_inside_quotes_or_backticks_are_ignored(): void {
    assert.ok(!isStartingWork('The phrase "starting with" is a trigger word.'));
    assert.ok(!isStartingWork("The phrase `starting with` is a trigger word."));
    assert.ok(!isStartingWork("The phrase “starting with” is a trigger word."));
    assert.ok(isStartingWork('He said "hello". Starting with the parser.'));
}

function executeHook(input: object, taskListId = "test"): string {
    const result = spawnSync("bun", [new URL("./nudgeTaskList.ts", import.meta.url).pathname], {
        input: JSON.stringify(input),
        encoding: "utf8",
        env: { ...process.env, CLAUDE_CODE_TASK_LIST_ID: taskListId },
    });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
}

function test_block_the_first_stop_and_let_the_second_stop_pass(): void {
    const message = "Starting on the parser now.";
    assert.ok(executeHook({ last_assistant_message: message }).includes('"block"'));
    assert.equal(executeHook({ last_assistant_message: message, stop_hook_active: true }), "");
}

function test_add_the_note_and_setup_help_only_when_the_id_check_gives_a_message(): void {
    assert.equal(getReason(""), getNudgeText());
    assert.ok(getReason("help").startsWith(getNudgeText() + getNoIdNote()));
    assert.ok(getReason("help").endsWith("\nhelp"));
}

function test_assert_a_bad_id_value_gets_the_note_and_setup_help(): void {
    const output = JSON.parse(executeHook({ last_assistant_message: "Starting on the parser now." }, "../tasks"));
    assert.ok(output.reason.includes(getNoIdNote()));
}

function main(): void {
    test("matches replies that announce work is starting", test_match_replies_that_announce_work_is_starting);
    test("ignores ordinary replies", test_assert_ordinary_replies_are_ignored);
    test("matches whole words only", test_match_whole_words_only);
    test("ignores phrases inside quotes or backticks", test_assert_phrases_inside_quotes_or_backticks_are_ignored);
    test("blocks the first stop and lets the second stop pass", test_block_the_first_stop_and_let_the_second_stop_pass);
    test("adds the note and setup help only when the id check gives a message", test_add_the_note_and_setup_help_only_when_the_id_check_gives_a_message);
    test("a bad id value gets the note and setup help", test_assert_a_bad_id_value_gets_the_note_and_setup_help);
}

if (import.meta.main) {
    main();
}
