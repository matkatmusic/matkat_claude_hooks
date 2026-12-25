import { test } from "node:test";
import { strict as assert } from "node:assert";
import { addSplitLink, createBlock, createCheckBlock, createCommandBlocks, findFindings, formatProblem, listProblemTexts } from "./diagramGraphLoopsTestHelpers.ts";

test("test_diagram_with_no_loop_has_no_loop_problem", () => {
    const edges = [["B_A", "B_B"], ["B_A", "B_C"], ["B_B", "B_C"]];
    assert.deepEqual(listProblemTexts(createCommandBlocks(["B_A", "B_B", "B_C"]), edges), []);
});

test("test_block_that_points_at_itself_has_one_loop_problem", () => {
    assert.deepEqual(listProblemTexts(createCommandBlocks(["B_A"]), [["B_A", "B_A"]]), [formatProblem("B_A", "B_A", ["B_A"])]);
});

test("test_block_in_two_loops_has_one_problem_for_each_closing_arrow", () => {
    const edges = [["B_A", "B_B"], ["B_B", "B_C"], ["B_B", "B_D"], ["B_C", "B_A"], ["B_D", "B_A"]];
    const expected = [formatProblem("B_C", "B_A", ["B_A", "B_B", "B_C"]), formatProblem("B_D", "B_A", ["B_A", "B_B", "B_D"])];
    assert.deepEqual(listProblemTexts(createCommandBlocks(["B_A", "B_B", "B_C", "B_D"]), edges), expected);
});

test("test_loop_with_no_limit_decision_gives_a_problem", () => {
    const edges = [["B_A", "B_B"], ["B_B", "B_A"]];
    assert.deepEqual(listProblemTexts(createCommandBlocks(["B_A", "B_B"]), edges), [formatProblem("B_B", "B_A", ["B_A", "B_B"])]);
});

test("test_inner_loop_with_no_check_has_a_problem_when_the_outer_loop_has_a_check", () => {
    const blocks = [...createCommandBlocks(["B_A", "B_B"]), createBlock("Q_IN", "Decision"), createCheckBlock("Q_OUT", "visits to Q_OUT reach 3")];
    const edges = [["B_A", "B_B"], ["B_B", "Q_IN"], ["Q_IN", "B_B"], ["Q_IN", "Q_OUT"], ["Q_OUT", "B_A"]];
    assert.deepEqual(listProblemTexts(blocks, edges), [formatProblem("Q_IN", "B_B", ["B_B", "Q_IN"])]);
});

test("test_two_loops_with_one_limit_decision_give_no_problem", () => {
    const blocks = [createCheckBlock("Q_LIMIT", "visits to Q_LIMIT reach 3"), ...createCommandBlocks(["B_ONE", "B_TWO"])];
    const edges = [["Q_LIMIT", "B_ONE"], ["Q_LIMIT", "B_TWO"], ["B_ONE", "Q_LIMIT"], ["B_TWO", "Q_LIMIT"]];
    assert.deepEqual(listProblemTexts(blocks, edges), []);
});

test("test_loop_with_a_call_block_gives_a_problem", () => {
    const blocks = [createBlock("B_A"), createBlock("B_CALL", "Call", "call: other.mmd")];
    const edges = [["B_A", "B_CALL"], ["B_CALL", "B_A"]];
    assert.deepEqual(listProblemTexts(blocks, edges), [formatProblem("B_CALL", "B_A", ["B_A", "B_CALL"])]);
});

test("test_second_way_around_with_no_check_is_reported", () => {
    const blocks = [...createCommandBlocks(["B_A", "B_SKIP", "B_END"]), createCheckBlock("Q_CHECK", "visits to Q_CHECK reach 3")];
    const edges = [["B_A", "Q_CHECK"], ["B_A", "B_SKIP"], ["Q_CHECK", "B_END"], ["B_SKIP", "B_END"], ["B_END", "B_A"]];
    assert.deepEqual(listProblemTexts(blocks, edges), [formatProblem("B_END", "B_A", ["B_A", "B_END", "B_SKIP", "Q_CHECK"])]);
});

test("test_way_around_that_skips_the_counted_block_is_reported", () => {
    const blocks = [...createCommandBlocks(["B_A", "B_M"]), createBlock("Q_N", "Decision"), createCheckBlock("Q_D", "visits to Q_N reach 2")];
    const edges = [["B_A", "Q_N"], ["B_A", "B_M"], ["Q_N", "Q_D"], ["B_M", "Q_D"], ["Q_D", "B_A"]];
    assert.deepEqual(listProblemTexts(blocks, edges), [formatProblem("Q_D", "B_A", ["B_A", "B_M", "Q_D", "Q_N"])]);
});

test("test_check_that_counts_a_block_of_every_way_around_gives_no_problem", () => {
    const blocks = [createBlock("Q_N", "Decision"), createCheckBlock("Q_D", "visits to Q_N reach 2")];
    assert.deepEqual(listProblemTexts(blocks, [["Q_N", "Q_D"], ["Q_D", "Q_N"]]), []);
});

test("test_loop_that_enter_does_not_reach_has_a_problem", () => {
    const blocks = [createBlock("B_ENTER", "Enter"), ...createCommandBlocks(["B_A", "B_B"])];
    assert.deepEqual(listProblemTexts(blocks, [["B_A", "B_B"], ["B_B", "B_A"]]), [formatProblem("B_B", "B_A", ["B_A", "B_B"])]);
});

test("test_loop_findings_do_not_change_with_the_line_order", () => {
    const blocks = createCommandBlocks(["B_A", "B_B", "B_C", "B_D"]);
    const edges = [["B_A", "B_B"], ["B_B", "B_C"], ["B_C", "B_B"], ["B_B", "B_D"], ["B_D", "B_A"], ["B_D", "B_C"]];
    const findings = findFindings(blocks, edges);
    assert.deepEqual(findFindings([...blocks].reverse(), [...edges].reverse()), findings);
});

test("test_loop_rule_on_many_dead_paths_ends_in_one_second", () => {
    const ids: string[] = [];
    const edges: string[][] = [];
    for (let index = 0; index < 22; index += 1)
        addSplitLink(ids, edges, index);
    ids.push("B_22", "B_BACK");
    edges.push(["B_22", "B_BACK"], ["B_BACK", "B_22"]);
    const startTime = performance.now();
    const texts = listProblemTexts(createCommandBlocks(ids), edges);
    assert.ok(performance.now() - startTime < 1000);
    assert.equal(texts.length, 1);
});

test("test_loop_rule_on_twelve_nested_loops_ends_in_one_second", () => {
    const ids: string[] = [];
    const edges: string[][] = [];
    for (let index = 0; index < 24; index += 1)
        addSplitLink(ids, edges, index);
    ids.push("B_24");
    for (let index = 0; index < 12; index += 1)
        edges.push([`B_${24 - index}`, `B_${index}`]);
    const startTime = performance.now();
    const texts = listProblemTexts(createCommandBlocks(ids), edges);
    assert.ok(performance.now() - startTime < 1000);
    assert.equal(texts.length, 12);
});
