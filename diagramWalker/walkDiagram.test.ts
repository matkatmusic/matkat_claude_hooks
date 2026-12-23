import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createCallFolder } from "./walkCallTestHelpers.ts";
import { buildAgentDiagramText, buildAgentSavesDiagramText, buildDiagramText, buildListAndAgentDiagramText, buildNoFitDiagramText, buildPromptNote, createGitFolder, createSubmoduleFolders, createWalkFolder, executeWalker, executeWalkerRaw, getNoopRunNote, getTestRunPath } from "./walkDiagramTestHelpers.ts";
import { readRunFile } from "./walkState.ts";

test("test_start_stops_at_the_agent_block_and_prints_absolute_paths_from_another_folder", { timeout: 60000 }, () => {
    const { diagramPath, walkName } = createWalkFolder(buildAgentDiagramText(buildPromptNote("Fix {repoFolder}")));
    const otherFolder = createGitFolder();
    const run = executeWalker(["start", diagramPath, walkName, "repoFolder=/some repo"], otherFolder);
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, /block: B_WORK/);
    assert.match(run.stdout, /Fix \/some repo/);
    assert.match(run.stdout, new RegExp(`next command: bun --cwd=\\S+ \\S*walkDiagram.ts next ${walkName} B_WORK`));
});

test("test_start_runs_the_commands_in_the_folder_of_the_diagram_from_any_start_folder", { timeout: 60000 }, () => {
    const diagramText = buildListAndAgentDiagramText(undefined, "run: bun lines.ts probe<br/>limit: 60<br/>saves: items");
    const { diagramPath, runPath, folder, walkName } = createWalkFolder(diagramText);
    const subFolder = join(folder, "sub");
    mkdirSync(subFolder);
    const run = executeWalker(["start", diagramPath, walkName], subFolder);
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, /Got probe/);
    assert.deepEqual(readRunFile(runPath)[0].savedValues, { items: ["probe"] });
});

test("test_start_and_next_walk_to_the_exit_and_next_after_the_exit_fails", { timeout: 60000 }, () => {
    const { diagramPath, folder, walkName } = createWalkFolder(buildAgentDiagramText(buildPromptNote("Fix")));
    executeWalker(["start", diagramPath, walkName, `repoFolder=${folder}`], folder);
    const ended = executeWalker(["next", walkName, "B_WORK"], folder);
    assert.match(ended.stdout, /end: complete\nblock: B_EXIT_COMPLETE\nresult: Done in /);
    const after = executeWalker(["next", walkName, "B_EXIT_COMPLETE"], folder);
    assert.notEqual(after.status, 0);
    assert.match(after.stderr, /already ended/);
});

test("test_next_with_a_block_that_is_not_the_current_block_fails_and_keeps_the_run_file", { timeout: 60000 }, () => {
    const { diagramPath, runPath, folder, walkName } = createWalkFolder(buildAgentDiagramText(buildPromptNote("Fix")));
    executeWalker(["start", diagramPath, walkName, `repoFolder=${folder}`], folder);
    const before = readFileSync(runPath, "utf8");
    const run = executeWalker(["next", walkName, "B_START"], folder);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /current block is B_WORK/);
    assert.equal(readFileSync(runPath, "utf8"), before);
});

test("test_next_with_a_choice_that_the_diagram_does_not_have_fails_and_keeps_the_run_file", { timeout: 60000 }, () => {
    const { diagramPath, runPath, folder, walkName } = createWalkFolder(buildNoFitDiagramText());
    executeWalker(["start", diagramPath, walkName, `repoFolder=${folder}`], folder);
    const before = readFileSync(runPath, "utf8");
    const run = executeWalker(["next", walkName, "Q_ASK", "Maybe"], folder);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /allowed choices: Yes, No, None of these fit/);
    assert.equal(readFileSync(runPath, "utf8"), before);
});

