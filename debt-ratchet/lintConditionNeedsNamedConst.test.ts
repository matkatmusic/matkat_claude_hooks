import { test } from "node:test";
import { strict as assert } from "node:assert";
import { listConditionMessages, countRestrictedSyntaxMessages } from "./lintConditionTestHelpers.ts";

test("test_if_condition_of_45_characters_with_one_and_operator_passes", () => {
    const condition = "firstValueIsLargeEnough && secondValueIsSmall";
    assert.equal(condition.length, 45);
    assert.equal(listConditionMessages("if", condition).length, 0);
});

test("test_if_condition_of_51_characters_with_no_operator_is_debt", () => {
    const condition = "x".repeat(51);
    assert.equal(listConditionMessages("if", condition).length, 1);
});

test("test_if_condition_of_50_characters_passes", () => {
    const condition = "x".repeat(50);
    assert.equal(listConditionMessages("if", condition).length, 0);
});

test("test_if_condition_with_two_and_operators_is_debt", () => {
    assert.equal(listConditionMessages("if", "a && b && c").length, 1);
});

test("test_if_condition_with_or_inside_parentheses_then_and_is_debt", () => {
    assert.equal(listConditionMessages("if", "(a || b) && c").length, 1);
});

test("test_if_condition_with_and_then_or_inside_parentheses_is_debt", () => {
    assert.equal(listConditionMessages("if", "a && (b || c)").length, 1);
});

test("test_if_condition_with_nullish_operator_and_one_and_operator_passes", () => {
    assert.equal(listConditionMessages("if", "(a ?? b) && c").length, 0);
});

test("test_if_condition_with_one_function_call_passes", () => {
    assert.equal(listConditionMessages("if", "block.isEnabled()").length, 0);
});

test("test_if_condition_with_two_function_calls_and_one_operator_passes", () => {
    assert.equal(listConditionMessages("if", "funcA(x) == 1 && funcB(y) == 2").length, 0);
});

test("test_if_condition_with_one_function_call_adds_no_restricted_syntax_message", () => {
    const withoutCall = "export function getSample(): void {\n    if (isReady)\n        return;\n}\n";
    const withCall = "export function getSample(): void {\n    if (block.isEnabled())\n        return;\n}\n";
    assert.equal(countRestrictedSyntaxMessages(withCall), countRestrictedSyntaxMessages(withoutCall));
});

test("test_if_condition_with_one_and_operator_adds_no_restricted_syntax_message", () => {
    const withoutOperator = "export function getSample(): void {\n    if (isReady)\n        return;\n}\n";
    const withOperator = "export function getSample(): void {\n    if (isReady && isOpen)\n        return;\n}\n";
    assert.equal(countRestrictedSyntaxMessages(withOperator), countRestrictedSyntaxMessages(withoutOperator));
});

test("test_while_condition_of_45_characters_with_one_and_operator_passes", () => {
    assert.equal(listConditionMessages("while", "firstValueIsLargeEnough && secondValueIsSmall").length, 0);
});

test("test_while_condition_of_51_characters_with_no_operator_is_debt", () => {
    assert.equal(listConditionMessages("while", "x".repeat(51)).length, 1);
});

test("test_while_condition_with_two_and_operators_is_debt", () => {
    assert.equal(listConditionMessages("while", "a && b && c").length, 1);
});

test("test_while_condition_with_or_inside_parentheses_then_and_is_debt", () => {
    assert.equal(listConditionMessages("while", "(a || b) && c").length, 1);
});

test("test_while_condition_with_one_function_call_passes", () => {
    assert.equal(listConditionMessages("while", "block.isEnabled()").length, 0);
});

test("test_and_operator_inside_an_arrow_callback_is_still_debt", () => {
    const withoutOperator = "export function getSample(): void {\n    run((item) => item.first);\n}\n";
    const withOperator = "export function getSample(): void {\n    run((item) => item.first && item.second);\n}\n";
    assert.equal(countRestrictedSyntaxMessages(withOperator), countRestrictedSyntaxMessages(withoutOperator) + 1);
});
