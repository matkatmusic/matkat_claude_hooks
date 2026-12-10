// The checker tells where a name comes from: a local, a parameter, an import or a library.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { findParameter, findVariableDeclaration, getSymbol, isGlobalName } from "./callOrigins.ts";
import { createFixture, createSubjectFixture, findInitializerOf, findLastIdentifier, findLastOfKind, findVariableDeclarationOf } from "./callOriginsTestHelper.ts";

function assertSymbolOfLocalNameIsTheLocalVariable(): void {
    const fixture = createFixture("export const local = 1;\nlocal;\n");
    const symbol = getSymbol(fixture.compiler, findLastIdentifier(fixture, "local"));
    assert.equal(symbol?.name, "local");
}

function assertSymbolOfImportAliasIsTheImportedFunction(): void {
    const fixture = createFixture('import { target as renamed } from "./b.ts";\nrenamed();\n', { "b.ts": "export function target() {}\n" });
    const symbol = getSymbol(fixture.compiler, findLastIdentifier(fixture, "renamed"));
    assert.equal(symbol?.name, "target");
}

function assertSymbolOfUnknownNameIsUndefined(): void {
    const fixture = createFixture("missingName;\n");
    assert.equal(getSymbol(fixture.compiler, findLastIdentifier(fixture, "missingName")), undefined);
}

function assertVariableDeclarationLeadsToItself(): void {
    const fixture = createFixture("const x = 1;\n");
    const declaration = findVariableDeclarationOf(fixture, "x");
    assert.equal(findVariableDeclaration(fixture.compiler, declaration), declaration);
}

function assertBindingElementLeadsToItsVariableDeclaration(): void {
    const fixture = createFixture("declare const box: { first: number };\nconst { first } = box;\n");
    const bindingElement = findLastOfKind(fixture, fixture.compiler.typescript.SyntaxKind.BindingElement);
    assert.equal(findVariableDeclaration(fixture.compiler, bindingElement)?.name.getText(), "{ first }");
}

function assertNestedBindingElementLeadsToItsVariableDeclaration(): void {
    const fixture = createFixture("declare const box: { outer: { inner: number } };\nconst { outer: { inner } } = box;\n");
    const bindingElement = findLastOfKind(fixture, fixture.compiler.typescript.SyntaxKind.BindingElement);
    assert.equal(findVariableDeclaration(fixture.compiler, bindingElement)?.name.getText(), "{ outer: { inner } }");
}

function assertParameterDeclarationHasNoVariableDeclaration(): void {
    const fixture = createFixture("function f(p: number) {}\n");
    const parameter = findLastOfKind(fixture, fixture.compiler.typescript.SyntaxKind.Parameter);
    assert.equal(findVariableDeclaration(fixture.compiler, parameter), undefined);
}

function assertLibraryNameIsGlobal(): void {
    const fixture = createFixture("Math;\n");
    assert.equal(isGlobalName(fixture.compiler, findLastIdentifier(fixture, "Math")), true);
}

function assertLocalNameIsNotGlobal(): void {
    const fixture = createFixture("const local = 1;\nlocal;\n");
    assert.equal(isGlobalName(fixture.compiler, findLastIdentifier(fixture, "local")), false);
}

function assertMemberExpressionIsNotGlobal(): void {
    const fixture = createSubjectFixture("declare const box: { size: number };\n", "box.size");
    assert.equal(isGlobalName(fixture.compiler, findInitializerOf(fixture, "subject")), false);
}

function assertUnknownNameCountsAsGlobal(): void {
    const fixture = createFixture("missingName;\n");
    assert.equal(isGlobalName(fixture.compiler, findLastIdentifier(fixture, "missingName")), true);
}

function assertNameOfParameterLeadsToParameter(): void {
    const fixture = createFixture("function f(p: number) { p; }\n");
    const parameter = findParameter(fixture.compiler, findLastIdentifier(fixture, "p"));
    assert.equal(parameter?.name.getText(), "p");
}

function assertNameOfDestructuredParameterLeadsToParameter(): void {
    const fixture = createFixture("function f({ first }: { first: number }) { first; }\n");
    const parameter = findParameter(fixture.compiler, findLastIdentifier(fixture, "first"));
    assert.equal(parameter?.name.getText(), "{ first }");
}

function assertNameOfLocalVariableHasNoParameter(): void {
    const fixture = createFixture("const local = 1;\nlocal;\n");
    assert.equal(findParameter(fixture.compiler, findLastIdentifier(fixture, "local")), undefined);
}

function assertUnknownNameHasNoParameter(): void {
    const fixture = createFixture("missingName;\n");
    assert.equal(findParameter(fixture.compiler, findLastIdentifier(fixture, "missingName")), undefined);
}

function registerGetSymbolTests(): void {
    test("test_the_symbol_of_a_local_name_is_the_local_variable", assertSymbolOfLocalNameIsTheLocalVariable);
    test("test_the_symbol_of_an_import_alias_is_the_imported_function", assertSymbolOfImportAliasIsTheImportedFunction);
    test("test_the_symbol_of_an_unknown_name_is_undefined", assertSymbolOfUnknownNameIsUndefined);
}

function registerVariableDeclarationTests(): void {
    test("test_a_variable_declaration_leads_to_itself", assertVariableDeclarationLeadsToItself);
    test("test_a_binding_element_leads_to_its_variable_declaration", assertBindingElementLeadsToItsVariableDeclaration);
    test("test_a_nested_binding_element_leads_to_its_variable_declaration", assertNestedBindingElementLeadsToItsVariableDeclaration);
    test("test_a_parameter_declaration_has_no_variable_declaration", assertParameterDeclarationHasNoVariableDeclaration);
}

function registerGlobalNameAndParameterTests(): void {
    test("test_a_library_name_is_global", assertLibraryNameIsGlobal);
    test("test_a_local_name_is_not_global", assertLocalNameIsNotGlobal);
    test("test_a_member_expression_is_not_global", assertMemberExpressionIsNotGlobal);
    test("test_an_unknown_name_counts_as_global", assertUnknownNameCountsAsGlobal);
    test("test_the_name_of_a_parameter_leads_to_the_parameter", assertNameOfParameterLeadsToParameter);
    test("test_the_name_of_a_destructured_parameter_leads_to_the_parameter", assertNameOfDestructuredParameterLeadsToParameter);
    test("test_the_name_of_a_local_variable_has_no_parameter", assertNameOfLocalVariableHasNoParameter);
    test("test_an_unknown_name_has_no_parameter", assertUnknownNameHasNoParameter);
}

function main(): void {
    registerGetSymbolTests();
    registerVariableDeclarationTests();
    registerGlobalNameAndParameterTests();
}

if (import.meta.main) {
    main();
}
