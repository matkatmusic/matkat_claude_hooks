import { test } from "node:test";
import { strict as assert } from "node:assert";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseDiagram } from "./parseDiagram.ts";
import { createWalkState } from "./walkState.ts";
import { EndKind, executeNextStep, executeWalkToStop, StopKind } from "./walkSteps.ts";
import { executeRunFileToStop } from "./walkCalls.ts";
import { buildDiagramText, buildPromptNote, createWalkFolder } from "./walkDiagramTestHelpers.ts";
import { createCallFolder, createCallerRunFile } from "./walkCallTestHelpers.ts";
import { createAgentWorkBlocks, createCheckBlocks, createCompleteExitBlock, createDisabledCalleeBlocks, createDisabledCommandBlock, createStartBlock, createStoppedExitBlock, walkBlocksToStop } from "./walkStepsDisabledTestHelpers.ts";

test("test_disabled_command_saves_an_empty_list_and_runs_no_command", () => {
    const blocks = [createStartBlock(), createDisabledCommandBlock("B_DIS", "items"), ...createCheckBlocks("items is empty"), createCompleteExitBlock(), createStoppedExitBlock()];
    const edges = [["B_START", "B_DIS"], ["B_DIS", "Q_CHECK"], ["Q_CHECK", "Q_Y"], ["Q_CHECK", "Q_N"], ["Q_Y", "B_EXIT_COMPLETE"], ["Q_N", "B_EXIT_STOPPED"]];
    const { stop, state } = walkBlocksToStop(blocks, edges);
    assert.deepEqual([stop.kind, stop.endKind], [StopKind.Exit, EndKind.Complete]);
    assert.deepEqual(state.savedValues.items, []);
});

test("test_disabled_command_with_no_saves_line_saves_nothing_and_the_walk_goes_on", () => {
    const blocks = [createStartBlock(), createDisabledCommandBlock("B_DIS"), createCompleteExitBlock()];
    const { stop, state } = walkBlocksToStop(blocks, [["B_START", "B_DIS"], ["B_DIS", "B_EXIT_COMPLETE"]]);
    assert.deepEqual([stop.kind, stop.endKind], [StopKind.Exit, EndKind.Complete]);
    assert.deepEqual(state.savedValues, {});
});

test("test_disabled_agent_task_with_two_saves_names_gives_the_agent_no_work_and_the_next_command_gets_empty_values", () => {
    const blocks = [
        createStartBlock(),
        { id: "B_DIS", className: "Agent-task", label: "Work", note: `${buildPromptNote("Work")}<br/>saves: firstList, secondList`, enabled: false },
        { id: "B_USE", className: "Command", label: "Use", note: "run: bun lines.ts<br/>arg: {firstList}<br/>arg: {secondList}<br/>limit: 5<br/>saves: usedList" },
        createCompleteExitBlock(),
    ];
    const { stop, state } = walkBlocksToStop(blocks, [["B_START", "B_DIS"], ["B_DIS", "B_USE"], ["B_USE", "B_EXIT_COMPLETE"]]);
    assert.deepEqual([stop.kind, stop.endKind], [StopKind.Exit, EndKind.Complete]);
    assert.deepEqual(state.savedValues, { firstList: [], secondList: [], usedList: [] });
});

test("test_disabled_agent_task_with_no_saves_line_does_not_stop_the_walk", () => {
    const blocks = [createStartBlock(), { id: "B_DIS", className: "Agent-task", label: "Work", note: buildPromptNote("Work"), enabled: false }, createCompleteExitBlock()];
    const { stop } =walkBlocksToStop(blocks, [["B_START", "B_DIS"], ["B_DIS", "B_EXIT_COMPLETE"]]);
    assert.equal(stop.kind, StopKind.Exit);
});

