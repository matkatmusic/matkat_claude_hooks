// The checker tells where a name comes from: a local, a parameter, an import or a library.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import type ts from "typescript";
import { findParameter, findVariableDeclaration, getCalledName, getInnerValue, getRoot, getSymbol, isDeclaredByLibrary, isGlobalName, type Compiler } from "./callOrigins.ts";
import { loadSourceProgram } from "./sourceFacts.ts";

interface Fixture {
    compiler: Compiler;
    sourceFile: ts.SourceFile;
}

// Writes a.ts and the other files into a new folder, and loads a.ts with the checker.
function createFixture(source: string, otherFiles: Record<string, string> = {}): Fixture {
    const folder = realpathSync(mkdtempSync(`${tmpdir()}/call origins-`));
    for (const [name, text] of Object.entries({ ...otherFiles, "a.ts": source }))
        writeFileSync(`${folder}/${name}`, text);
    const { typescript, program } = loadSourceProgram([`${folder}/a.ts`]);
    const sourceFile = program.getSourceFile(`${folder}/a.ts`);
    if (sourceFile === undefined)
        throw new Error(`The program does not hold ${folder}/a.ts`);
    return { compiler: { typescript, checker: program.getTypeChecker() }, sourceFile };
}

function listAllNodes(fixture: Fixture): ts.Node[] {
    const nodes: ts.Node[] = [];
    const visit = (node: ts.Node): void => {
        nodes.push(node);
        fixture.compiler.typescript.forEachChild(node, visit);
    };
    visit(fixture.sourceFile);
    return nodes;
}

function findVariableDeclarationOf(fixture: Fixture, name: string): ts.VariableDeclaration {
    for (const node of listAllNodes(fixture)) {
        const isVariable = fixture.compiler.typescript.isVariableDeclaration(node);
        if (isVariable) {
            const isNamed = node.name.getText() === name;
            if (isNamed)
                return node;
        }
    }
    throw new Error(`The source has no variable named ${name}`);
}

function findInitializerOf(fixture: Fixture, name: string): ts.Expression {
    const initializer = findVariableDeclarationOf(fixture, name).initializer;
    if (initializer === undefined)
        throw new Error(`The variable ${name} has no initializer`);
    return initializer;
}

function findLastIdentifier(fixture: Fixture, name: string): ts.Identifier {
    let lastIdentifier: ts.Identifier | undefined;
    for (const node of listAllNodes(fixture)) {
        const isIdentifier = fixture.compiler.typescript.isIdentifier(node);
        if (isIdentifier) {
            const isNamed = node.text === name;
            if (isNamed)
                lastIdentifier = node;
        }
    }
    if (lastIdentifier === undefined)
        throw new Error(`The source has no name ${name}`);
    return lastIdentifier;
}

function findLastOfKind(fixture: Fixture, kind: ts.SyntaxKind): ts.Node {
    let lastNode: ts.Node | undefined;
    for (const node of listAllNodes(fixture)) {
        const isKind = node.kind === kind;
        if (isKind)
            lastNode = node;
    }
    if (lastNode === undefined)
        throw new Error(`The source has no node of kind ${kind}`);
    return lastNode;
}

function getExpressionPreface(): string {
    return "export {};\ndeclare const a: any;\ndeclare const value: string | undefined;\ndeclare class Foo {}\ndeclare function load(): Promise<number>;\n";
}

function createSubjectFixture(preface: string, initializerText: string, otherFiles: Record<string, string> = {}): Fixture {
    return createFixture(`${preface}const subject = ${initializerText};\n`, otherFiles);
}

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

function assertCalleeLibraryDeclaration(preface: string, initializerText: string, expected: boolean): void {
    const fixture = createSubjectFixture(preface, initializerText);
    assert.equal(isDeclaredByLibrary(fixture.compiler, findInitializerOf(fixture, "subject")), expected);
}

function assertCalledName(preface: string, initializerText: string, expectedName: string, otherFiles: Record<string, string>): void {
    const fixture = createSubjectFixture(preface, initializerText, otherFiles);
    assert.equal(getCalledName(fixture.compiler, findInitializerOf(fixture, "subject")), expectedName);
}

function listRootCases(): [string, string, string][] {
    return [
        ["a_plain_name", "a", "a"],
        ["a_member_chain", "a.b.c", "a"],
        ["a_call_of_a_member", "a.b()", "a"],
        ["an_element_access", "a['b']", "a"],
        ["a_construction", "new Foo()", "Foo"],
        ["a_parenthesized_name", "(a)", "a"],
        ["a_non_null_name", "a!", "a"],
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

function registerGetSymbolTests(): void {
    test("test_the_symbol_of_a_local_name_is_the_local_variable", assertSymbolOfLocalNameIsTheLocalVariable);
    test("test_the_symbol_of_an_import_alias_is_the_imported_function", assertSymbolOfImportAliasIsTheImportedFunction);
    test("test_the_symbol_of_an_unknown_name_is_undefined", assertSymbolOfUnknownNameIsUndefined);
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
    registerGetSymbolTests();
    registerGetRootAndInnerValueTests();
    registerVariableDeclarationTests();
    registerGlobalNameAndParameterTests();
    registerCalleeTests();
}

if (import.meta.main) {
    main();
}
