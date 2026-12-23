import { test } from "node:test";
import { strict as assert } from "node:assert";
import { executeListProgram } from "./listOperationsTestHelpers.ts";

test("test_listAbsence_prints_none_for_an_empty_list", () => {
    // No argument is an empty list.
    const runWithNoArgument = executeListProgram("listAbsence.ts", []);
    assert.deepEqual([runWithNoArgument.status, runWithNoArgument.stdout], [0, "none\n"]);
    // An empty argument is an empty list.
    const runWithEmptyArgument = executeListProgram("listAbsence.ts", [[]]);
    assert.deepEqual([runWithEmptyArgument.status, runWithEmptyArgument.stdout], [0, "none\n"]);
    // An argument of only line breaks is an empty list.
    const runWithLineBreaks = executeListProgram("listAbsence.ts", [["", "", ""]]);
    assert.deepEqual([runWithLineBreaks.status, runWithLineBreaks.stdout], [0, "none\n"]);
});

test("test_listAbsence_prints_nothing_for_a_list_with_lines", () => {
    // A list with two lines prints nothing.
    const run = executeListProgram("listAbsence.ts", [["a", "b"]]);
    assert.deepEqual([run.status, run.stdout], [0, ""]);
});

test("test_listAbsence_fails_when_it_gets_more_than_one_list", () => {
    // Two arguments make the program stop with a failure and print no answer.
    const run = executeListProgram("listAbsence.ts", [["a"], ["b"]]);
    assert.notEqual(run.status, 0);
    assert.equal(run.stdout, "");
});
