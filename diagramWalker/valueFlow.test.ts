import { test } from "node:test";
import { strict as assert } from "node:assert";
import { computeKnownValues } from "./valueFlow.ts";
import { createFlowDiagram, listKnownNames } from "./verifyTestHelpers.ts";
import { buildPromptNote } from "./walkDiagramTestHelpers.ts";

test("test_known_values_start_with_the_needs_names_of_the_enter_block", () => {
    const diagram = createFlowDiagram([["B_START", "Enter", "needs: repoFolder, other"], ["B_NEXT", "Command", "run: x"]], [["B_START", "B_NEXT"]]);
    assert.deepEqual(listKnownNames(diagram, "B_NEXT"), ["other", "repoFolder"]);
});

test("test_known_values_include_the_saves_name_of_a_command_after_that_command", () => {
    const diagram = createFlowDiagram([["B_START", "Enter"], ["B_RUN", "Command", "run: x<br/>saves: list"], ["B_NEXT", "Command", "run: y"]], [["B_START", "B_RUN"], ["B_RUN", "B_NEXT"]]);
    assert.deepEqual([listKnownNames(diagram, "B_RUN"), listKnownNames(diagram, "B_NEXT")], [[], ["list"]]);
});

test("test_known_values_include_each_saves_name_of_an_agent_task", () => {
    const diagram = createFlowDiagram([["B_START", "Enter"], ["B_WORK", "Agent-task", `${buildPromptNote("x")}<br/>saves: a, b`], ["B_NEXT", "Command", "run: y"]], [["B_START", "B_WORK"], ["B_WORK", "B_NEXT"]]);
    assert.deepEqual(listKnownNames(diagram, "B_NEXT"), ["a", "b"]);
});

test("test_known_values_leave_out_a_name_that_only_one_of_two_paths_gives", () => {
    const blocks = [["B_START", "Enter"], ["B_LEFT", "Command", "run: x<br/>saves: one"], ["B_RIGHT", "Command", "run: y"], ["B_JOIN", "Command", "run: z"]];
    const diagram = createFlowDiagram(blocks, [["B_START", "B_LEFT"], ["B_START", "B_RIGHT"], ["B_LEFT", "B_JOIN"], ["B_RIGHT", "B_JOIN"]]);
    assert.deepEqual(listKnownNames(diagram, "B_JOIN"), []);
});

test("test_known_values_keep_a_name_that_both_paths_give", () => {
    const blocks = [["B_START", "Enter"], ["B_LEFT", "Command", "run: x<br/>saves: one"], ["B_RIGHT", "Command", "run: y<br/>saves: one"], ["B_JOIN", "Command", "run: z"]];
    const diagram = createFlowDiagram(blocks, [["B_START", "B_LEFT"], ["B_START", "B_RIGHT"], ["B_LEFT", "B_JOIN"], ["B_RIGHT", "B_JOIN"]]);
    assert.deepEqual(listKnownNames(diagram, "B_JOIN"), ["one"]);
});

test("test_known_values_drop_a_name_after_a_forgets_line", () => {
    const blocks = [["B_START", "Enter", "needs: a, b"], ["B_FORGET", "Command", "run: x<br/>forgets: a"], ["B_NEXT", "Command", "run: y"]];
    const diagram = createFlowDiagram(blocks, [["B_START", "B_FORGET"], ["B_FORGET", "B_NEXT"]]);
    assert.deepEqual(listKnownNames(diagram, "B_NEXT"), ["b"]);
});

test("test_known_values_in_a_loop_keep_a_name_from_before_the_loop", () => {
    const blocks = [["B_START", "Enter", "needs: a"], ["B_HEAD", "Command", "run: x"], ["B_BODY", "Command", "run: y<br/>saves: inner"]];
    const diagram = createFlowDiagram(blocks, [["B_START", "B_HEAD"], ["B_HEAD", "B_BODY"], ["B_BODY", "B_HEAD"]]);
    assert.deepEqual([listKnownNames(diagram, "B_HEAD"), listKnownNames(diagram, "B_BODY")], [["a"], ["a"]]);
});

test("test_known_values_after_a_call_include_the_end_the_result_and_each_returned_name", () => {
    const diagram = createFlowDiagram([["B_START", "Enter"], ["B_CALL", "Call", "call: other.mmd"], ["B_NEXT", "Command", "run: y"]], [["B_START", "B_CALL"], ["B_CALL", "B_NEXT"]]);
    assert.deepEqual(listKnownNames(diagram, "B_NEXT", { B_CALL: ["fixedList"] }), ["fixedList", "lastCallEnd", "lastCallResult"]);
});

test("test_known_values_after_a_none_fit_path_include_noFitReason", () => {
    const diagram = createFlowDiagram([["B_START", "Enter"], ["Q_NONE", "None-fit-path"], ["B_EXIT", "Exit-stopped", "result: x"]], [["B_START", "Q_NONE"], ["Q_NONE", "B_EXIT"]]);
    assert.deepEqual(listKnownNames(diagram, "B_EXIT"), ["noFitReason"]);
});

test("test_known_values_have_no_entry_for_a_block_that_the_enter_block_cannot_reach", () => {
    const diagram = createFlowDiagram([["B_START", "Enter"], ["B_LOST", "Command", "run: x"]], []);
    assert.equal(computeKnownValues(diagram, "B_START", {}).B_LOST, undefined);
});