test("test_two_disabled_blocks_in_a_row_both_save_an_empty_list", () => {
    const blocks = [createStartBlock(), createDisabledCommandBlock("B_DIS_ONE", "oneList"), createDisabledCommandBlock("B_DIS_TWO", "twoList"), createCompleteExitBlock()];
    const { stop, state, printedLines } = walkBlocksToStop(blocks, [["B_START", "B_DIS_ONE"], ["B_DIS_ONE", "B_DIS_TWO"], ["B_DIS_TWO", "B_EXIT_COMPLETE"]]);
    assert.equal(stop.kind, StopKind.Exit);
    assert.deepEqual(state.savedValues, { oneList: [], twoList: [] });
    assert.equal(printedLines.length, 2);
});

test("test_disabled_block_directly_before_an_exit_block_reaches_the_exit", () => {
    const blocks = [createStartBlock(), createDisabledCommandBlock("B_DIS", "items"), createCompleteExitBlock()];
    const { stop } = walkBlocksToStop(blocks, [["B_START", "B_DIS"], ["B_DIS", "B_EXIT_COMPLETE"]]);
    assert.deepEqual([stop.kind, stop.blockId], [StopKind.Exit, "B_EXIT_COMPLETE"]);
});

test("test_disabled_block_in_a_loop_with_a_visit_limit_is_passed_each_time_and_the_limit_still_ends_the_loop", () => {
    const blocks = [createStartBlock(), createDisabledCommandBlock("B_DIS", "items"), ...createCheckBlocks("visits to Q_CHECK reach 3"), createStoppedExitBlock()];
    const edges = [["B_START", "B_DIS"], ["B_DIS", "Q_CHECK"], ["Q_CHECK", "Q_Y"], ["Q_CHECK", "Q_N"], ["Q_Y", "B_EXIT_STOPPED"], ["Q_N", "B_DIS"]];
    const { stop, state, printedLines } = walkBlocksToStop(blocks, edges);
    assert.deepEqual([stop.kind, stop.endKind], [StopKind.Exit, EndKind.Stopped]);
    assert.equal(state.visitCounts.Q_CHECK, 3);
    assert.equal(printedLines.length, 3);
});

test("test_was_seen_before_check_of_the_empty_list_answers_no_the_first_time_and_yes_the_second_time", () => {
    const blocks = [createStartBlock(), createDisabledCommandBlock("B_DIS", "items"), ...createCheckBlocks("items was seen before"), createStoppedExitBlock()];
    const edges = [["B_START", "B_DIS"], ["B_DIS", "Q_CHECK"], ["Q_CHECK", "Q_Y"], ["Q_CHECK", "Q_N"], ["Q_Y", "B_EXIT_STOPPED"], ["Q_N", "B_DIS"]];
    const { stop, state, printedLines } = walkBlocksToStop(blocks, edges);
    assert.equal(stop.kind, StopKind.Exit);
    assert.deepEqual(state.seenLists.Q_CHECK, [[], []]);
    assert.equal(printedLines.length, 2);
});

test("test_forgets_line_of_a_disabled_block_still_removes_the_saved_value", () => {
    const blocks = [
        createStartBlock(),
        { id: "B_LIST", className: "Command", label: "List", note: "run: bun lines.ts a<br/>limit: 5<br/>saves: tempList" },
        { id: "B_DIS", className: "Command", label: "Dis", note: "run: bun lines.ts<br/>limit: 5<br/>forgets: tempList", enabled: false },
        createCompleteExitBlock(),
    ];
    const { state } = walkBlocksToStop(blocks, [["B_START", "B_LIST"], ["B_LIST", "B_DIS"], ["B_DIS", "B_EXIT_COMPLETE"]]);
    assert.equal(state.savedValues.tempList, undefined);
});

