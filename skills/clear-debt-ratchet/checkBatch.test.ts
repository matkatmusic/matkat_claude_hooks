// The order, the batch and the text of the Python check messages.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { formatBatch, getRuleOfMessage, selectBatch, RuleGroup } from "./checkBatch.ts";
import { createItem, createItems } from "./checkBatchTestHelpers.ts";

test("test_exactly_25_messages_leave_none_waiting", () => {
    const { batch, waitingCount } = selectBatch(createItems(25));
    assert.equal(batch.length, 25);
    assert.equal(waitingCount, 0);
    const text = formatBatch(batch, waitingCount).join("\n");
    assert.equal(text.includes("more after these"), false);
});

test("test_the_26th_message_waits", () => {
    const { batch, waitingCount } = selectBatch(createItems(26));
    assert.equal(batch.length, 25);
    assert.equal(waitingCount, 1);
    assert.ok(formatBatch(batch, waitingCount).at(-1)!.startsWith("1 more after these."));
});

test("test_one_function_with_30_messages_stays_in_one_batch", () => {
    const { batch, waitingCount } = selectBatch(createItems(30, { functionKey: "a.py:1" }));
    assert.equal(batch.length, 30);
    assert.equal(waitingCount, 0);
});

test("test_a_function_of_the_batch_brings_its_messages_of_other_rules", () => {
    const first = createItem(101, { group: RuleGroup.TooLong, rule: "long rule", functionKey: "a.py:1" });
    const later = createItem(102, { group: RuleGroup.Other, rule: "other rule", functionKey: "a.py:1" });
    // 24 messages of an earlier group, then the function: its two messages pass the limit
    const { batch } = selectBatch([...createItems(24, { group: RuleGroup.TestForm }), first, later]);
    assert.ok(batch.includes(first));
    assert.ok(batch.includes(later));
    assert.equal(batch.length, 26);
});

test("test_the_limit_holds_over_all_files", () => {
    const { batch, waitingCount } = selectBatch([...createItems(20), ...createItems(20, { path: "b.py", pathIndex: 1 })]);
    assert.equal(batch.length, 25);
    assert.equal(waitingCount, 15);
    const lines = formatBatch(batch, waitingCount);
    assert.ok(lines.indexOf("a.py") < lines.indexOf("b.py"));
});

test("test_the_groups_keep_the_work_order", () => {
    const groups = Object.values(RuleGroup);
    const items = [];
    for (let i = groups.length - 1; i >= 0; i--)
        items.push(createItem(groups.length - i, { group: groups[i], rule: groups[i] }));
    const rules: string[] = [];
    for (const item of selectBatch(items).batch)
        rules.push(item.rule);
    assert.deepEqual(rules, groups);
});

test("test_a_rule_sentence_prints_one_time_with_each_place", () => {
    const { batch } = selectBatch(createItems(3));
    const text = formatBatch(batch, 0).join("\n");
    assert.equal(text.split("a rule").length - 1, 1);
    assert.equal(text.split("line ").length - 1, 3);
});

test("test_one_line_with_two_rules_prints_two_times", () => {
    const items = [createItem(5, { rule: "first rule" }), createItem(5, { rule: "second rule" })];
    assert.equal(selectBatch(items).batch.length, 2);
});

test("test_a_repeated_message_counts_one_time", () => {
    assert.equal(selectBatch([createItem(5), createItem(5)]).batch.length, 1);
});

test("test_each_message_text_has_a_group", () => {
    assert.equal(getRuleOfMessage("A test file holds only imports and test_ functions.").group, RuleGroup.TestForm);
    assert.equal(getRuleOfMessage("Function 'a' has too many lines (18). Maximum allowed is 15.").group, RuleGroup.TooLong);
    assert.equal(getRuleOfMessage("Function names need a verb from FUNCTION_VERBS.").group, RuleGroup.FunctionName);
    assert.equal(getRuleOfMessage("Pass a named function, not an inline one.").group, RuleGroup.Calls);
    assert.equal(getRuleOfMessage("Put the condition in a named variable before the if.").group, RuleGroup.Calls);
    assert.equal(getRuleOfMessage("No global variables: move it.").group, RuleGroup.TopLevelVariable);
    assert.equal(getRuleOfMessage("F841 Local variable `x` is never used").group, RuleGroup.Other);
});

test("test_condition_message_has_the_calls_group", () => {
    assert.equal(getRuleOfMessage("Put the condition in a named const before the if or while.").group, RuleGroup.Calls);
});

test("test_two_functions_that_are_too_long_share_one_rule_sentence", () => {
    const first = getRuleOfMessage("Function 'a' has too many lines (18). Maximum allowed is 15.");
    const second = getRuleOfMessage("Function 'b' has too many lines (20). Maximum allowed is 15.");
    assert.equal(first.rule, second.rule);
});
