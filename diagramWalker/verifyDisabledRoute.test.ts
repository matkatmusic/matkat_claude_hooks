import { test } from "node:test";
import { createCalleeTextWithReturns, findTestBlock } from "./verifyTestHelpers.ts";
import { assertHasNoRouteProblem, assertHasRouteProblem, createCallerBlocks, disablePassingBlock, disablePassingDecision, validateCallerBlocks, validatePassingDiagramWithChange } from "./verifyDisabledTestHelpers.ts";

test("test_verifier_refuses_a_disabled_decision_with_no_route_when_disabled", () => {
    const result = validatePassingDiagramWithChange((blocks) => disablePassingBlock(blocks, "Q_LIMIT"));
    assertHasRouteProblem(result.problems, "Q_LIMIT");
});

test("test_verifier_accepts_a_route_when_disabled_that_is_an_immediate_next_block", () => {
    const result = validatePassingDiagramWithChange((blocks) => disablePassingDecision(blocks, "Q_LIMIT", "Q_LIMIT_N"));
    assertHasNoRouteProblem(result.problems);
});

test("test_verifier_refuses_a_route_when_disabled_that_is_a_block_of_the_diagram_but_not_a_next_block", () => {
    const result = validatePassingDiagramWithChange((blocks) => disablePassingDecision(blocks, "Q_LIMIT", "B_FIX"));
    assertHasRouteProblem(result.problems, "Q_LIMIT");
});

test("test_verifier_refuses_a_route_when_disabled_that_names_no_block_of_the_diagram", () => {
    const result = validatePassingDiagramWithChange((blocks) => disablePassingDecision(blocks, "Q_LIMIT", "Q_NOT_THERE"));
    assertHasRouteProblem(result.problems, "Q_LIMIT");
});

test("test_verifier_refuses_a_route_when_disabled_that_is_a_choice_of_another_decision", () => {
    const result = validatePassingDiagramWithChange((blocks) => disablePassingDecision(blocks, "Q_LIMIT", "Q_EMPTY_Y"));
    assertHasRouteProblem(result.problems, "Q_LIMIT");
});

test("test_verifier_refuses_a_route_when_disabled_that_is_a_number", () => {
    const result = validatePassingDiagramWithChange((blocks) => disablePassingDecision(blocks, "Q_LIMIT", 5));
    assertHasRouteProblem(result.problems, "Q_LIMIT");
});

test("test_verifier_refuses_a_route_when_disabled_that_is_null", () => {
    const result = validatePassingDiagramWithChange((blocks) => disablePassingDecision(blocks, "Q_LIMIT", null));
    assertHasRouteProblem(result.problems, "Q_LIMIT");
});

test("test_verifier_refuses_a_route_when_disabled_on_a_decision_with_no_enabled_key", () => {
    const result = validatePassingDiagramWithChange((blocks) => {
        findTestBlock(blocks, "Q_LIMIT").routeWhenDisabled = "Q_LIMIT_N";
    });
    assertHasRouteProblem(result.problems, "Q_LIMIT");
});

test("test_verifier_refuses_a_route_when_disabled_on_a_decision_with_enabled_true", () => {
    const result = validatePassingDiagramWithChange((blocks) => {
        const decision = findTestBlock(blocks, "Q_LIMIT");
        decision.enabled = true;
        decision.routeWhenDisabled = "Q_LIMIT_N";
    });
    assertHasRouteProblem(result.problems, "Q_LIMIT");
});

test("test_verifier_refuses_a_route_when_disabled_on_a_command", () => {
    const result = validatePassingDiagramWithChange((blocks) => {
        findTestBlock(blocks, "B_LIST").routeWhenDisabled = "Q_EMPTY";
    });
    assertHasRouteProblem(result.problems, "B_LIST");
});

test("test_verifier_refuses_a_route_when_disabled_on_a_disabled_command", () => {
    const result = validatePassingDiagramWithChange((blocks) => {
        const command = findTestBlock(blocks, "B_LIST");
        command.enabled = false;
        command.routeWhenDisabled = "Q_EMPTY";
    });
    assertHasRouteProblem(result.problems, "B_LIST");
});

test("test_verifier_refuses_a_route_when_disabled_on_an_agent_task", () => {
    const result = validatePassingDiagramWithChange((blocks) => {
        findTestBlock(blocks, "B_FIX").routeWhenDisabled = "B_CHECK";
    });
    assertHasRouteProblem(result.problems, "B_FIX");
});

test("test_verifier_refuses_a_route_when_disabled_on_a_disabled_call", () => {
    const blocks = createCallerBlocks();
    const callBlock = findTestBlock(blocks, "B_CALL");
    callBlock.enabled = false;
    callBlock.routeWhenDisabled = "Q_CALLED";
    assertHasRouteProblem(validateCallerBlocks(blocks, createCalleeTextWithReturns()).problems, "B_CALL");
});
