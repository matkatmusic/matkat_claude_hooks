import { test } from "node:test";
import { strict as assert } from "node:assert";
import { collectLoopFindings } from "./verifyLoopRules.ts";
import { assertHasLine, createCallLoopDiagram, createMiniLoopBlocks, createMiniLoopEdges, createPassingBlocks, createPassingEdges, createTwoLoopBlocks, createTwoLoopEdges, findTestBlock, removeTestEdge, validateTestBlocks } from "./verifyTestHelpers.ts";

test("test_verifier_reports_a_diagram_with_two_enter_blocks", () => {
    const blocks = [...createPassingBlocks(), { id: "B_START_TWO", className: "Enter", label: "Start two" }];
    const edges = [...createPassingEdges(), ["B_START_TWO", "B_LIST"]];
    assertHasLine(validateTestBlocks(blocks, edges).problems, "diagram: the diagram has 2 Enter blocks");
});

test("test_verifier_reports_a_diagram_with_no_enter_block", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_START").className = "Command";
    assertHasLine(validateTestBlocks(blocks, createPassingEdges()).problems, "diagram: the diagram has no Enter block");
});

test("test_verifier_reports_an_arrow_into_the_enter_block", () => {
    const edges = [...removeTestEdge(createPassingEdges(), "B_CHECK", "B_LIST"), ["B_CHECK", "B_START"]];
    assertHasLine(validateTestBlocks(createPassingBlocks(), edges).problems, "B_START: an arrow goes into the Enter block, from B_CHECK");
});

test("test_verifier_reports_a_diagram_with_only_an_exit_stopped_block", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_EXIT_COMPLETE").className = "Exit-stopped";
    assertHasLine(validateTestBlocks(blocks, createPassingEdges()).problems, "diagram: the diagram has no Exit-complete block");
});

test("test_verifier_reports_a_block_that_the_enter_block_cannot_reach", () => {
    const blocks = [...createPassingBlocks(), { id: "B_LOST", className: "Command", label: "Lost", note: "run: bun x.ts<br/>limit: 5" }];
    const edges = [...createPassingEdges(), ["B_LOST", "B_LIST"]];
    assertHasLine(validateTestBlocks(blocks, edges).problems, "B_LOST: the Enter block cannot reach this block");
});

test("test_verifier_reports_a_block_that_cannot_reach_an_exit_block", () => {
    const blocks = [...createPassingBlocks(), { id: "B_TRAP", className: "Command", label: "Trap", note: "run: bun x.ts<br/>limit: 5" }];
    const edges = [...removeTestEdge(createPassingEdges(), "B_CHECK", "B_LIST"), ["B_CHECK", "B_TRAP"], ["B_TRAP", "B_TRAP"]];
    assertHasLine(validateTestBlocks(blocks, edges).problems, "B_TRAP: no route leads from this block to an exit block");
});

test("test_verifier_reports_a_loop_with_no_loop_check", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "Q_LIMIT").note = "check: items is empty";
    assertHasLine(validateTestBlocks(blocks, createPassingEdges()).problems, "has no loop check");
});

test("test_verifier_passes_a_loop_whose_visit_check_names_its_own_decision", () => {
    const result = validateTestBlocks(createMiniLoopBlocks("visits to Q_LOOP reach 2"), createMiniLoopEdges());
    // assert.deepEqual(result, { problems: [], warnings: [], problemPlaces: [], warningPlaces: [] });
    assert.deepEqual(result, { problems: [], warnings: [], problemPlaces: [], warningPlaces: [], endlessLoops: [] });
});

test("test_verifier_reports_a_loop_whose_only_visit_check_names_a_decision_outside_the_loop", () => {
    const result = validateTestBlocks(createMiniLoopBlocks("visits to Q_BEFORE reach 2"), createMiniLoopEdges());
    assertHasLine(result.problems, "has no loop check");
});

test("test_verifier_does_not_warn_for_a_loop_that_has_only_a_was_seen_before_check", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "Q_LIMIT").note = "check: items was seen before";
    const result = validateTestBlocks(blocks, createPassingEdges());
    // assert.deepEqual(result, { problems: [], warnings: [], problemPlaces: [], warningPlaces: [] });
    assert.deepEqual(result, { problems: [], warnings: [], problemPlaces: [], warningPlaces: [], endlessLoops: [] });
});

test("test_verifier_warns_for_a_loop_that_has_no_check_at_all", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "Q_LIMIT").note = "check: items is empty";
    const result = validateTestBlocks(blocks, createPassingEdges());
    assertHasLine(result.problems, "has no loop check");
    assertHasLine(result.warnings, "has no visits to <decision> reach <visit limit> check that names a decision of the same loop");
});

test("test_verifier_warns_for_a_loop_whose_was_seen_before_check_is_outside_the_loop", () => {
    const blocks = createMiniLoopBlocks("items is empty");
    findTestBlock(blocks, "Q_BEFORE").note = "check: items was seen before";
    const result = validateTestBlocks(blocks, createMiniLoopEdges());
    assertHasLine(result.problems, "has no loop check");
    assertHasLine(result.warnings, "has no visits to <decision> reach <visit limit> check that names a decision of the same loop");
});

test("test_verifier_warns_only_for_the_loop_that_has_no_check_when_the_other_loop_has_a_was_seen_before_check", () => {
    const result = validateTestBlocks(createTwoLoopBlocks("items is empty"), createTwoLoopEdges());
    assert.equal(result.warnings.length, 1);
    assertHasLine(result.warnings, "Q_LOOP_TWO");
});

test("test_verifier_does_not_warn_for_a_loop_through_a_call_block_that_has_a_was_seen_before_check", () => {
    const result = collectLoopFindings(createCallLoopDiagram());
    const problemTexts: string[] = [];
    for (const line of result.problems)
        problemTexts.push(line.text);
    const warningTexts: string[] = [];
    for (const line of result.warnings)
        warningTexts.push(line.text);
    assert.deepEqual({ problems: problemTexts, warnings: warningTexts }, { problems: [], warnings: [] });
});

test("test_verifier_warns_for_a_loop_that_forgets_a_saved_value_of_its_was_seen_before_check", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "Q_LIMIT").note = "check: items was seen before";
    findTestBlock(blocks, "B_CHECK").note = "run: bun verify.ts {fixedList}<br/>limit: 5<br/>forgets: items";
    const result = validateTestBlocks(blocks, createPassingEdges());
    assertHasLine(result.warnings, "B_CHECK: this block forgets items, and the was seen before check of Q_LIMIT in the same loop reads items");
});

test("test_verifier_does_not_warn_for_a_loop_that_has_a_visit_check_and_a_was_seen_before_check", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "Q_EMPTY").note = "check: items was seen before";
    assert.deepEqual(validateTestBlocks(blocks, createPassingEdges()).warnings, []);
});
