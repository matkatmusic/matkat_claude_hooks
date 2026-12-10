// The checker tells the root, the inner value and the called name of an expression.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { getCalledName, getInnerValue, getRoot, isDeclaredByLibrary } from "./callOrigins.ts";
import { createSubjectFixture, findInitializerOf } from "./callOriginsTestHelper.ts";

function getExpressionPreface(): string {
    return "export {};\ndeclare const a: any;\ndeclare const value: string | undefined;\ndeclare class Foo {}\ndeclare function load(): Promise<number>;\n";
}

function assertRootTextOfInitializer(initializerText: string, expectedText: string): void {
    const fixture = createSubjectFixture(getExpressionPreface(), initializerText);
    const root = getRoot(fixture.compiler, findInitializerOf(fixture, "subject"));
    assert.equal(root.getText(), expectedText);
}

function assertInnerValueTextOfInitializer(initializerText: string, expectedText: string): void {
    const fixture = createSubjectFixture(getExpressionPreface(), initializerText);
    const inner = getInnerValue(fixture.compiler, findInitializerOf(fixture, "subject"));
    assert.equal(inner.getText(), expectedText);
}

function assertCalleeLibraryDeclaration(preface: string, initializerText: string, expected: boolean): void {
    const fixture = createSubjectFixture(preface, initializerText);
    assert.equal(isDeclaredByLibrary(fixture.compiler, findInitializerOf(fixture, "subject")), expected);
}

function assertCalledName(preface: string, initializerText: string, expectedName: string, otherFiles: Record<string, string>): void {
    const fixture = createSubjectFixture(preface, initializerText, otherFiles);
    assert.equal(getCalledName(fixture.compiler, findInitializerOf(fixture, "subject")), expectedName);
}

function listRootCases(): [string, string, string][] {
    return [...listNameRootCases(), ...listFallbackRootCases()];
}

function listNameRootCases(): [string, string, string][] {
    return [
        ["a_plain_name", "a", "a"],
        ["a_member_chain", "a.b.c", "a"],
        ["a_call_of_a_member", "a.b()", "a"],
        ["an_element_access", "a['b']", "a"],
        ["a_construction", "new Foo()", "Foo"],
        ["a_parenthesized_name", "(a)", "a"],
        ["a_non_null_name", "a!", "a"],
    ];
}

function listFallbackRootCases(): [string, string, string][] {
    return [
        ["a_cast_name", "a as string", "a"],
        ["an_awaited_call", "await load()", "load"],
        ["a_null_fallback", "(value ?? '')", "value"],
        ["an_empty_fallback", "(value || '')", "value"],
        ["a_sum_of_two_names", "a + a", "a + a"],
        ["a_logical_and", "value && a", "value && a"],
        ["a_text_literal", "'text'", "'text'"],
    ];
}

function listInnerValueCases(): [string, string, string][] {
    return [
        ["a_plain_name", "a", "a"],
        ["a_parenthesized_name", "(a)", "a"],
        ["a_non_null_name", "a!", "a"],
        ["a_cast_name", "a as string", "a"],
        ["a_satisfies_name", "a satisfies unknown", "a"],
        ["a_name_in_three_wrappers", "((a as string)!)", "a"],
        ["a_call", "a()", "a()"],
        ["an_awaited_call", "await load()", "await load()"],
    ];
}

function listLibraryDeclarationCases(): [string, string, string, boolean][] {
    return [
        ["a_library_member", "declare const list: number[];\n", "list.push", true],
        ["a_library_function", "", "parseInt", true],
        ["a_member_of_own_object", "const tools = { run() {} };\n", "tools.run", false],
        ["an_own_function", "function own() {}\n", "own", false],
        ["a_value_of_type_any", "declare const anything: any;\n", "anything", false],
        ["a_member_of_a_value_of_type_any", "declare const anything: any;\n", "anything.run", false],
    ];
}

function listCalledNameCases(): [string, string, string, string][] {
    return [
        ["a_member", "declare const list: number[];\n", "list.push", "push"],
        ["an_own_function", "function own() {}\n", "own", "own"],
        ["a_renamed_import", 'import { target as renamed } from "./b.ts";\n', "renamed", "target"],
        ["an_import_without_rename", 'import { target } from "./b.ts";\n', "target", "target"],
        ["a_namespace_import", 'import * as everything from "./b.ts";\n', "everything", "everything"],
        ["an_element_access", "declare const list: number[];\n", "list['push']", "list['push']"],
    ];
}

function registerGetRootAndInnerValueTests(): void {
    for (const [caseName, initializerText, expectedText] of listRootCases()) {
        const assertRoot = assertRootTextOfInitializer.bind(null, initializerText, expectedText);
        test(`test_the_root_of_${caseName}_is_${JSON.stringify(expectedText)}`, assertRoot);
    }
    for (const [caseName, initializerText, expectedText] of listInnerValueCases()) {
        const assertInnerValue = assertInnerValueTextOfInitializer.bind(null, initializerText, expectedText);
        test(`test_the_inner_value_of_${caseName}_is_${JSON.stringify(expectedText)}`, assertInnerValue);
    }
}

function registerCalleeTests(): void {
    for (const [caseName, preface, initializerText, expected] of listLibraryDeclarationCases()) {
        const assertDeclaration = assertCalleeLibraryDeclaration.bind(null, preface, initializerText, expected);
        test(`test_${caseName}_has_library_declaration_${expected}`, assertDeclaration);
    }
    for (const [caseName, preface, initializerText, expectedName] of listCalledNameCases()) {
        const assertName = assertCalledName.bind(null, preface, initializerText, expectedName, { "b.ts": "export function target() {}\n" });
        test(`test_the_called_name_of_${caseName}_is_${expectedName}`, assertName);
    }
}

function main(): void {
    registerGetRootAndInnerValueTests();
    registerCalleeTests();
}

if (import.meta.main) {
    main();
}
