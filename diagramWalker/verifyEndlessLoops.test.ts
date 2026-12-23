import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createCallerText,createMiniLoopBlocks, createMiniLoopEdges, createVerifyFolder, findTestBlock, getLastCallCheck, removeTestEdge, validateTestBlocks, writeDiagramFile } from "./verifyTestHelpers.ts";
import { createLoopBlocks, createLoopEdges, createNoExitLoopEdges, disablePassingDecision } from "./verifyDisabledTestHelpers.ts";
import { buildDiagramText, type TestBlock } from "./walkDiagramTestHelpers.ts";
import { validateDiagramGrammar, type VerifyResult } from "./verifyDiagramGrammar.ts";

const MINI_LOOP_IDS = ["B_STEP", "Q_LOOP", "Q_LOOP_N"];

function createEndlessLoop(kind: string, blockIds: string[]) {
    return { firstBlockId: blockIds[0], blockIds, kind };
}

function validateMiniLoop(checkText: string, edges: string[][] = createMiniLoopEdges()): VerifyResult {
    return validateTestBlocks(createMiniLoopBlocks(checkText), edges);
}

// The only arrow out of the loop is gone.
function createClosedMiniLoopEdges(): string[][] {
    return removeTestEdge(createMiniLoopEdges(), "Q_LOOP", "Q_LOOP_Y");
}

function createCommandBlocks(ids: string[]): TestBlock[] {
    const blocks: TestBlock[] = [];
    for (const id of ids)
        blocks.push({ id, className: "Command", label: id });
    return blocks;
}

test("test_endless_loops_no_loop_gives_empty_list", () => {
    const edges = removeTestEdge(createMiniLoopEdges(), "Q_LOOP_N", "B_STEP");
    assert.deepEqual(validateMiniLoop("items is empty", edges).endlessLoops, []);
});

test("test_endless_loops_loop_with_no_check_gets_noLoopCheck_entry", () => {
    assert.deepEqual(validateMiniLoop("items is empty").endlessLoops, [createEndlessLoop("noLoopCheck", MINI_LOOP_IDS)]);
});

test("test_endless_loops_first_block_id_is_the_block_of_the_problem_text", () => {
    const result = validateMiniLoop("items is empty");
    const problemStart = `${result.endlessLoops[0].firstBlockId}: the loop `;
    assert.ok(result.problems.some((problem) => problem.startsWith(problemStart)));
});

test("test_endless_loops_checked_loop_with_exit_route_has_no_entry", () => {
    assert.deepEqual(validateMiniLoop("visits to Q_LOOP reach 2").endlessLoops, []);
});

test("test_endless_loops_loop_with_no_exit_route_gets_noWayOut_entry", () => {
    const result = validateMiniLoop("visits to Q_LOOP reach 2", createClosedMiniLoopEdges());
    assert.deepEqual(result.endlessLoops, [createEndlessLoop("noWayOut", MINI_LOOP_IDS)]);
});

test("test_endless_loops_no_check_and_no_way_out_gives_both_kinds_in_order", () => {
    const result = validateMiniLoop("items is empty", createClosedMiniLoopEdges());
    assert.deepEqual(result.endlessLoops, [createEndlessLoop("noLoopCheck", MINI_LOOP_IDS), createEndlessLoop("noWayOut", MINI_LOOP_IDS)]);
});

test("test_endless_loops_exit_stopped_counts_as_way_out", () => {
    const edges = removeTestEdge(createMiniLoopEdges(), "Q_LOOP_Y", "B_EXIT_COMPLETE");
    edges.push(["Q_LOOP_Y", "B_EXIT_STOPPED"]);
    assert.deepEqual(validateMiniLoop("visits to Q_LOOP reach 2", edges).endlessLoops, []);
});

test("test_endless_loops_loop_limit_exit_counts_as_way_out", () => {
    assert.deepEqual(validateTestBlocks(createLoopBlocks(), createLoopEdges()).endlessLoops, []);
});

