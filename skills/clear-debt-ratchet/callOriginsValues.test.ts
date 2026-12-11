// The checker tells the root, the inner value and the called name of an expression.
import { test } from "node:test";
import { assertCalledName, assertCalleeLibraryDeclaration, assertInnerValueTextOfInitializer, assertRootTextOfInitializer } from "./callOriginsValuesTestHelpers.ts";

test('test_the_root_of_a_plain_name_is_"a"', () => {
    assertRootTextOfInitializer("a", "a");
});
test('test_the_root_of_a_member_chain_is_"a"', () => {
    assertRootTextOfInitializer("a.b.c", "a");
});
test('test_the_root_of_a_call_of_a_member_is_"a"', () => {
    assertRootTextOfInitializer("a.b()", "a");
});
test('test_the_root_of_an_element_access_is_"a"', () => {
    assertRootTextOfInitializer("a['b']", "a");
});
test('test_the_root_of_a_construction_is_"Foo"', () => {
    assertRootTextOfInitializer("new Foo()", "Foo");
});
test('test_the_root_of_a_parenthesized_name_is_"a"', () => {
    assertRootTextOfInitializer("(a)", "a");
});
test('test_the_root_of_a_non_null_name_is_"a"', () => {
    assertRootTextOfInitializer("a!", "a");
});
test('test_the_root_of_a_cast_name_is_"a"', () => {
    assertRootTextOfInitializer("a as string", "a");
});
test('test_the_root_of_an_awaited_call_is_"load"', () => {
    assertRootTextOfInitializer("await load()", "load");
});
test('test_the_root_of_a_null_fallback_is_"value"', () => {
    assertRootTextOfInitializer("(value ?? '')", "value");
});
test('test_the_root_of_an_empty_fallback_is_"value"', () => {
    assertRootTextOfInitializer("(value || '')", "value");
});
test('test_the_root_of_a_sum_of_two_names_is_"a + a"', () => {
    assertRootTextOfInitializer("a + a", "a + a");
});
test('test_the_root_of_a_logical_and_is_"value && a"', () => {
    assertRootTextOfInitializer("value && a", "value && a");
});
test(`test_the_root_of_a_text_literal_is_"'text'"`, () => {
    assertRootTextOfInitializer("'text'", "'text'");
});

test('test_the_inner_value_of_a_plain_name_is_"a"', () => {
    assertInnerValueTextOfInitializer("a", "a");
});
test('test_the_inner_value_of_a_parenthesized_name_is_"a"', () => {
    assertInnerValueTextOfInitializer("(a)", "a");
});
test('test_the_inner_value_of_a_non_null_name_is_"a"', () => {
    assertInnerValueTextOfInitializer("a!", "a");
});
test('test_the_inner_value_of_a_cast_name_is_"a"', () => {
    assertInnerValueTextOfInitializer("a as string", "a");
});
test('test_the_inner_value_of_a_satisfies_name_is_"a"', () => {
    assertInnerValueTextOfInitializer("a satisfies unknown", "a");
});
test('test_the_inner_value_of_a_name_in_three_wrappers_is_"a"', () => {
    assertInnerValueTextOfInitializer("((a as string)!)", "a");
});
test('test_the_inner_value_of_a_call_is_"a()"', () => {
    assertInnerValueTextOfInitializer("a()", "a()");
});
test('test_the_inner_value_of_an_awaited_call_is_"await load()"', () => {
    assertInnerValueTextOfInitializer("await load()", "await load()");
});

test("test_a_library_member_has_library_declaration_true", () => {
    assertCalleeLibraryDeclaration("declare const list: number[];\n", "list.push", true);
});
test("test_a_library_function_has_library_declaration_true", () => {
    assertCalleeLibraryDeclaration("", "parseInt", true);
});
test("test_a_member_of_own_object_has_library_declaration_false", () => {
    assertCalleeLibraryDeclaration("const tools = { run() {} };\n", "tools.run", false);
});
test("test_an_own_function_has_library_declaration_false", () => {
    assertCalleeLibraryDeclaration("function own() {}\n", "own", false);
});
test("test_a_value_of_type_any_has_library_declaration_false", () => {
    assertCalleeLibraryDeclaration("declare const anything: any;\n", "anything", false);
});
test("test_a_member_of_a_value_of_type_any_has_library_declaration_false", () => {
    assertCalleeLibraryDeclaration("declare const anything: any;\n", "anything.run", false);
});

test("test_the_called_name_of_a_member_is_push", () => {
    assertCalledName("declare const list: number[];\n", "list.push", "push");
});
test("test_the_called_name_of_an_own_function_is_own", () => {
    assertCalledName("function own() {}\n", "own", "own");
});
test("test_the_called_name_of_a_renamed_import_is_target", () => {
    assertCalledName('import { target as renamed } from "./b.ts";\n', "renamed", "target");
});
test("test_the_called_name_of_an_import_without_rename_is_target", () => {
    assertCalledName('import { target } from "./b.ts";\n', "target", "target");
});
test("test_the_called_name_of_a_namespace_import_is_everything", () => {
    assertCalledName('import * as everything from "./b.ts";\n', "everything", "everything");
});
test("test_the_called_name_of_an_element_access_is_list['push']", () => {
    assertCalledName("declare const list: number[];\n", "list['push']", "list['push']");
});
