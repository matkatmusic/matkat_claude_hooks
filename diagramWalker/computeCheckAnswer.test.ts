import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createWalkState } from "./walkState.ts";
import { computeCheckAnswer } from "./computeCheckAnswer.ts";
import { createTwoDecisionDiagram, getLastCallCheck } from "./verifyTestHelpers.ts";

test("test_is_empty_check_answers_yes_for_a_value_with_no_line", () => {
    const state = createWalkState("/d.mmd", "B_START");
    state.savedValues.items = [];
    assert.equal(computeCheckAnswer("items is empty", "Q_A", state, createTwoDecisionDiagram()), true);
});

test("test_is_empty_check_answers_no_for_a_value_with_a_line", () => {
    const state = createWalkState("/d.mmd", "B_START");
    state.savedValues.items = ["a"];
    assert.equal(computeCheckAnswer("items is empty", "Q_A", state, createTwoDecisionDiagram()), false);
});

test("test_was_seen_before_check_answers_no_at_the_first_visit", () => {
    const state = createWalkState("/d.mmd", "B_START");
    state.savedValues.items = ["a", "b"];
    assert.equal(computeCheckAnswer("items was seen before", "Q_A", state, createTwoDecisionDiagram()), false);
});

test("test_was_seen_before_check_answers_yes_for_the_same_lines_in_another_order", () => {
    const state = createWalkState("/d.mmd", "B_START");
    const diagram = createTwoDecisionDiagram();
    state.savedValues.items = ["a", "b"];
    computeCheckAnswer("items was seen before", "Q_A", state, diagram);
    state.savedValues.items = ["b", "a"];
    assert.equal(computeCheckAnswer("items was seen before", "Q_A", state, diagram), true);
});

test("test_was_seen_before_check_answers_no_for_a_new_list", () => {
    const state = createWalkState("/d.mmd", "B_START");
    const diagram = createTwoDecisionDiagram();
    state.savedValues.items = ["a"];
    computeCheckAnswer("items was seen before", "Q_A", state, diagram);
    state.savedValues.items = ["a", "c"];
    assert.equal(computeCheckAnswer("items was seen before", "Q_A", state, diagram), false);
});

test("test_was_seen_before_check_keeps_the_lists_of_each_decision_apart", () => {
    const state = createWalkState("/d.mmd", "B_START");
    const diagram = createTwoDecisionDiagram();
    state.savedValues.items = ["a"];
    computeCheckAnswer("items was seen before", "Q_A", state, diagram);
    assert.equal(computeCheckAnswer("items was seen before", "Q_B", state, diagram), false);
});

test("test_visits_to_check_of_its_own_decision_answers_no_no_yes_for_a_limit_of_3", () => {
    const state = createWalkState("/d.mmd", "B_START");
    const diagram = createTwoDecisionDiagram();
    const answers: boolean[] = [];
    for (let visit = 1; visit <= 3; visit++) {
        state.visitCounts.Q_A = visit;
        answers.push(computeCheckAnswer("visits to Q_A reach 3", "Q_A", state, diagram));
    }
    assert.deepEqual(answers, [false, false, true]);
});

test("test_visits_to_check_still_answers_yes_for_a_visit_count_of_the_limit_plus_1", () => {
    const state = createWalkState("/d.mmd", "B_START");
    state.visitCounts.Q_A = 4;
    assert.equal(computeCheckAnswer("visits to Q_A reach 3", "Q_A", state, createTwoDecisionDiagram()), true);
});

test("test_visits_to_check_reads_the_count_of_another_decision", () => {
    const state = createWalkState("/d.mmd", "B_START");
    state.visitCounts.Q_A = 3;
    state.visitCounts.Q_B = 1;
    assert.equal(computeCheckAnswer("visits to Q_A reach 3", "Q_B", state, createTwoDecisionDiagram()), true);
});

