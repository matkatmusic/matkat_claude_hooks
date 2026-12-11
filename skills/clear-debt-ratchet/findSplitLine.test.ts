#!/usr/bin/env bun
// findSplitLine gives the blank line where a long file is cut, or undefined.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { findSplitLine } from "./findSplitLine.ts";
import { createSource, formatFunction, formatFunctions } from "./splitTestHelper.ts";

test("test_the_cut_is_above_the_last_whole_function_in_the_limit", () => {
    // 13 functions of 14 lines: function 10 ends at line 149, its signature is line 136
    assert.equal(findSplitLine(createSource(formatFunctions(13, 14)), 150), 135);
});

test("test_a_blank_line_in_a_function_body_is_not_a_cut", () => {
    // the second function touches the third one, and the second one has a blank body line
    const second = "export function getTwo(): number {\n\n    return 2;\n}";
    const text = [formatFunction("getOne", 5), "", second, formatFunction("getThree", 5), ""].join("\n");
    // the cut goes up to the blank line above the second function
    assert.equal(findSplitLine(createSource(text), 15), 6);
});

test("test_a_class_method_does_not_count", () => {
    // the only braces at the signature level are of the class
    const text = "export class Box {\n    getSize(): number {\n        return 1;\n    }\n\n    getName(): number {\n        return 2;\n    }\n}\n";
    assert.equal(findSplitLine(createSource(text), 7), undefined);
});

test("test_an_interface_brace_counts_as_an_end", () => {
    // the interface below the last function moves with that function
    const text = [formatFunction("getOne", 4), "", formatFunction("getTwo", 4), "", "export interface Box {", "    size: number;", "}", ""].join("\n");
    assert.equal(findSplitLine(createSource(text), 13), 5);
});

test("test_a_signature_of_more_lines_is_found", () => {
    const second = "export function getSum(\n    first: number,\n    second: number,\n): number {\n    return first + second;\n}";
    const text = [formatFunction("getOne", 4), "", second, ""].join("\n");
    assert.equal(findSplitLine(createSource(text), 11), 5);
});

test("test_one_long_function_has_no_cut", () => {
    const text = `import { join } from "node:path";\n\n${formatFunction("getOne", 30)}\n`;
    assert.equal(findSplitLine(createSource(text), 10), undefined);
});

test("test_a_cut_that_leaves_only_imports_is_no_cut", () => {
    // the first function is short, the second one is longer than the limit
    const text = `import { join } from "node:path";\n\n${formatFunction("getOne", 4)}\n${formatFunction("getTwo", 30)}\n`;
    assert.equal(findSplitLine(createSource(text), 10), undefined);
});

// The start block now stays in the old file, so it does not stop a cut.
// test("test_start_code_at_the_end_has_no_cut", () => {
//     const text = `${formatFunctions(3, 5)}\nif (import.meta.main) {\n    getValue1();\n}\n`;
//     assert.equal(findSplitLine(createSource(text), 14), undefined);
// });

test("test_the_start_block_at_the_end_does_not_stop_the_cut", () => {
    const text = `${formatFunctions(3, 5)}\nif (import.meta.main) {\n    getValue1();\n}\n`;
    assert.equal(findSplitLine(createSource(text), 18), 12);
});

test("test_other_start_code_at_the_end_has_no_cut", () => {
    for (const startCode of ["getValue1();", "if (getValue1()) {\n    getValue2();\n}"]) {
        const text = `${formatFunctions(3, 5)}\n${startCode}\n`;
        assert.equal(findSplitLine(createSource(text), 14), undefined, startCode);
    }
});
