import { test } from "node:test";
import { strict as assert } from "node:assert";
import { assertHasLine, createCalleeTextWithReturns, findTestBlock } from "./verifyTestHelpers.ts";
import { assertHasNoLine, createCallerBlocks, disablePassingBlock, disablePassingDecision, validateCallerBlocks, validateDisabledCallerWithGoodCallee, validatePassingDiagramWithChange } from "./verifyDisabledTestHelpers.ts";

test("test_verifier_refuses_enabled_false_on_an_enter_block", () => {
    const result = validatePassingDiagramWithChange((blocks) => disablePassingBlock(blocks, "B_START"));
    assertHasLine(result.problems, "B_START: the class Enter cannot be disabled");
});

test("test_verifier_refuses_enabled_false_on_a_yes_path_block", () => {
    const result = validatePassingDiagramWithChange((blocks) => disablePassingBlock(blocks, "Q_EMPTY_Y"));
    assertHasLine(result.problems, "Q_EMPTY_Y: the class Yes-path cannot be disabled");
});

test("test_verifier_refuses_enabled_false_on_a_no_path_block", () => {
    const result = validatePassingDiagramWithChange((blocks) => disablePassingBlock(blocks, "Q_EMPTY_N"));
    assertHasLine(result.problems, "Q_EMPTY_N: the class No-path cannot be disabled");
});

test("test_verifier_refuses_enabled_false_on_a_none_fit_path_block", () => {
    const result = validatePassingDiagramWithChange((blocks) => disablePassingBlock(blocks, "Q_ASK_NONE"));
    assertHasLine(result.problems, "Q_ASK_NONE: the class None-fit-path cannot be disabled");
});

test("test_verifier_refuses_enabled_false_on_an_exit_complete_block", () => {
    const result = validatePassingDiagramWithChange((blocks) => disablePassingBlock(blocks, "B_EXIT_COMPLETE"));
    assertHasLine(result.problems, "B_EXIT_COMPLETE: the class Exit-complete cannot be disabled");
});

test("test_verifier_refuses_enabled_false_on_an_exit_stopped_block", () => {
    const result = validatePassingDiagramWithChange((blocks) => disablePassingBlock(blocks, "B_EXIT_STOPPED"));
    assertHasLine(result.problems, "B_EXIT_STOPPED: the class Exit-stopped cannot be disabled");
});

test("test_verifier_does_not_refuse_the_class_of_a_disabled_command", () => {
    const result = validatePassingDiagramWithChange((blocks) => disablePassingBlock(blocks, "B_LIST"));
    assertHasNoLine(result.problems, "cannot be disabled");
});

test("test_verifier_does_not_refuse_the_class_of_a_disabled_agent_task", () => {
    const result = validatePassingDiagramWithChange((blocks) => disablePassingBlock(blocks, "B_FIX"));
    assertHasNoLine(result.problems, "cannot be disabled");
});

test("test_verifier_does_not_refuse_the_class_of_a_disabled_decision", () => {
    const result = validatePassingDiagramWithChange((blocks) => disablePassingDecision(blocks, "Q_LIMIT", "Q_LIMIT_N"));
    assertHasNoLine(result.problems, "cannot be disabled");
});

test("test_verifier_does_not_refuse_the_class_of_a_disabled_call", () => {
    const result = validateDisabledCallerWithGoodCallee();
    assertHasNoLine(result.problems, "cannot be disabled");
});

test("test_verifier_accepts_enabled_true_on_an_exit_block_with_no_problem_line", () => {
    const result = validatePassingDiagramWithChange((blocks) => {
        findTestBlock(blocks, "B_EXIT_COMPLETE").enabled = true;
    });
    // assert.deepEqual(result, { problems: [], warnings: [], problemPlaces: [], warningPlaces: [] });
    assert.deepEqual(result, { problems: [], warnings: [], problemPlaces: [], warningPlaces: [], endlessLoops: [] });
});

test("test_verifier_accepts_enabled_true_on_a_command_with_no_problem_line", () => {
    const result = validatePassingDiagramWithChange((blocks) => {
        findTestBlock(blocks, "B_LIST").enabled = true;
    });
    // assert.deepEqual(result, { problems: [], warnings: [], problemPlaces: [], warningPlaces: [] });
    assert.deepEqual(result, { problems: [], warnings: [], problemPlaces: [], warningPlaces: [], endlessLoops: [] });
});

test("test_verifier_accepts_enabled_true_on_a_call_with_no_problem_line", () => {
    const blocks = createCallerBlocks();
    findTestBlock(blocks, "B_CALL").enabled = true;
    // assert.deepEqual(validateCallerBlocks(blocks, createCalleeTextWithReturns()), { problems: [], warnings: [], problemPlaces: [], warningPlaces: [] });
    assert.deepEqual(validateCallerBlocks(blocks, createCalleeTextWithReturns()), { problems: [], warnings: [], problemPlaces: [], warningPlaces: [], endlessLoops: [] });
});