test("test_start_fails_and_writes_no_run_file_for_a_command_that_exits_with_a_code_that_is_not_0", { timeout: 60000 }, () => {
    const blocks = [
        { id: "B_START", className: "Enter", label: "Start" },
        { id: "B_LIST", className: "Command", label: "List", note: "run: bun fails.ts<br/>limit: 5" },
        { id: "B_EXIT_COMPLETE", className: "Exit-complete", label: "Done", note: "result: x" },
    ];
    const { diagramPath, runPath, folder, walkName } = createWalkFolder(buildDiagramText(blocks, [["B_START", "B_LIST"], ["B_LIST", "B_EXIT_COMPLETE"]]));
    const run = executeWalker(["start", diagramPath, walkName], folder);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /exit code 3[\s\S]*error text/);
    assert.equal(existsSync(runPath), false);
});

test("test_start_fails_for_a_needs_name_that_has_no_value", { timeout: 60000 }, () => {
    const { diagramPath, runPath, folder, walkName } = createWalkFolder(buildAgentDiagramText(buildPromptNote("Fix")));
    const run = executeWalker(["start", diagramPath, walkName], folder);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /missing value for repoFolder/);
    assert.equal(existsSync(runPath), false);
});

test("test_start_gives_a_saved_value_with_a_space_in_the_path_to_a_command", { timeout: 60000 }, () => {
    const diagramText = buildListAndAgentDiagramText("needs: repoFolder", "run: bun lines.ts {repoFolder}<br/>limit: 5<br/>saves: items");
    const { diagramPath, runPath, folder, walkName } = createWalkFolder(diagramText);
    const spacedFolder = join(folder, "a b");
    mkdirSync(spacedFolder);
    executeWalker(["start", diagramPath, walkName, `repoFolder=${spacedFolder}`], folder);
    assert.deepEqual(readRunFile(runPath)[0].savedValues.items, [spacedFolder]);
});

test("test_start_from_a_subfolder_writes_the_run_file_into_the_project_root_folder", { timeout: 60000 }, () => {
    // A git folder holds a diagram, and the walker starts in a folder inside it.
    const { diagramPath, runPath, folder, walkName } = createWalkFolder(buildAgentDiagramText(buildPromptNote("Fix")));
    const subFolder = join(folder, "deep", "deeper");
    mkdirSync(subFolder, { recursive: true });
    // Start the walk from the subfolder.
    const run = executeWalker(["start", diagramPath, walkName, `repoFolder=${folder}`], subFolder);
    assert.equal(run.status, 0, run.stderr);
    // The run file is in the project root folder, not in the subfolder.
    assert.equal(existsSync(runPath), true);
    assert.equal(existsSync(join(subFolder, ".claude_hooks")), false);
});

test("test_start_from_inside_a_submodule_writes_the_run_file_into_the_superproject_folder", { timeout: 60000 }, () => {
    // A repository holds a submodule, and the walker starts inside the submodule.
    const { superFolder, submoduleFolder } = createSubmoduleFolders();
    const { diagramPath, walkName } = createWalkFolder(buildAgentDiagramText(buildPromptNote("Fix")));
    const run = executeWalker(["start", diagramPath, walkName, `repoFolder=${superFolder}`], submoduleFolder);
    assert.equal(run.status, 0, run.stderr);
    // The run file is in the superproject folder, not in the submodule folder.
    assert.equal(existsSync(join(superFolder, ".claude_hooks", "diagramWalker", `${walkName}-run.json`)), true);
    assert.equal(existsSync(join(submoduleFolder, ".claude_hooks")), false);
});

test("test_start_stores_the_session_id_and_is_ended_false_in_the_first_state", { timeout: 60000 }, () => {
    // Start a walk with a known session id.
    const { diagramPath, runPath, folder, walkName } = createWalkFolder(buildAgentDiagramText(buildPromptNote("Fix")));
    executeWalker(["start", diagramPath, walkName, `repoFolder=${folder}`], folder, "session-one");
    // The run file holds that session id and is not ended.
    const firstState = readRunFile(runPath)[0];
    assert.deepEqual([firstState.sessionId, firstState.isEnded], ["session-one", false]);
});