test("test_walker_prints_one_line_with_the_block_id_for_each_disabled_block_it_passes", () => {
    const blocks = [createStartBlock(), createDisabledCommandBlock("B_DIS_ONE", "oneList"), { id: "B_DIS_TWO", className: "Agent-task", label: "Work", note: buildPromptNote("Work"), enabled: false }, createCompleteExitBlock()];
    const { printedLines } = walkBlocksToStop(blocks, [["B_START", "B_DIS_ONE"], ["B_DIS_ONE", "B_DIS_TWO"], ["B_DIS_TWO", "B_EXIT_COMPLETE"]]);
    assert.equal(printedLines.length, 2);
    assert.ok(printedLines[0].includes("B_DIS_ONE"));
    assert.ok(printedLines[1].includes("B_DIS_TWO"));
});

test("test_command_with_enabled_true_runs_the_command_as_normal", () => {
    const blocks = [createStartBlock(), { id: "B_LIST", className: "Command", label: "List", note: "run: bun lines.ts a b<br/>limit: 5<br/>saves: items", enabled: true }, createCompleteExitBlock()];
    const { state, printedLines } = walkBlocksToStop(blocks, [["B_START", "B_LIST"], ["B_LIST", "B_EXIT_COMPLETE"]]);
    assert.deepEqual(state.savedValues.items, ["a", "b"]);
    assert.deepEqual(printedLines, []);
});

test("test_command_with_no_enabled_key_runs_the_command_as_normal", () => {
    const blocks = [createStartBlock(), { id: "B_LIST", className: "Command", label: "List", note: "run: bun lines.ts a b<br/>limit: 5<br/>saves: items" }, createCompleteExitBlock()];
    const { state } = walkBlocksToStop(blocks, [["B_START", "B_LIST"], ["B_LIST", "B_EXIT_COMPLETE"]]);
    assert.deepEqual(state.savedValues.items, ["a", "b"]);
});

test("test_walker_prints_nothing_when_no_block_is_disabled", () => {
    const blocks = [createStartBlock(), { id: "B_LIST", className: "Command", label: "List", note: "run: bun lines.ts a<br/>limit: 5<br/>saves: items" }, createCompleteExitBlock()];
    const { printedLines } = walkBlocksToStop(blocks, [["B_START", "B_LIST"], ["B_LIST", "B_EXIT_COMPLETE"]]);
    assert.deepEqual(printedLines, []);
});

test("test_disabled_block_in_a_called_diagram_is_passed_and_its_empty_list_returns_to_the_caller", () => {
    const { folder, callerPath } = createCallFolder();
    writeFileSync(join(folder, "callee.mmd"), buildDiagramText(createDisabledCalleeBlocks(), [["B_START", "B_INNER"], ["B_INNER", "B_EXIT_COMPLETE"]]));
    const runFile = createCallerRunFile(callerPath);
    const stop = executeRunFileToStop(runFile);
    assert.deepEqual([stop.kind, stop.endKind, runFile.length], [StopKind.Exit, EndKind.Complete, 1]);
    assert.deepEqual(runFile[0].savedValues.fixedList, []);
});

test("test_agent_that_finishes_a_block_that_was_disabled_after_the_walk_stopped_at_it_still_gives_its_values", () => {
    const edges = [["B_START", "B_WORK"], ["B_WORK", "B_EXIT_COMPLETE"]];
    const { folder } = createWalkFolder("");
    const enabledDiagram = parseDiagram(buildDiagramText(createAgentWorkBlocks(undefined), edges));
    const state = createWalkState("/d.mmd", enabledDiagram.enterId);
    const firstStop = executeWalkToStop(enabledDiagram, state, folder);
    assert.equal(firstStop.kind, StopKind.Agent);
    const disabledDiagram = parseDiagram(buildDiagramText(createAgentWorkBlocks(false), edges));
    const nextStop = executeNextStep(disabledDiagram, state, folder, "B_WORK", undefined, { values: { workList: ["done"] } });
    assert.equal(nextStop.kind, StopKind.Exit);
    assert.deepEqual(state.savedValues.workList, ["done"]);
});
