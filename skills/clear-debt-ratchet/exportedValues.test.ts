// listExportedValues lists each exported top-level value with its lines.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import ts from "typescript";
import { listExportedValues, type ExportedValue } from "./exportedValues.ts";

function getExportedValues(lines: string[]): ExportedValue[] {
    // No parent pointers: the function must not need them.
    return listExportedValues(ts.createSourceFile("a.ts", lines.join("\n"), ts.ScriptTarget.ES2022));
}

function assertExportedConstIsListedWithItsLine(): void {
    // A comment and another statement sit above the exported const.
    const values = getExportedValues(["// About the limit.", "const other = 1;", "export const LIMIT = 3;"]);
    // The list holds the const, with line numbers that count from 1.
    assert.deepEqual(values, [{ name: "LIMIT", firstLine: 3, lastLine: 3 }]);
}

function assertConstWithoutExportIsNotListed(): void {
    // The const has no export modifier.
    const values = getExportedValues(["const LIMIT = 3;"]);
    // The list is empty.
    assert.deepEqual(values, []);
}

function assertExportedArrowFunctionIsNotListed(): void {
    // The exported values are an arrow function and a function expression.
    const values = getExportedValues(["export const first = () => 1;", "export const second = function () {};"]);
    // Both are functions, so the list is empty.
    assert.deepEqual(values, []);
}

function assertExportedObjectOnManyLinesHasItsLastLine(): void {
    // The exported object covers 4 lines.
    const values = getExportedValues(["export const CHECKS = {", "    first: 1,", "    second: 2,", "};"]);
    // The last line is the last line of the whole statement.
    assert.deepEqual(values, [{ name: "CHECKS", firstLine: 1, lastLine: 4 }]);
}

function assertExportedLetIsListed(): void {
    // The exported value is a let.
    const values = getExportedValues(["export let total = 0;"]);
    // The list holds the let.
    assert.deepEqual(values, [{ name: "total", firstLine: 1, lastLine: 1 }]);
}

function main(): void {
    test("test_exported_const_is_listed_with_its_line", assertExportedConstIsListedWithItsLine);
    test("test_const_without_export_is_not_listed", assertConstWithoutExportIsNotListed);
    test("test_exported_arrow_function_is_not_listed", assertExportedArrowFunctionIsNotListed);
    test("test_exported_object_on_many_lines_has_its_last_line", assertExportedObjectOnManyLinesHasItsLastLine);
    test("test_exported_let_is_listed", assertExportedLetIsListed);
}

if (import.meta.main) {
    main();
}
