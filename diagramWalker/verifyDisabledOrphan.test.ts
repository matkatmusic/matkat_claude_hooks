import { test } from "node:test";
import { strict as assert } from "node:assert";
import { assertHasLine, createPassingBlocks, createPassingEdges, removeTestEdge, validateTestBlocks } from "./verifyTestHelpers.ts";
import { assertHasNoLine, createCalleeTextWithDisabledDecision, createCallerBlocks, createDisabledBranchDiagram, getPlainCommandNote, validateCallerBlocks, validateLoopDiagram } from "./verifyDisabledTestHelpers.ts";

test("test_verifier_accepts_a_disabled_decision_whose_two_sides_both_lead_to_an_exit", () => {
    const diagram = createDisabledBranchDiagram([], []);
    // assert.deepEqual(validateLoopDiagram(diagram.blocks, diagram.edges), { problems: [], warnings: [], problemPlaces: [], warningPlaces: [] });
    assert.deepEqual(validateLoopDiagram(diagram.blocks, diagram.edges), { problems: [], warnings: [], problemPlaces: [], warningPlaces: [], endlessLoops: [] });
});

test("test_verifier_gives_no_orphan_line_for_a_no_side_of_three_blocks_in_a_row", () => {
    const diagram = createDisabledBranchDiagram([], [getPlainCommandNote(), getPlainCommandNote(), getPlainCommandNote()]);
    const result = validateLoopDiagram(diagram.blocks, diagram.edges);
    assertHasNoLine(result.problems, "the Enter block cannot reach this block");
    assert.deepEqual(result.problems, []);
});

test("test_verifier_still_reports_a_block_that_no_arrow_reaches_as_an_orphan_next_to_a_disabled_decision", () => {
    const diagram = createDisabledBranchDiagram([], []);
    diagram.blocks.push({ id: "B_LOST", className: "Command", label: "Lost", note: getPlainCommandNote() });
    diagram.edges.push(["B_LOST", "B_EXIT_COMPLETE"]);
    const result = validateLoopDiagram(diagram.blocks, diagram.edges);
    assertHasLine(result.problems, "B_LOST: the Enter block cannot reach this block");
});

test("test_verifier_accepts_a_called_diagram_and_its_caller_when_the_callee_has_a_disabled_decision", () => {
    const result = validateCallerBlocks(createCallerBlocks(), createCalleeTextWithDisabledDecision());
    // assert.deepEqual(result, { problems: [], warnings: [], problemPlaces: [], warningPlaces: [] });
    assert.deepEqual(result, { problems: [], warnings: [], problemPlaces: [], warningPlaces: [], endlessLoops: [] });
});

test("test_value_rule_keeps_route_only_a_value_saved_only_by_the_side_not_taken_has_no_value_after_the_join", () => {
    const diagram = createDisabledBranchDiagram([], ["run: bun make.ts<br/>limit: 5<br/>saves: sideValue"], "run: bun make.ts {sideValue}<br/>limit: 5");
    const result = validateLoopDiagram(diagram.blocks, diagram.edges);
    assertHasLine(result.problems, "B_JOIN: {sideValue} has no value on every path that leads to this block");
});

test("test_value_rule_gives_no_value_problem_for_a_block_of_the_side_not_taken_that_uses_a_name_only_that_side_saves", () => {
    const diagram = createDisabledBranchDiagram([], ["run: bun make.ts<br/>limit: 5<br/>saves: sideValue", "run: bun make.ts {sideValue}<br/>limit: 5"]);
    const result = validateLoopDiagram(diagram.blocks, diagram.edges);
    assertHasNoLine(result.problems, "{sideValue} has no value");
});

test("test_verifier_still_reports_dead_ends_when_the_side_taken_by_a_disabled_decision_has_no_route_to_an_exit", () => {
    const diagram = createDisabledBranchDiagram([getPlainCommandNote()], []);
    const edges = [...removeTestEdge(diagram.edges, "B_YES_1", "B_EXIT_COMPLETE"), ["B_YES_1", "B_YES_1"]];
    const result = validateLoopDiagram(diagram.blocks, edges);
    for (const id of ["B_START", "Q_CHECK", "Q_Y", "B_YES_1"])
        assertHasLine(result.problems, `${id}: no route leads from this block to an exit block`);
});

test("test_verifier_does_not_report_the_side_not_taken_as_a_dead_end_when_it_reaches_an_exit", () => {
    const diagram = createDisabledBranchDiagram([getPlainCommandNote()], []);
    const edges = [...removeTestEdge(diagram.edges, "B_YES_1", "B_EXIT_COMPLETE"), ["B_YES_1", "B_YES_1"]];
    const result = validateLoopDiagram(diagram.blocks, edges);
    assertHasNoLine(result.problems, "Q_N: no route leads from this block to an exit block");
});

test("test_verifier_accepts_a_disabled_decision_in_the_passing_diagram_whose_two_sides_reach_an_exit", () => {
    const blocks = createPassingBlocks();
    for (const block of blocks) {
        if (block.id === "Q_LIMIT") {
            block.enabled = false;
            block.routeWhenDisabled = "Q_LIMIT_N";
        }
    }
    // assert.deepEqual(validateTestBlocks(blocks, createPassingEdges()), { problems: [], warnings: [], problemPlaces: [], warningPlaces: [] });
    assert.deepEqual(validateTestBlocks(blocks, createPassingEdges()), { problems: [], warnings: [], problemPlaces: [], warningPlaces: [], endlessLoops: [] });
});
