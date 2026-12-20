import { test } from "node:test";
import { strict as assert } from "node:assert";
import { CheckKind, parseCheckText } from "./parseCheckText.ts";

test("test_parse_check_text_reads_an_is_empty_check", () => {
    assert.deepEqual(parseCheckText("debtList is empty"), { kind: CheckKind.IsEmpty, savedValueName: "debtList" });
});

test("test_parse_check_text_reads_a_was_seen_before_check", () => {
    assert.deepEqual(parseCheckText("debtList was seen before"), { kind: CheckKind.SeenBefore, savedValueName: "debtList" });
});

test("test_parse_check_text_reads_a_visits_to_check_with_the_decision_and_the_limit_text", () => {
    assert.deepEqual(parseCheckText("visits to Q_A reach 2.5"), { kind: CheckKind.VisitsTo, decisionName: "Q_A", visitLimitText: "2.5" });
});

test("test_parse_check_text_reads_the_last_call_check", () => {
    assert.deepEqual(parseCheckText("last 'call:' exited through its Exit-complete block"), { kind: CheckKind.LastCallComplete });
});

test("test_parse_check_text_gives_undefined_for_the_old_visits_reach_form", () => {
    assert.equal(parseCheckText("visits reach 3"), undefined);
});

test("test_parse_check_text_gives_undefined_for_a_text_that_is_none_of_the_forms", () => {
    assert.equal(parseCheckText("the sky is blue"), undefined);
});