test("test_next_updates_the_session_id_to_the_current_environment_value", { timeout: 60000 }, () => {
    // Start a walk in session one.
    const { diagramPath, runPath, folder, walkName } = createWalkFolder(buildNoFitDiagramText());
    executeWalker(["start", diagramPath, walkName, `repoFolder=${folder}`], folder, "session-one");
    // Run next in session two: the run file now names session two.
    const run = executeWalker(["next", walkName, "Q_ASK", "Yes"], folder, "session-two");
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readRunFile(runPath)[0].sessionId, "session-two");
});

test("test_the_exit_stop_sets_is_ended_to_true", { timeout: 60000 }, () => {
    // Start a walk that stops at an agent block.
    const { diagramPath, runPath, folder, walkName } = createWalkFolder(buildAgentDiagramText(buildPromptNote("Fix")));
    executeWalker(["start", diagramPath, walkName, `repoFolder=${folder}`], folder);
    assert.equal(readRunFile(runPath)[0].isEnded, false);
    // Finish the agent block: the walk reaches the exit block.
    const run = executeWalker(["next", walkName, "B_WORK"], folder);
    assert.equal(run.status, 0, run.stderr);
    // The run file is ended.
    assert.equal(readRunFile(runPath)[0].isEnded, true);
});

test("test_start_fails_when_the_session_id_variable_is_missing", { timeout: 60000 }, () => {
    // Start a walk with no CLAUDE_CODE_SESSION_ID in the environment.
    const { diagramPath, runPath, folder, walkName } = createWalkFolder(buildAgentDiagramText(buildPromptNote("Fix")));
    const run = executeWalker(["start", diagramPath, walkName, `repoFolder=${folder}`], folder, null);
    // The walker fails with the variable name and writes no run file.
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /CLAUDE_CODE_SESSION_ID/);
    assert.equal(existsSync(runPath), false);
});

test("test_start_with_a_name_whose_run_file_has_not_ended_fails_and_keeps_the_run_file", { timeout: 60000 }, () => {
    // A walk is started and not ended.
    const { diagramPath, runPath, folder, walkName } = createWalkFolder(buildAgentDiagramText(buildPromptNote("Fix")));
    executeWalker(["start", diagramPath, walkName, `repoFolder=${folder}`], folder);
    const before = readFileSync(runPath, "utf8");
    // A second start with the same name fails, and the run file is the same.
    const run = executeWalker(["start", diagramPath, walkName, `repoFolder=${folder}`], folder);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /has not ended/);
    assert.equal(readFileSync(runPath, "utf8"), before);
});

test("test_start_with_a_name_whose_run_file_has_ended_overwrites_the_run_file", { timeout: 60000 }, () => {
    // A walk is started and ended.
    const { diagramPath, runPath, folder, walkName } = createWalkFolder(buildAgentDiagramText(buildPromptNote("Fix")));
    executeWalker(["start", diagramPath, walkName, `repoFolder=${folder}`], folder);
    executeWalker(["next", walkName, "B_WORK"], folder);
    assert.equal(readRunFile(runPath)[0].isEnded, true);
    // A second start with the same name works, and the new run file is not ended.
    const run = executeWalker(["start", diagramPath, walkName, `repoFolder=${folder}`], folder);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readRunFile(runPath)[0].isEnded, false);
});

test("test_start_fails_for_a_diagram_that_breaks_a_grammar_rule_and_writes_no_run_file", { timeout: 60000 }, () => {
    // The Command block has no limit: line.
    const blocks = [
        { id: "B_START", className: "Enter", label: "Start" },
        { id: "B_LIST", className: "Command", label: "List", note: "run: bun lines.ts" },
        { id: "B_EXIT_COMPLETE", className: "Exit-complete", label: "Done", note: "result: x" },
    ];
    const { diagramPath, runPath, folder, walkName } = createWalkFolder(buildDiagramText(blocks, [["B_START", "B_LIST"], ["B_LIST", "B_EXIT_COMPLETE"]]));
    const run = executeWalker(["start", diagramPath, walkName], folder);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /B_LIST: the run: line needs a limit: line/);
    assert.equal(existsSync(runPath), false);
});

