import { test } from "node:test";
import { strict as assert } from "node:assert";
import { assertHasLine, createPassingBlocks, createPassingEdges, findTestBlock, removeTestEdge, validateTestBlocks } from "./verifyTestHelpers.ts";

test("test_verifier_reports_an_arrow_of_a_decision_that_goes_to_a_block_that_is_no_choice", () => {
    const edges = [...createPassingEdges(), ["Q_EMPTY", "B_CHECK"]];
    assertHasLine(validateTestBlocks(createPassingBlocks(), edges).problems, "Q_EMPTY: an arrow of a decision must go to a choice block, and B_CHECK is not one");
});

test("test_verifier_reports_a_decision_with_only_one_choice", () => {
    const edges = removeTestEdge(createPassingEdges(), "Q_EMPTY", "Q_EMPTY_N");
    assertHasLine(validateTestBlocks(createPassingBlocks(), edges).problems, "Q_EMPTY: a decision needs 2 or more choices and has 1");
});

test("test_verifier_reports_two_choices_with_the_same_text", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "Q_EMPTY_N").label = "Yes";
    assertHasLine(validateTestBlocks(blocks, createPassingEdges()).problems, "Q_EMPTY: two choices have the same text: Yes");
});

test("test_verifier_reports_a_check_text_that_is_none_of_the_four_forms", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "Q_EMPTY").note = "check: the sky is blue";
    assertHasLine(validateTestBlocks(blocks, createPassingEdges()).problems, "Q_EMPTY: the check: text is none of the 4 forms: the sky is blue");
});

test("test_verifier_reports_the_old_visits_reach_form_as_none_of_the_four_forms", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "Q_LIMIT").note = "check: visits reach 3";
    assertHasLine(validateTestBlocks(blocks, createPassingEdges()).problems, "Q_LIMIT: the check: text is none of the 4 forms: visits reach 3");
});

test("test_verifier_reports_a_check_decision_with_a_third_choice", () => {
    const blocks = [...createPassingBlocks(), { id: "Q_EMPTY_X", className: "No-path", label: "Maybe" }];
    const edges = [...createPassingEdges(), ["Q_EMPTY", "Q_EMPTY_X"], ["Q_EMPTY_X", "B_EXIT_STOPPED"]];
    assertHasLine(validateTestBlocks(blocks, edges).problems, "Q_EMPTY: the choices of a check: decision must be exactly Yes and No");
});

test("test_verifier_reports_a_visit_check_that_names_a_block_that_does_not_exist", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "Q_LIMIT").note = "check: visits to Q_NOWHERE reach 3";
    assertHasLine(validateTestBlocks(blocks, createPassingEdges()).problems, "Q_LIMIT: the check names Q_NOWHERE, and that is no decision of this diagram");
});

test("test_verifier_reports_a_visit_check_that_names_a_block_that_is_no_decision", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "Q_LIMIT").note = "check: visits to B_LIST reach 3";
    assertHasLine(validateTestBlocks(blocks, createPassingEdges()).problems, "Q_LIMIT: the check names B_LIST, and that is no decision of this diagram");
});

test("test_verifier_reports_a_visit_limit_of_zero", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "Q_LIMIT").note = "check: visits to Q_LIMIT reach 0";
    assertHasLine(validateTestBlocks(blocks, createPassingEdges()).problems, "Q_LIMIT: the visit limit must be a whole number of 1 or more, and is: 0");
});

test("test_verifier_reports_a_visit_limit_that_is_not_a_whole_number", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "Q_LIMIT").note = "check: visits to Q_LIMIT reach 2.5";
    assertHasLine(validateTestBlocks(blocks, createPassingEdges()).problems, "Q_LIMIT: the visit limit must be a whole number of 1 or more, and is: 2.5");
});

test("test_verifier_reports_an_ask_decision_with_no_none_of_these_fit_choice", () => {
    const edges = removeTestEdge(createPassingEdges(), "Q_ASK", "Q_ASK_NONE");
    assertHasLine(validateTestBlocks(createPassingBlocks(), edges).problems, "Q_ASK: an ask: decision needs a choice with the text None of these fit and the class None-fit-path");
});

test("test_verifier_reports_a_none_of_these_fit_choice_with_the_wrong_class", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "Q_ASK_NONE").className = "No-path";
    assertHasLine(validateTestBlocks(blocks, createPassingEdges()).problems, "Q_ASK: an ask: decision needs a choice with the text None of these fit and the class None-fit-path");
});

test("test_verifier_reports_a_none_fit_path_block_that_leads_to_a_block_that_is_not_exit_stopped", () => {
    const edges = [...removeTestEdge(createPassingEdges(), "Q_ASK_NONE", "B_EXIT_STOPPED"), ["Q_ASK_NONE", "B_EXIT_COMPLETE"]];
    assertHasLine(validateTestBlocks(createPassingBlocks(), edges).problems, "Q_ASK_NONE: a None-fit-path block must lead to an Exit-stopped block");
});

test("test_verifier_passes_a_check_decision_that_reads_the_visits_of_another_decision", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "Q_LIMIT").note = "check: visits to Q_ASK reach 3";
    assert.deepEqual(validateTestBlocks(blocks, createPassingEdges()).problems, []);
});