test("test_visits_to_check_answers_no_for_a_decision_that_the_walk_came_to_0_times", () => {
    const state = createWalkState("/d.mmd", "B_START");
    assert.equal(computeCheckAnswer("visits to Q_A reach 1", "Q_B", state, createTwoDecisionDiagram()), false);
});

test("test_visits_to_check_throws_for_a_decision_that_the_diagram_does_not_have", () => {
    const state = createWalkState("/d.mmd", "B_START");
    function computeMissingDecisionCheck(): void {
        computeCheckAnswer("visits to Q_NONE reach 3", "Q_A", state, createTwoDecisionDiagram());
    }
    assert.throws(computeMissingDecisionCheck, /no decision named Q_NONE/);
});

test("test_visits_to_check_throws_for_a_name_of_a_block_that_is_not_a_decision", () => {
    const state = createWalkState("/d.mmd", "B_START");
    function computeNotDecisionCheck(): void {
        computeCheckAnswer("visits to B_START reach 3", "Q_A", state, createTwoDecisionDiagram());
    }
    assert.throws(computeNotDecisionCheck, /no decision named B_START/);
});

test("test_visits_to_check_throws_for_a_visit_limit_below_one", () => {
    const state = createWalkState("/d.mmd", "B_START");
    function computeLimitZeroCheck(): void {
        computeCheckAnswer("visits to Q_A reach 0", "Q_A", state, createTwoDecisionDiagram());
    }
    assert.throws(computeLimitZeroCheck, /visit limit/);
});

test("test_visits_to_check_throws_for_a_visit_limit_that_is_not_a_whole_number", () => {
    const state = createWalkState("/d.mmd", "B_START");
    function computeFractionLimitCheck(): void {
        computeCheckAnswer("visits to Q_A reach 2.5", "Q_A", state, createTwoDecisionDiagram());
    }
    assert.throws(computeFractionLimitCheck, /visit limit/);
});

test("test_last_call_check_answers_yes_when_the_last_call_ended_complete", () => {
    const state = createWalkState("/d.mmd", "B_START");
    state.savedValues.lastCallEnd = ["complete"];
    assert.equal(computeCheckAnswer(getLastCallCheck(), "Q_A", state, createTwoDecisionDiagram()), true);
});

test("test_last_call_check_answers_no_when_the_last_call_ended_stopped", () => {
    const state = createWalkState("/d.mmd", "B_START");
    state.savedValues.lastCallEnd = ["stopped"];
    assert.equal(computeCheckAnswer(getLastCallCheck(), "Q_A", state, createTwoDecisionDiagram()), false);
});

test("test_last_call_check_throws_when_no_call_has_ended", () => {
    const state = createWalkState("/d.mmd", "B_START");
    function computeNoCallCheck(): void {
        computeCheckAnswer(getLastCallCheck(), "Q_A", state, createTwoDecisionDiagram());
    }
    assert.throws(computeNoCallCheck, /no saved value named lastCallEnd/);
});

test("test_old_visits_reach_form_throws_as_an_unknown_check", () => {
    const state = createWalkState("/d.mmd", "B_START");
    function computeOldFormCheck(): void {
        computeCheckAnswer("visits reach 3", "Q_A", state, createTwoDecisionDiagram());
    }
    assert.throws(computeOldFormCheck, /unknown check/);
});

test("test_check_throws_for_a_saved_value_that_has_no_value", () => {
    const state = createWalkState("/d.mmd", "B_START");
    function computeMissingValueCheck(): void {
        computeCheckAnswer("items is empty", "Q_A", state, createTwoDecisionDiagram());
    }
    assert.throws(computeMissingValueCheck, /no saved value named items/);
});

test("test_check_throws_for_a_check_text_that_the_walker_cannot_answer", () => {
    const state = createWalkState("/d.mmd", "B_START");
    function computeUnknownCheck(): void {
        computeCheckAnswer("the sky is blue", "Q_A", state, createTwoDecisionDiagram());
    }
    assert.throws(computeUnknownCheck, /unknown check/);
});
