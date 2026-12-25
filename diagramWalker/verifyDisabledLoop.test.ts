import { test } from "node:test";
import { strict as assert } from "node:assert";
// import { listReachableIds, listSimpleLoops } from "./diagramGraph.ts";
import { listClosingArrows, listReachableIds } from "./diagramGraph.ts";
import { assertHasLine } from "./verifyTestHelpers.ts";
import { assertHasNoLine, createLoopBlocks, createLoopEdges, createNoExitLoopEdges, disablePassingDecision, validateLoopDiagram, validatePassingDiagramWithChange } from "./verifyDisabledTestHelpers.ts";
import { disableEmptyDecisionToNo, disableLimitDecisionToNo, parseLoopDiagramWithRoute } from "./verifyDisabledLoopTestHelpers.ts";

test("test_verifier_today_reports_each_block_of_a_loop_with_no_way_out_as_a_dead_end", () => {
    const result = validateLoopDiagram(createLoopBlocks(), createNoExitLoopEdges());
    for (const id of ["B_START", "B_CMD", "Q_CHECK", "Q_Y", "Q_N"])
        assertHasLine(result.problems, `${id}: no route leads from this block to an exit block`);
});

test("test_verifier_today_does_not_report_the_loop_check_rule_for_a_loop_with_no_way_out_but_a_visit_check", () => {
    const result = validateLoopDiagram(createLoopBlocks(), createNoExitLoopEdges());
    assertHasNoLine(result.problems, "has no loop check");
});

test("test_verifier_gives_a_disabled_decision_routed_into_the_loop_the_same_dead_end_lines_as_a_loop_with_no_way_out", () => {
    const blocks = createLoopBlocks();
    disablePassingDecision(blocks, "Q_CHECK", "Q_N");
    const result = validateLoopDiagram(blocks, createLoopEdges());
    for (const id of ["B_START", "B_CMD", "Q_CHECK", "Q_N"])
        assertHasLine(result.problems, `${id}: no route leads from this block to an exit block`);
});

test("test_verifier_does_not_report_the_unchosen_exit_choice_of_a_disabled_decision_as_a_dead_end", () => {
    const blocks = createLoopBlocks();
    disablePassingDecision(blocks, "Q_CHECK", "Q_N");
    const result = validateLoopDiagram(blocks, createLoopEdges());
    assertHasNoLine(result.problems, "Q_Y: no route leads from this block to an exit block");
});

test("test_verifier_passes_a_disabled_decision_routed_to_the_exit_side_of_a_loop_with_the_other_side_not_an_orphan", () => {
    const blocks = createLoopBlocks();
    disablePassingDecision(blocks, "Q_CHECK", "Q_Y");
    const result = validateLoopDiagram(blocks, createLoopEdges());
    assert.deepEqual(result.problems, []);
});

test("test_orphan_rule_keeps_all_arrows_the_unchosen_choice_block_of_a_disabled_decision_is_not_an_orphan", () => {
    const result = validatePassingDiagramWithChange(disableEmptyDecisionToNo);
    assertHasNoLine(result.problems, "the Enter block cannot reach this block");
});

test("test_orphan_rule_keeps_all_arrows_a_disabled_decision_with_a_good_route_gives_no_orphan_line", () => {
    const result = validatePassingDiagramWithChange(disableLimitDecisionToNo);
    assertHasNoLine(result.problems, "the Enter block cannot reach this block");
});

test("test_loop_check_a_disabled_visit_check_decision_in_a_loop_still_counts_as_the_loop_check", () => {
    const blocks = createLoopBlocks();
    disablePassingDecision(blocks, "Q_CHECK", "Q_N");
    const result = validateLoopDiagram(blocks, createLoopEdges());
    assertHasNoLine(result.problems, "has no loop check");
});

test("test_loop_list_a_disabled_decision_routed_back_into_the_loop_keeps_the_loop", () => {
    // assert.equal(listSimpleLoops(parseLoopDiagramWithRoute("Q_N")).length, 1);
    assert.equal(listClosingArrows(parseLoopDiagramWithRoute("Q_N"), []).length, 1);
});

test("test_loop_list_a_disabled_decision_routed_to_the_exit_side_has_no_loop", () => {
    // assert.equal(listSimpleLoops(parseLoopDiagramWithRoute("Q_Y")).length, 0);
    assert.equal(listClosingArrows(parseLoopDiagramWithRoute("Q_Y"), []).length, 0);
});

test("test_loop_list_an_enabled_decision_keeps_the_loop", () => {
    // assert.equal(listSimpleLoops(parseLoopDiagramWithRoute(undefined)).length, 1);
    assert.equal(listClosingArrows(parseLoopDiagramWithRoute(undefined), []).length, 1);
});

test("test_reach_along_all_arrows_a_disabled_decision_reaches_both_of_its_choices", () => {
    const reachedIds = listReachableIds(parseLoopDiagramWithRoute("Q_N"), "B_START", false);
    assert.deepEqual([...reachedIds].sort(), ["B_CMD", "B_EXIT_COMPLETE", "B_START", "Q_CHECK", "Q_N", "Q_Y"]);
});

test("test_reach_a_disabled_decision_reaches_only_its_route", () => {
    const reachedIds = listReachableIds(parseLoopDiagramWithRoute("Q_N"), "B_START");
    assert.deepEqual([...reachedIds].sort(), ["B_CMD", "B_START", "Q_CHECK", "Q_N"]);
});
