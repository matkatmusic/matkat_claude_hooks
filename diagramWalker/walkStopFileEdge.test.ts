import { test } from "node:test";
import { strict as assert } from "node:assert";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { findNewestRunFile } from "../skills/clear-debt-ratchet/debtRunFiles.ts";
import { buildAgentDiagramText, buildListAndAgentDiagramText, buildPromptNote } from "./walkDiagramTestHelpers.ts";
import { createCallFolder } from "./walkCallTestHelpers.ts";
import { buildTwoAgentsDiagramText, createStopFileWalk, getRunFolder, getStopFilePath, listRunFolderNames, nextStopFileWalk, readStopFile, startStopFileWalk, stopFileExists } from "./walkStopFileTestHelpers.ts";

test("test_a_stop_inside_a_called_diagram_writes_one_file_in_the_run_folder_of_the_main_walk", { timeout: 60000 }, () => {
    const { folder, callerPath } = createCallFolder();
    const walk = { folder, diagramPath: callerPath, walkName: "calls" };
    const run = startStopFileWalk(walk, ["repoFolder=/r"]);
    assert.equal(run.status, 0, run.stderr);
    assert.ok(run.stdout.includes("B_INNER"));
    assert.ok(readStopFile(folder, "calls").includes("Inner work in /r"));
    const names = listRunFolderNames(folder);
    assert.deepEqual(names.filter((name) => name.endsWith("-stop.md")), ["calls-stop.md"]);
    assert.deepEqual(names.filter((name) => name.endsWith("-run.json")), ["calls-run.json"]);
});

test("test_two_walks_with_different_names_in_one_repo_write_two_files_that_do_not_mix", { timeout: 60000 }, () => {
    const firstWalk = createStopFileWalk(buildAgentDiagramText(buildPromptNote("First walk work")), "one");
    const otherDiagramPath = join(firstWalk.folder, "other.mmd");
    writeFileSync(otherDiagramPath, buildAgentDiagramText(buildPromptNote("Second walk work")));
    const secondWalk = { folder: firstWalk.folder, diagramPath: otherDiagramPath, walkName: "two" };
    startStopFileWalk(firstWalk, ["repoFolder=/r"]);
    startStopFileWalk(secondWalk, ["repoFolder=/r"]);
    const firstText = readStopFile(firstWalk.folder, "one");
    const secondText = readStopFile(firstWalk.folder, "two");
    assert.ok(firstText.includes("First walk work") && !firstText.includes("Second walk work"));
    assert.ok(secondText.includes("Second walk work") && !secondText.includes("First walk work"));
});

test("test_a_walk_name_with_a_space_and_a_dash_gives_a_stop_file_with_that_name", { timeout: 60000 }, () => {
    const walk = createStopFileWalk(buildAgentDiagramText(buildPromptNote("Work")), "my walk-1");
    const run = startStopFileWalk(walk, ["repoFolder=/r"]);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(stopFileExists(walk), true);
    assert.ok(run.stdout.includes(getStopFilePath(walk.folder, "my walk-1")));
});

test("test_backticks_quotes_and_line_breaks_of_a_saved_value_stay_unchanged_in_the_file", { timeout: 60000 }, () => {
    const walk = createStopFileWalk(buildListAndAgentDiagramText(undefined, "run: bun cat.ts tricky.txt<br/>limit: 5<br/>saves: items"));
    const trickyLines = ["back`tick and ```fence```", 'say "double" and \'single\'', "dollar $HOME and ${name} and {braces}", "\\backslash and tab\there"];
    writeFileSync(join(walk.folder, "tricky.txt"), trickyLines.join("\n"));
    const run = startStopFileWalk(walk);
    assert.equal(run.status, 0, run.stderr);
    assert.ok(readStopFile(walk.folder, walk.walkName).includes(`Got ${trickyLines.join("\n")}`));
});

test("test_the_name_of_the_stop_file_cannot_match_the_run_file_listing_of_the_debt_session_watcher", { timeout: 60000 }, () => {
    const walk = createStopFileWalk(buildAgentDiagramText(buildPromptNote("Work")));
    startStopFileWalk(walk, ["repoFolder=/r"]);
    const newestRunFile = findNewestRunFile(getRunFolder(walk.folder), 0);
    assert.equal(newestRunFile, join(getRunFolder(walk.folder), "test-run.json"));
});

test("test_a_failing_next_prints_the_error_and_keeps_the_stop_file_of_the_stop_before", { timeout: 60000 }, () => {
    const walk = createStopFileWalk(buildTwoAgentsDiagramText());
    startStopFileWalk(walk);
    const textBefore = readStopFile(walk.folder, walk.walkName);
    const run = nextStopFileWalk(walk, ["B_FIRST", "Yes"]);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /takes no choice/);
    assert.equal(readStopFile(walk.folder, walk.walkName), textBefore);
});

test("test_a_new_start_with_the_name_of_an_ended_walk_replaces_the_end_text_in_the_file", { timeout: 60000 }, () => {
    const walk = createStopFileWalk(buildAgentDiagramText(buildPromptNote("Work")));
    startStopFileWalk(walk, ["repoFolder=/r"]);
    nextStopFileWalk(walk, ["B_WORK"]);
    assert.ok(readStopFile(walk.folder, walk.walkName).includes("end: complete"));
    startStopFileWalk(walk, ["repoFolder=/r"]);
    const stopText = readStopFile(walk.folder, walk.walkName);
    assert.ok(stopText.includes("block: B_WORK"));
    assert.ok(!stopText.includes("end: complete"));
});
