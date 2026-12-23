import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildDiagramText, buildPromptNote } from "./walkDiagramTestHelpers.ts";
import { assertHasLine, createPassingBlocks, createPassingEdges, findTestBlock, removeTestEdge, validateDiagramText, validateTestBlocks } from "./verifyTestHelpers.ts";

test("test_verifier_passes_the_passing_diagram_with_no_problem_and_no_warning", () => {
    const result = validateTestBlocks(createPassingBlocks(), createPassingEdges());
    // assert.deepEqual(result, { problems: [], warnings: [], problemPlaces: [], warningPlaces: [] });
    assert.deepEqual(result, { problems: [], warnings: [], problemPlaces: [], warningPlaces: [], endlessLoops: [] });
});

test("test_verifier_reports_a_block_with_no_class", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_CHECK").className = "";
    assertHasLine(validateTestBlocks(blocks, createPassingEdges()).problems, "B_CHECK: the block has no class");
});

test("test_verifier_reports_a_block_with_two_classes", () => {
    const text = buildDiagramText(createPassingBlocks(), createPassingEdges()) + "  class B_CHECK Agent-task\n";
    assertHasLine(validateDiagramText(text).problems, "B_CHECK: the block has more than one class: Command, Agent-task");
});

test("test_verifier_reports_a_class_that_is_not_in_the_table", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_CHECK").className = "Magic";
    assertHasLine(validateTestBlocks(blocks, createPassingEdges()).problems, "B_CHECK: the class Magic is not in the Block kinds table");
});

test("test_verifier_reports_a_keyword_that_the_class_does_not_allow", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_FIX").note = `${buildPromptNote("Fix {items}")}<br/>run: bun x.ts<br/>saves: fixedList`;
    assertHasLine(validateTestBlocks(blocks, createPassingEdges()).problems, "B_FIX: the class Agent-task does not allow the keyword run:");
});

test("test_verifier_passes_a_note_line_that_continues_the_line_before_it", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_EXIT_COMPLETE").note = "result: Done {repoFolder}<br/>Then rest.";
    assert.deepEqual(validateTestBlocks(blocks, createPassingEdges()).problems, []);
});

test("test_verifier_reports_a_note_line_with_no_keyword_before_it", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_FIX").note = `Fix it<br/>${buildPromptNote("Fix {items}")}<br/>saves: fixedList`;
    assertHasLine(validateTestBlocks(blocks, createPassingEdges()).problems, "B_FIX: this note line has no keyword before it: Fix it");
});

test("test_verifier_reports_a_decision_with_no_check_and_no_ask", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "Q_EMPTY").note = "";
    assertHasLine(validateTestBlocks(blocks, createPassingEdges()).problems, "Q_EMPTY: a decision needs exactly one check: line or ask: line");
});

test("test_verifier_reports_a_block_with_two_arrows_out_where_one_is_needed", () => {
    const edges = [...createPassingEdges(), ["B_CHECK", "B_EXIT_STOPPED"]];
    assertHasLine(validateTestBlocks(createPassingBlocks(), edges).problems, "B_CHECK: the block needs 1 arrows out and has 2");
});

test("test_verifier_reports_a_block_with_no_arrow_out_where_one_is_needed", () => {
    const edges = removeTestEdge(createPassingEdges(), "B_CHECK", "B_LIST");
    assertHasLine(validateTestBlocks(createPassingBlocks(), edges).problems, "B_CHECK: the block needs 1 arrows out and has 0");
});

test("test_verifier_reports_an_arrow_that_leaves_an_exit_block", () => {
    const edges = [...createPassingEdges(), ["B_EXIT_STOPPED", "B_LIST"]];
    assertHasLine(validateTestBlocks(createPassingBlocks(), edges).problems, "B_EXIT_STOPPED: the block needs 0 arrows out and has 1");
});

test("test_verifier_reports_a_run_line_with_no_limit_line", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_LIST").note = "run: bun list.ts {repoFolder}<br/>saves: items";
    assertHasLine(validateTestBlocks(blocks, createPassingEdges()).problems, "B_LIST: the run: line needs a limit: line");
});

test("test_verifier_reports_a_limit_that_is_zero", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_LIST").note = "run: bun list.ts {repoFolder}<br/>limit: 0<br/>saves: items";
    assertHasLine(validateTestBlocks(blocks, createPassingEdges()).problems, "B_LIST: the limit: line must be a whole number of 1 or more");
});

test("test_verifier_reports_a_limit_that_is_not_a_whole_number", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_LIST").note = "run: bun list.ts {repoFolder}<br/>limit: 2.5<br/>saves: items";
    assertHasLine(validateTestBlocks(blocks, createPassingEdges()).problems, "B_LIST: the limit: line must be a whole number of 1 or more");
});

test("test_verifier_reports_a_command_saves_line_with_two_names", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_LIST").note = "run: bun list.ts {repoFolder}<br/>limit: 5<br/>saves: items, more";
    assertHasLine(validateTestBlocks(blocks, createPassingEdges()).problems, "B_LIST: the saves: line of a Command block needs exactly one name");
});

test("test_verifier_reports_a_command_block_with_no_run_line", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_CHECK").note = "limit: 5";
    assertHasLine(validateTestBlocks(blocks, createPassingEdges()).problems, "B_CHECK: the class Command needs a run: line");
});

test("test_verifier_reports_a_command_block_with_a_run_line_that_has_no_text", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_CHECK").note = "run:<br/>limit: 5";
    assertHasLine(validateTestBlocks(blocks, createPassingEdges()).problems, "B_CHECK: the class Command needs a run: line");
});

// test("test_verifier_reports_an_agent_task_block_with_no_do_line", () => {
//     const blocks = createPassingBlocks();
//     findTestBlock(blocks, "B_FIX").note = "saves: fixedList";
//     assertHasLine(validateTestBlocks(blocks, createPassingEdges()).problems, "B_FIX: the class Agent-task needs a do: line");
// });

test("test_verifier_reports_an_agent_task_block_with_no_prompt_line", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_FIX").note = "saves: fixedList";
    assertHasLine(validateTestBlocks(blocks, createPassingEdges()).problems, "B_FIX: the class Agent-task needs a prompt: line");
});

test("test_verifier_reports_a_call_block_with_no_call_line", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_FIX").className = "Call";
    findTestBlock(blocks, "B_FIX").note = "passes: items";
    assertHasLine(validateTestBlocks(blocks, createPassingEdges()).problems, "B_FIX: the class Call needs a call: line");
});

test("test_verifier_reports_an_exit_complete_block_with_no_result_line", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_EXIT_COMPLETE").note = "";
    assertHasLine(validateTestBlocks(blocks, createPassingEdges()).problems, "B_EXIT_COMPLETE: the class Exit-complete needs a result: line");
});

test("test_verifier_reports_an_exit_stopped_block_with_no_result_line", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_EXIT_STOPPED").note = "";
    assertHasLine(validateTestBlocks(blocks, createPassingEdges()).problems, "B_EXIT_STOPPED: the class Exit-stopped needs a result: line");
});

test("test_verifier_reports_an_arrow_to_a_block_that_has_no_label_line", () => {
    const edges = [...removeTestEdge(createPassingEdges(), "B_CHECK", "B_LIST"), ["B_CHECK", "B_GHOST"]];
    assertHasLine(validateTestBlocks(createPassingBlocks(), edges).problems, "B_GHOST: this block has no label line");
});