test("test_endless_loops_route_through_call_block_counts_as_way_out", () => {
    const blocks = createMiniLoopBlocks("visits to Q_LOOP reach 2");
    blocks.push({ id: "B_CALL", className: "Call", label: "Call", note: "call: callee.mmd" });
    const edges = removeTestEdge(createMiniLoopEdges(), "Q_LOOP_Y", "B_EXIT_COMPLETE");
    edges.push(["Q_LOOP_Y", "B_CALL"], ["B_CALL", "B_EXIT_COMPLETE"]);
    assert.deepEqual(validateTestBlocks(blocks, edges).endlessLoops, []);
});

test("test_endless_loops_loop_of_called_file_is_not_listed", () => {
    const folder = createVerifyFolder();
    writeDiagramFile(folder, "callee.mmd", buildDiagramText(createMiniLoopBlocks("items is empty"), createMiniLoopEdges()));
    const callerPath = writeDiagramFile(folder, "caller.mmd", createCallerText("passes: repoFolder", getLastCallCheck()));
    assert.deepEqual(validateDiagramGrammar(callerPath).endlessLoops, []);
});

test("test_endless_loops_block_in_two_loops_is_in_two_entries", () => {
    const result = validateTestBlocks(createLoopBlocks(), createNoExitLoopEdges());
    assert.deepEqual(result.endlessLoops, [createEndlessLoop("noWayOut", ["B_CMD", "Q_CHECK", "Q_Y"]), createEndlessLoop("noWayOut", ["B_CMD", "Q_CHECK", "Q_N"])]);
});

test("test_endless_loops_nested_loops_each_get_an_entry", () => {
    const result = validateTestBlocks(createCommandBlocks(["A", "B", "C"]), [["A", "B"], ["B", "C"], ["C", "B"], ["C", "A"]]);
    assert.deepEqual(result.endlessLoops, [
        createEndlessLoop("noLoopCheck", ["A", "B", "C"]), createEndlessLoop("noWayOut", ["A", "B", "C"]),
        createEndlessLoop("noLoopCheck", ["B", "C"]), createEndlessLoop("noWayOut", ["B", "C"]),
    ]);
});

test("test_endless_loops_self_loop_lists_one_block", () => {
    const result = validateTestBlocks(createCommandBlocks(["A"]), [["A", "A"]]);
    assert.deepEqual(result.endlessLoops, [createEndlessLoop("noLoopCheck", ["A"]), createEndlessLoop("noWayOut", ["A"])]);
});

test("test_endless_loops_no_exit_block_lists_each_loop", () => {
    const result = validateTestBlocks(createCommandBlocks(["A", "B", "C", "D"]), [["A", "B"], ["B", "A"], ["C", "D"], ["D", "C"]]);
    assert.deepEqual(result.endlessLoops, [
        createEndlessLoop("noLoopCheck", ["A", "B"]), createEndlessLoop("noWayOut", ["A", "B"]),
        createEndlessLoop("noLoopCheck", ["C", "D"]), createEndlessLoop("noWayOut", ["C", "D"]),
    ]);
});

test("test_endless_loops_disabled_decision_routed_into_loop_gives_noWayOut", () => {
    const blocks = createLoopBlocks();
    disablePassingDecision(blocks, "Q_CHECK", "Q_N");
    assert.deepEqual(validateTestBlocks(blocks, createLoopEdges()).endlessLoops, [createEndlessLoop("noWayOut", ["B_CMD", "Q_CHECK", "Q_N"])]);
});

test("test_endless_loops_disabled_decision_routed_out_gives_no_entry", () => {
    const blocks = createLoopBlocks();
    disablePassingDecision(blocks, "Q_CHECK", "Q_Y");
    assert.deepEqual(validateTestBlocks(blocks, createLoopEdges()).endlessLoops, []);
});

test("test_endless_loops_loop_not_reached_from_enter_is_listed", () => {
    const blocks = [...createLoopBlocks(), ...createCommandBlocks(["E", "F"])];
    const result = validateTestBlocks(blocks, [...createLoopEdges(), ["E", "F"], ["F", "E"]]);
    assert.deepEqual(result.endlessLoops, [createEndlessLoop("noLoopCheck", ["E", "F"]), createEndlessLoop("noWayOut", ["E", "F"])]);
});

test("test_endless_loops_bad_enabled_value_throws", () => {
    const blocks = createLoopBlocks();
    findTestBlock(blocks, "Q_CHECK").enabled = "no";
    assert.throws(() => validateTestBlocks(blocks, createLoopEdges()), /enabled value/);
});
