import { test } from "node:test";
import { strict as assert } from "node:assert";
// import { listIdsThatReachAnId, listPredecessorIds, listReachableIds, listSimpleLoops } from "./diagramGraph.ts";
import { listIdsThatReachAnId, listPredecessorIds, listReachableIds } from "./diagramGraph.ts";
import { buildPlainRawDiagram } from "./verifyTestHelpers.ts";

test("test_reachable_ids_follow_the_arrows_from_the_start_block", () => {
    const diagram = buildPlainRawDiagram([["A", "B"], ["B", "C"], ["D", "C"]]);
    assert.deepEqual([...listReachableIds(diagram, "A")].sort(), ["A", "B", "C"]);
});

test("test_ids_that_reach_an_id_follow_the_arrows_backward", () => {
    const diagram = buildPlainRawDiagram([["A", "B"], ["B", "C"], ["D", "E"]]);
    assert.deepEqual([...listIdsThatReachAnId(diagram, ["C"])].sort(), ["A", "B", "C"]);
});

test("test_predecessor_ids_list_each_block_that_has_an_arrow_into_a_block", () => {
    const diagram = buildPlainRawDiagram([["A", "C"], ["B", "C"]]);
    assert.deepEqual(listPredecessorIds(diagram).C, ["A", "B"]);
});

/* Off: listSimpleLoops is off. diagramGraphLoops.test.ts tests the loop rule.
test("test_simple_loops_are_empty_for_a_diagram_with_no_cycle", () => {
    const diagram = buildPlainRawDiagram([["A", "B"], ["B", "C"]]);
    assert.deepEqual(listSimpleLoops(diagram), []);
});

test("test_simple_loops_list_one_loop_once_for_a_cycle_of_three_blocks", () => {
    const diagram = buildPlainRawDiagram([["A", "B"], ["B", "C"], ["C", "A"]]);
    assert.deepEqual(listSimpleLoops(diagram), [["A", "B", "C"]]);
});

test("test_simple_loops_list_two_loops_that_share_a_block", () => {
    const diagram = buildPlainRawDiagram([["A", "B"], ["B", "A"], ["B", "C"], ["C", "B"]]);
    assert.deepEqual(listSimpleLoops(diagram), [["A", "B"], ["B", "C"]]);
});

test("test_simple_loops_list_a_block_with_an_arrow_to_itself", () => {
    const diagram = buildPlainRawDiagram([["A", "A"]]);
    assert.deepEqual(listSimpleLoops(diagram), [["A"]]);
});

test("test_simple_loops_list_both_ways_around_a_diamond_in_a_cycle", () => {
    const diagram = buildPlainRawDiagram([["A", "B"], ["A", "C"], ["B", "D"], ["C", "D"], ["D", "A"]]);
    assert.deepEqual(listSimpleLoops(diagram), [["A", "B", "D"], ["A", "C", "D"]]);
});
*/
