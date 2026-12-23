import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync } from "node:fs";
import { buildAgentDiagramText, buildCheckDiagramText, buildListAndAgentDiagramText, buildPromptNote } from "./walkDiagramTestHelpers.ts";
import { buildAskWithNoFitDiagramText, buildDisabledBeforeAgentDiagramText, buildManyLinesAgentDiagramText, buildManyLinesExitDiagramText, buildTwoAgentsDiagramText, createStopFileWalk, getRunFolder, getStopFilePath, nextStopFileWalk, readStopFile, showStopFileWalk, startStopFileWalk, stopFileExists } from "./walkStopFileTestHelpers.ts";

test("test_start_writes_the_full_stop_text_to_a_file_and_prints_only_the_path_and_the_block", { timeout: 60000 }, () => {
    const walk = createStopFileWalk(buildListAndAgentDiagramText(undefined, "run: bun lines.ts a b c<br/>limit: 5<br/>saves: items"));
    const run = startStopFileWalk(walk);
    assert.equal(run.status, 0, run.stderr);
    assert.ok(run.stdout.includes(getStopFilePath(walk.folder, walk.walkName)));
    assert.ok(run.stdout.includes("B_WORK"));
    assert.ok(!run.stdout.includes("Got a"));
    const stopText = readStopFile(walk.folder, walk.walkName);
    assert.ok(stopText.includes("Got a\nb\nc"));
    assert.match(stopText, new RegExp(`next command: bun --cwd=\\S+ \\S*walkDiagram.ts next ${walk.walkName} B_WORK`));
});

test("test_start_creates_the_run_folder_when_it_does_not_exist_yet", { timeout: 60000 }, () => {
    const walk = createStopFileWalk(buildAgentDiagramText(buildPromptNote("Work")));
    assert.equal(existsSync(getRunFolder(walk.folder)), false);
    const run = startStopFileWalk(walk, ["repoFolder=/r"]);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(stopFileExists(walk), true);
});

test("test_a_stop_text_of_one_line_goes_to_the_file", { timeout: 60000 }, () => {
    const walk = createStopFileWalk(buildAgentDiagramText(buildPromptNote("Work")));
    startStopFileWalk(walk, ["repoFolder=/r"]);
    const stopText = readStopFile(walk.folder, walk.walkName);
    assert.ok(stopText.includes("block: B_WORK"));
    assert.ok(stopText.includes("instruction:\nWork\n"));
});

test("test_a_stop_text_of_more_than_2000_lines_goes_to_the_file_in_full_and_the_printed_text_stays_short", { timeout: 120000 }, () => {
    const walk = createStopFileWalk(buildManyLinesAgentDiagramText(2500));
    const run = startStopFileWalk(walk);
    assert.equal(run.status, 0, run.stderr);
    const stopText = readStopFile(walk.folder, walk.walkName);
    assert.ok(stopText.split("\n").length > 2000);
    assert.ok(stopText.includes("line 1\n"));
    assert.ok(stopText.includes("line 2500\n"));
    assert.ok(run.stdout.length < 2000, `printed ${run.stdout.length} characters`);
    assert.ok(run.stdout.includes("B_WORK"));
});

test("test_two_stops_in_a_row_leave_only_the_second_stop_in_the_file", { timeout: 60000 }, () => {
    const walk = createStopFileWalk(buildTwoAgentsDiagramText());
    startStopFileWalk(walk);
    assert.ok(readStopFile(walk.folder, walk.walkName).includes("First instruction"));
    const run = nextStopFileWalk(walk, ["B_FIRST"]);
    assert.equal(run.status, 0, run.stderr);
    const stopText = readStopFile(walk.folder, walk.walkName);
    assert.ok(stopText.includes("Second instruction"));
    assert.ok(!stopText.includes("First instruction"));
    assert.ok(run.stdout.includes("B_SECOND"));
});

test("test_show_after_next_gives_the_same_file_content_and_prints_the_path_again", { timeout: 60000 }, () => {
    const walk = createStopFileWalk(buildTwoAgentsDiagramText());
    startStopFileWalk(walk);
    nextStopFileWalk(walk, ["B_FIRST"]);
    const textAfterNext = readStopFile(walk.folder, walk.walkName);
    const run = showStopFileWalk(walk);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readStopFile(walk.folder, walk.walkName), textAfterNext);
    assert.ok(run.stdout.includes(getStopFilePath(walk.folder, walk.walkName)));
    assert.ok(run.stdout.includes("B_SECOND"));
});

test("test_an_end_stop_with_a_long_result_goes_to_the_file_and_the_printed_text_names_the_end_block", { timeout: 120000 }, () => {
    const walk = createStopFileWalk(buildManyLinesExitDiagramText(2500));
    const run = startStopFileWalk(walk);
    assert.equal(run.status, 0, run.stderr);
    const stopText = readStopFile(walk.folder, walk.walkName);
    assert.ok(stopText.includes("end: complete"));
    assert.ok(stopText.includes("line 2500\n") || stopText.endsWith("line 2500"));
    assert.ok(run.stdout.includes("B_EXIT_COMPLETE"));
    assert.ok(run.stdout.includes(getStopFilePath(walk.folder, walk.walkName)));
    assert.ok(run.stdout.length < 2000, `printed ${run.stdout.length} characters`);
});

test("test_a_question_stop_prints_the_block_and_keeps_the_question_and_choices_in_the_file", { timeout: 60000 }, () => {
    const walk = createStopFileWalk(buildAskWithNoFitDiagramText());
    const run = startStopFileWalk(walk, ["repoFolder=/r"]);
    assert.equal(run.status, 0, run.stderr);
    assert.ok(run.stdout.includes("Q_ASK"));
    assert.ok(!run.stdout.includes("Is the fault in the code"));
    const stopText = readStopFile(walk.folder, walk.walkName);
    assert.ok(stopText.includes("Read /r. Is the fault in the code?"));
    assert.ok(stopText.includes("choices: Yes, No"));
});

test("test_the_lines_of_the_disabled_blocks_that_the_walk_passed_are_in_the_file_and_their_ids_are_printed", { timeout: 60000 }, () => {
    const walk = createStopFileWalk(buildDisabledBeforeAgentDiagramText());
    const run = startStopFileWalk(walk);
    assert.equal(run.status, 0, run.stderr);
    assert.ok(run.stdout.includes("B_DIS"));
    const stopText = readStopFile(walk.folder, walk.walkName);
    assert.ok(stopText.includes("B_DIS"));
    assert.ok(stopText.includes("Work after the disabled block"));
});

test("test_an_error_prints_as_before_and_writes_no_stop_file", { timeout: 60000 }, () => {
    const walk = createStopFileWalk(buildCheckDiagramText("run: bun fails.ts<br/>limit: 5<br/>saves: items", "items is empty"));
    const run = startStopFileWalk(walk, ["repoFolder=/r"]);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /exit code 3/);
    assert.equal(stopFileExists(walk), false);
});
