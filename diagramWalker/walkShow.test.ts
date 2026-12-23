import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync, writeFileSync } from "node:fs";
import { createCallFolder } from "./walkCallTestHelpers.ts";
import { buildAgentDiagramText, buildPromptNote, createWalkFolder,executeWalker, getTestRunPath } from "./walkDiagramTestHelpers.ts";
import { readRunFile } from "./walkState.ts";

test("test_show_prints_the_same_stop_as_start_and_keeps_the_run_file", { timeout: 60000 }, () => {
    // A walk starts and stops at the agent block.
    const { diagramPath, runPath, folder, walkName } = createWalkFolder(buildAgentDiagramText(buildPromptNote("Fix {repoFolder}")));
    const started = executeWalker(["start", diagramPath, walkName, `repoFolder=${folder}`], folder);
    const before = readFileSync(runPath, "utf8");
    // Show prints the same text, and the run file has the same bytes.
    const shown = executeWalker(["show", walkName], folder);
    assert.equal(shown.status, 0, shown.stderr);
    assert.equal(shown.stdout, started.stdout);
    assert.equal(readFileSync(runPath, "utf8"), before);
});

test("test_show_on_an_ended_walk_prints_the_end_stop_again", { timeout: 60000 }, () => {
    // A walk goes to its exit block.
    const { diagramPath, folder, walkName } = createWalkFolder(buildAgentDiagramText(buildPromptNote("Fix")));
    executeWalker(["start", diagramPath, walkName, `repoFolder=${folder}`], folder);
    const ended = executeWalker(["next", walkName, "B_WORK"], folder);
    // Show prints the end stop again.
    const shown = executeWalker(["show", walkName], folder);
    assert.equal(shown.status, 0, shown.stderr);
    assert.equal(shown.stdout, ended.stdout);
});

test("test_show_inside_a_call_prints_the_stop_of_the_called_diagram", { timeout: 120000 }, () => {
    // The walk stops inside the called diagram.
    const { folder, callerPath } = createCallFolder();
    const started = executeWalker(["start", callerPath, "walk", `repoFolder=${folder}`], folder);
    assert.match(started.stdout, /block: B_INNER/);
    // Show prints the stop of the called diagram.
    const shown = executeWalker(["show", "walk"], folder);
    assert.equal(shown.status, 0, shown.stderr);
    assert.equal(shown.stdout, started.stdout);
});

test("test_show_from_another_session_does_not_change_the_owner_in_the_run_file", { timeout: 60000 }, () => {
    // The walk starts in session one.
    const { diagramPath, folder, walkName } = createWalkFolder(buildAgentDiagramText(buildPromptNote("Fix")));
    executeWalker(["start", diagramPath, walkName, `repoFolder=${folder}`], folder, "session-one");
    // Session two runs show: the owner stays session one.
    const shown = executeWalker(["show", walkName], folder, "session-two");
    assert.equal(shown.status, 0, shown.stderr);
    assert.equal(readRunFile(getTestRunPath(folder, walkName))[0].sessionId, "session-one");
});

test("test_show_for_a_name_with_no_run_file_fails", { timeout: 60000 }, () => {
    const { folder } = createWalkFolder(buildAgentDiagramText(buildPromptNote("Fix")));
    const run = executeWalker(["show", "no-such-walk"], folder);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /no-such-walk-run\.json/);
});

test("test_show_fails_for_a_diagram_that_broke_a_grammar_rule_after_start_and_keeps_the_run_file", { timeout: 60000 }, () => {
    // The walk starts. Then the diagram loses a limit: line.
    const { diagramPath, runPath, folder, walkName } = createWalkFolder(buildAgentDiagramText(buildPromptNote("Fix")));
    executeWalker(["start", diagramPath, walkName, `repoFolder=${folder}`], folder);
    const before = readFileSync(runPath, "utf8");
    writeFileSync(diagramPath, readFileSync(diagramPath, "utf8").replace("<br/>limit: 5", ""));
    const run = executeWalker(["show", walkName], folder);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /the run: line needs a limit: line/);
    assert.equal(readFileSync(runPath, "utf8"), before);
});