test("test_next_fails_for_a_diagram_that_broke_a_grammar_rule_after_start_and_keeps_the_run_file", { timeout: 60000 }, () => {
    // A walk is started. Then the diagram changes: the exit block loses its result: line.
    const { diagramPath, runPath, folder, walkName } = createWalkFolder(buildAgentDiagramText(buildPromptNote("Fix")));
    executeWalker(["start", diagramPath, walkName, `repoFolder=${folder}`], folder);
    const before = readFileSync(runPath, "utf8");
    writeFileSync(diagramPath, readFileSync(diagramPath, "utf8").replace("result: Done in {repoFolder}", ""));
    // The next command fails with the problem, and the run file is the same.
    const run = executeWalker(["next", walkName, "B_WORK"], folder);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /B_EXIT_COMPLETE: the class Exit-complete needs a result: line/);
    assert.equal(readFileSync(runPath, "utf8"), before);
});

test("test_next_fails_when_the_current_block_is_gone_from_the_diagram_and_keeps_the_run_file", { timeout: 60000 }, () => {
    // A walk is started. Then the diagram changes: B_WORK has a new name.
    const { diagramPath, runPath, folder, walkName } = createWalkFolder(buildAgentDiagramText(buildPromptNote("Fix")));
    executeWalker(["start", diagramPath, walkName, `repoFolder=${folder}`], folder);
    const before = readFileSync(runPath, "utf8");
    writeFileSync(diagramPath, readFileSync(diagramPath, "utf8").replaceAll("B_WORK", "B_LABOR"));
    const run = executeWalker(["next", walkName, "B_WORK"], folder);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /no longer has the current block B_WORK/);
    assert.equal(readFileSync(runPath, "utf8"), before);
});

test("test_next_fails_when_the_changed_diagram_needs_a_saved_value_that_has_no_value", { timeout: 60000 }, () => {
    // A walk is started. Then the diagram changes: the Enter block needs one more value, and B_WORK uses it.
    const { diagramPath, runPath, folder, walkName } = createWalkFolder(buildAgentDiagramText(buildPromptNote("Fix")));
    executeWalker(["start", diagramPath, walkName, `repoFolder=${folder}`], folder);
    const before = readFileSync(runPath, "utf8");
    const needsText = buildAgentDiagramText(buildPromptNote("Fix {extra}")).replace("needs: repoFolder", "needs: repoFolder, extra");
    writeFileSync(diagramPath, needsText);
    const run = executeWalker(["next", walkName, "B_WORK"], folder);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /block B_WORK needs the saved value extra, and it has no value/);
    assert.equal(readFileSync(runPath, "utf8"), before);
});

test("test_next_fails_for_a_command_that_runs_past_its_limit_and_keeps_the_run_file", { timeout: 60000 }, () => {
    // The Command after the agent block sleeps 10 seconds, and has a limit of 1 second.
    const { diagramPath, runPath, folder, walkName } = createWalkFolder(buildAgentDiagramText(buildPromptNote("Fix")));
    writeFileSync(diagramPath, readFileSync(diagramPath, "utf8").replace(getNoopRunNote(), "run: bun sleeps.ts<br/>limit: 1"));
    executeWalker(["start", diagramPath, walkName, `repoFolder=${folder}`], folder);
    const before = readFileSync(runPath, "utf8");
    const run = executeWalker(["next", walkName, "B_WORK"], folder);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /passed its limit of 1 seconds: bun sleeps.ts/);
    assert.equal(readFileSync(runPath, "utf8"), before);
});

test("test_next_saves_the_values_json_of_an_agent_block", { timeout: 60000 }, () => {
    const { diagramPath, folder, walkName } = createWalkFolder(buildAgentSavesDiagramText());
    executeWalker(["start", diagramPath, walkName, `repoFolder=${folder}`], folder);
    const run = executeWalker(["next", walkName, "B_FIX", 'values={"fixedList":"a"}'], folder);
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, /result: Done a/);
});

