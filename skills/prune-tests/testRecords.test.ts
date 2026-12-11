import { test } from "node:test";
import { strict as assert } from "node:assert";
import { getOnlyRecord } from "./sourceTestHelpers.ts";

test("test_the_fingerprint_changes_when_the_function_text_changes", () => {
    // Step: one new statement in the body gives a new code.
    const before = getOnlyRecord(["test('a', () => {", "    run();", "});"]);
    const after = getOnlyRecord(["test('a', () => {", "    stop();", "});"]);
    assert.notEqual(before.fingerprint, after.fingerprint);
    assert.match(before.fingerprint, /^[0-9a-f]{12}$/);
});

test("test_the_fingerprint_stays_when_the_function_moves", () => {
    // Step: more lines above, more indent and CRLF give the same code.
    const before = getOnlyRecord(["test('a', () => {", "    run();", "});"]);
    const after = getOnlyRecord(["\r", "\r", "test('a', () => {\r", "        run();\r", "});\r"]);
    assert.equal(before.fingerprint, after.fingerprint);
});

test("test_a_named_function_and_the_same_inline_body_have_one_fingerprint", () => {
    // Step: a conversion to an inline body keeps the code.
    const named = getOnlyRecord(["function checkA() {", "    run();", "}", "test('a', checkA);"]);
    const inline = getOnlyRecord(["test('a', () => {", "    run();", "});"]);
    assert.equal(named.fingerprint, inline.fingerprint);
});

test("test_a_function_range_covers_a_multi_line_signature", () => {
    // Step: the range starts at the word function and not at the comment above it.
    const record = getOnlyRecord(["// note", "function checkA(", "    size = 1,", "): void {", "}", "test('a', checkA);"]);
    assert.equal(record.functionStartLine, 2);
    assert.equal(record.functionEndLine, 5);
});

test("test_an_inline_arrow_body_is_supported", () => {
    // Step: an inline test has no function name and one range.
    const record = getOnlyRecord(["test('a', () => run());"]);
    assert.equal(record.functionName, "");
    assert.equal(record.functionStartLine, 0);
    assert.equal(record.functionEndLine, 0);
});

test("test_an_inline_function_expression_is_supported", () => {
    // Step: the word function works as the arrow does.
    const record = getOnlyRecord(["it('a', async function () {", "});"]);
    assert.equal(record.callEndLine, 2);
    assert.equal(record.functionName, "");
});

test("test_a_function_with_another_use_has_no_function_range", () => {
    // Step: other code calls the function, so only the call may be turned off.
    const record = getOnlyRecord(["function checkA() {}", "test('a', checkA);", "checkA();"]);
    assert.equal(record.functionName, "checkA");
    assert.equal(record.functionStartLine, 0);
});

test("test_an_exported_function_has_no_function_range", () => {
    // Step: another file can import the function.
    const record = getOnlyRecord(["export function checkA() {}", "test('a', checkA);"]);
    assert.equal(record.functionStartLine, 0);
});

test("test_import_paths_hold_static_and_dynamic_relative_imports", () => {
    // Step: sorted absolute paths; a package import does not count.
    const record = getOnlyRecord(["import './b.ts';", "import 'node:fs';", "await import('./a.ts');", "test('a', () => {});"]);
    assert.equal(record.importPaths.length, 2);
    assert.ok(record.importPaths[0].endsWith("/a.ts"));
    assert.ok(record.importPaths[1].endsWith("/b.ts"));
});
