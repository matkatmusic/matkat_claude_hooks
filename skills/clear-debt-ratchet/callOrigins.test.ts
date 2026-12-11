// The checker tells where a name comes from: a local, a parameter, an import or a library.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { findParameter, findVariableDeclaration, getSymbol, isGlobalName } from "./callOrigins.ts";
import { createFixture, createSubjectFixture, findInitializerOf, findLastIdentifier, findLastOfKind, findVariableDeclarationOf } from "./callOriginsTestHelper.ts";

test("test_the_symbol_of_a_local_name_is_the_local_variable", () => {
    const fixture = createFixture("export const local = 1;\nlocal;\n");
    const symbol = getSymbol(fixture.compiler, findLastIdentifier(fixture, "local"));
    assert.equal(symbol?.name, "local");
});

test("test_the_symbol_of_an_import_alias_is_the_imported_function", () => {
    const fixture = createFixture('import { target as renamed } from "./b.ts";\nrenamed();\n', { "b.ts": "export function target() {}\n" });
    const symbol = getSymbol(fixture.compiler, findLastIdentifier(fixture, "renamed"));
    assert.equal(symbol?.name, "target");
});

test("test_the_symbol_of_an_unknown_name_is_undefined", () => {
    const fixture = createFixture("missingName;\n");
    assert.equal(getSymbol(fixture.compiler, findLastIdentifier(fixture, "missingName")), undefined);
});

test("test_a_variable_declaration_leads_to_itself", () => {
    const fixture = createFixture("const x = 1;\n");
    const declaration = findVariableDeclarationOf(fixture, "x");
    assert.equal(findVariableDeclaration(fixture.compiler, declaration), declaration);
});

test("test_a_binding_element_leads_to_its_variable_declaration", () => {
    const fixture = createFixture("declare const box: { first: number };\nconst { first } = box;\n");
    const bindingElement = findLastOfKind(fixture, fixture.compiler.typescript.SyntaxKind.BindingElement);
    assert.equal(findVariableDeclaration(fixture.compiler, bindingElement)?.name.getText(), "{ first }");
});

test("test_a_nested_binding_element_leads_to_its_variable_declaration", () => {
    const fixture = createFixture("declare const box: { outer: { inner: number } };\nconst { outer: { inner } } = box;\n");
    const bindingElement = findLastOfKind(fixture, fixture.compiler.typescript.SyntaxKind.BindingElement);
    assert.equal(findVariableDeclaration(fixture.compiler, bindingElement)?.name.getText(), "{ outer: { inner } }");
});

test("test_a_parameter_declaration_has_no_variable_declaration", () => {
    const fixture = createFixture("function f(p: number) {}\n");
    const parameter = findLastOfKind(fixture, fixture.compiler.typescript.SyntaxKind.Parameter);
    assert.equal(findVariableDeclaration(fixture.compiler, parameter), undefined);
});

test("test_a_library_name_is_global", () => {
    const fixture = createFixture("Math;\n");
    assert.equal(isGlobalName(fixture.compiler, findLastIdentifier(fixture, "Math")), true);
});

test("test_a_local_name_is_not_global", () => {
    const fixture = createFixture("const local = 1;\nlocal;\n");
    assert.equal(isGlobalName(fixture.compiler, findLastIdentifier(fixture, "local")), false);
});

test("test_a_member_expression_is_not_global", () => {
    const fixture = createSubjectFixture("declare const box: { size: number };\n", "box.size");
    assert.equal(isGlobalName(fixture.compiler, findInitializerOf(fixture, "subject")), false);
});

test("test_an_unknown_name_counts_as_global", () => {
    const fixture = createFixture("missingName;\n");
    assert.equal(isGlobalName(fixture.compiler, findLastIdentifier(fixture, "missingName")), true);
});

test("test_the_name_of_a_parameter_leads_to_the_parameter", () => {
    const fixture = createFixture("function f(p: number) { p; }\n");
    const parameter = findParameter(fixture.compiler, findLastIdentifier(fixture, "p"));
    assert.equal(parameter?.name.getText(), "p");
});

test("test_the_name_of_a_destructured_parameter_leads_to_the_parameter", () => {
    const fixture = createFixture("function f({ first }: { first: number }) { first; }\n");
    const parameter = findParameter(fixture.compiler, findLastIdentifier(fixture, "first"));
    assert.equal(parameter?.name.getText(), "{ first }");
});

test("test_the_name_of_a_local_variable_has_no_parameter", () => {
    const fixture = createFixture("const local = 1;\nlocal;\n");
    assert.equal(findParameter(fixture.compiler, findLastIdentifier(fixture, "local")), undefined);
});

test("test_an_unknown_name_has_no_parameter", () => {
    const fixture = createFixture("missingName;\n");
    assert.equal(findParameter(fixture.compiler, findLastIdentifier(fixture, "missingName")), undefined);
});