test("test_next_fails_for_a_values_argument_that_is_not_one_json_object", { timeout: 60000 }, () => {
    const { diagramPath, folder, walkName } = createWalkFolder(buildAgentSavesDiagramText());
    executeWalker(["start", diagramPath, walkName, `repoFolder=${folder}`], folder);
    const run = executeWalker(["next", walkName, "B_FIX", "values=[1]"], folder);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /one JSON object/);
});

test("test_next_with_the_none_fit_choice_and_a_reason_reaches_the_exit_with_the_reason", { timeout: 60000 }, () => {
    const { diagramPath, folder, walkName } = createWalkFolder(buildNoFitDiagramText());
    executeWalker(["start", diagramPath, walkName, `repoFolder=${folder}`], folder);
    const run = executeWalker(["next", walkName, "Q_ASK", "None of these fit", "reason=the case is odd"], folder);
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, /end: stopped\nblock: B_EXIT_NO_FIT\nresult: No choice fits: the case is odd/);
});

test("test_next_fails_for_an_extra_argument", { timeout: 60000 }, () => {
    const { diagramPath, folder, walkName } = createWalkFolder(buildNoFitDiagramText());
    executeWalker(["start", diagramPath, walkName, `repoFolder=${folder}`], folder);
    const run = executeWalker(["next", walkName, "Q_ASK", "Yes", "Again"], folder);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /extra argument: Again/);
});

test("test_walk_goes_into_a_call_and_back_and_prints_each_stop", { timeout: 120000 }, () => {
    // The caller starts, calls the called diagram, and the walk stops at the agent block inside the call.
    const { folder, callerPath } = createCallFolder();
    const started = executeWalker(["start", callerPath, "walk", `repoFolder=${folder}`], folder);
    assert.equal(started.status, 0, started.stderr);
    assert.match(started.stdout, /block: B_INNER\ninstruction:\nInner work in /);
    // The agent finishes the block: the walk stops at the ask decision inside the call.
    const asked = executeWalker(["next", "walk", "B_INNER", 'values={"fixedList":"a"}'], folder);
    assert.match(asked.stdout, /block: Q_OK\ninstruction:\nDid it work for a\?/);
    // The agent answers: the called diagram ends, and the caller ends with the returned value.
    const ended = executeWalker(["next", "walk", "Q_OK", "Yes"], folder);
    assert.equal(ended.status, 0, ended.stderr);
    assert.match(ended.stdout, /end: complete\nblock: B_EXIT_COMPLETE\nresult: Done a/);
    const runFile = readRunFile(getTestRunPath(folder, "walk"));
    assert.deepEqual([runFile.length, runFile[0].isEnded], [1, true]);
});

test("test_next_from_another_session_inside_a_call_updates_the_owner", { timeout: 120000 }, () => {
    // The walk starts in session one and stops inside the call.
    const { folder, callerPath } = createCallFolder();
    executeWalker(["start", callerPath, "walk", `repoFolder=${folder}`], folder, "session-one");
    // Session two runs next: the run file now names session two, and the walk is still inside the call.
    const run = executeWalker(["next", "walk", "B_INNER", 'values={"fixedList":"a"}'], folder, "session-two");
    assert.equal(run.status, 0, run.stderr);
    const runFile = readRunFile(getTestRunPath(folder, "walk"));
    assert.deepEqual([runFile[0].sessionId, runFile.length], ["session-two", 2]);
});

function executeStartWithInlineLimit(jobText: string, limitText: string | undefined): { stdout: string; stopFileText: string } {
    const { diagramPath, folder, walkName } = createWalkFolder(buildAgentDiagramText(buildPromptNote(jobText)));
    if (limitText !== undefined)
        process.env.CLAUDE_HOOKS_WALKER_INLINE_LIMIT = limitText;
    const run = executeWalkerRaw(["start", diagramPath, walkName, "repoFolder=/repo"], folder);
    delete process.env.CLAUDE_HOOKS_WALKER_INLINE_LIMIT;
    assert.equal(run.status, 0, run.stderr);
    const stopFileText = readFileSync(join(folder, ".claude_hooks", "diagramWalker", `${walkName}-stop.md`), "utf8");
    return { stdout: run.stdout, stopFileText };
}

// The stop text holds the folder of the test, so the size comes from a walk of the same diagram.
function measureStopText(): number {
    const { stopFileText } = executeStartWithInlineLimit("Fix {repoFolder}", undefined);
    return Buffer.byteLength(stopFileText.slice(0, -1));
}

test("test_start_prints_the_whole_stop_text_when_it_is_not_longer_than_the_inline_limit", { timeout: 60000 }, () => {
    const { stdout, stopFileText } = executeStartWithInlineLimit("Fix {repoFolder}", "4000");
    assert.equal(stdout, stopFileText);
});

test("test_start_prints_the_short_lines_when_the_stop_text_is_longer_than_the_inline_limit", { timeout: 60000 }, () => {
    const { stdout } = executeStartWithInlineLimit("Fix {repoFolder}", "20");
    assert.match(stdout, /^file: /m);
    assert.doesNotMatch(stdout, /Fix \/repo/);
});

test("test_start_prints_the_short_lines_with_no_inline_limit", { timeout: 60000 }, () => {
    const { stdout } = executeStartWithInlineLimit("Fix {repoFolder}", undefined);
    assert.match(stdout, /^file: /m);
    assert.doesNotMatch(stdout, /Fix \/repo/);
});

test("test_start_prints_a_stop_text_of_exactly_the_inline_limit", { timeout: 60000 }, () => {
    // The temporary folder names all have the same length, so two walks give the same size.
    const { stdout, stopFileText } = executeStartWithInlineLimit("Fix {repoFolder}", String(measureStopText()));
    assert.equal(stdout, stopFileText);
});

test("test_start_prints_backticks_quotes_and_braces_of_the_job_text_unchanged", { timeout: 60000 }, () => {
    const jobText = "Run `ls` and keep 'one' and \\\"two\\\" and {\\\"path\\\":1}";
    const { stdout, stopFileText } = executeStartWithInlineLimit(jobText, "4000");
    assert.equal(stdout, stopFileText);
    assert.ok(stdout.includes("Run `ls` and keep 'one'"), stdout);
});

test("test_next_with_the_block_of_the_caller_inside_a_call_fails_and_keeps_the_run_file", { timeout: 120000 }, () => {
    // The walk stops inside the call. The caller's current block is B_CALL.
    const { folder, callerPath } = createCallFolder();
    executeWalker(["start", callerPath, "walk", `repoFolder=${folder}`], folder);
    const before = readFileSync(getTestRunPath(folder, "walk"), "utf8");
    // Next looks only at the last state, so the name of the Call block fails.
    const run = executeWalker(["next", "walk", "B_CALL"], folder);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /The diagram has no block named B_CALL/);
    assert.equal(readFileSync(getTestRunPath(folder, "walk"), "utf8"), before);
});

test("test_next_inside_a_call_fails_when_the_called_diagram_breaks_a_rule_and_keeps_the_run_file", { timeout: 120000 }, () => {
    // The walk stops inside the call. Then the called diagram loses a limit: line.
    const { folder, callerPath } = createCallFolder();
    executeWalker(["start", callerPath, "walk", `repoFolder=${folder}`], folder);
    const before = readFileSync(getTestRunPath(folder, "walk"), "utf8");
    const calleePath = join(folder, "callee.mmd");
    writeFileSync(calleePath, readFileSync(calleePath, "utf8").replace("limit: 5<br/>", ""));
    const run = executeWalker(["next", "walk", "B_INNER", 'values={"fixedList":"a"}'], folder);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /B_MAKE: the run: line needs a limit: line/);
    assert.equal(readFileSync(getTestRunPath(folder, "walk"), "utf8"), before);
});
