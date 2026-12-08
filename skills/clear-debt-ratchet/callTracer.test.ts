// The call tracer walks the code that a test would start, and collects why it cannot start in a plain test.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import type ts from "typescript";
import type { Compiler } from "./callOrigins.ts";
import { CallTracer } from "./callTracer.ts";
import { BlockReason, loadSourceProgram } from "./sourceFacts.ts";

interface Fixture {
    compiler: Compiler;
    sourceFile: ts.SourceFile;
}

function getSpawnImport(): string {
    return 'import { spawnSync } from "node:child_process";\n';
}

// Writes a.ts into a new folder, and loads it with the checker.
function createFixture(source: string): Fixture {
    const folder = realpathSync(mkdtempSync(`${tmpdir()}/call tracer-`));
    writeFileSync(`${folder}/a.ts`, source);
    const { typescript, program } = loadSourceProgram([`${folder}/a.ts`]);
    const sourceFile = program.getSourceFile(`${folder}/a.ts`);
    if (sourceFile === undefined)
        throw new Error(`The program does not hold ${folder}/a.ts`);
    return { compiler: { typescript, checker: program.getTypeChecker() }, sourceFile };
}

function createTracer(fixture: Fixture, runsOnImport: boolean = false): CallTracer {
    return new CallTracer(fixture.compiler, runsOnImport);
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

function findFunctionDeclaration(fixture: Fixture, name: string): ts.FunctionDeclaration {
    for (const node of listAllNodes(fixture)) {
        const isFunction = fixture.compiler.typescript.isFunctionDeclaration(node);
        if (isFunction) {
            const isNamed = node.name?.text === name;
            if (isNamed)
                return node;
        }
    }
    throw new Error(`The source has no function named ${name}`);
}

function findClassDeclaration(fixture: Fixture, name: string): ts.ClassDeclaration {
    for (const node of listAllNodes(fixture)) {
        const isClass = fixture.compiler.typescript.isClassDeclaration(node);
        if (isClass) {
            const isNamed = node.name?.text === name;
            if (isNamed)
                return node;
        }
    }
    throw new Error(`The source has no class named ${name}`);
}

function findInitializerOf(fixture: Fixture, name: string): ts.Expression {
    for (const node of listAllNodes(fixture)) {
        const isVariable = fixture.compiler.typescript.isVariableDeclaration(node);
        if (isVariable) {
            const isNamed = node.name.getText() === name;
            if (isNamed)
                return node.initializer!;
        }
    }
    throw new Error(`The source has no variable named ${name}`);
}

function findCallArguments(fixture: Fixture, variableName: string): readonly ts.Expression[] {
    const call = findInitializerOf(fixture, variableName) as ts.CallExpression;
    return call.arguments;
}

function findMemberOfKind(classDeclaration: ts.ClassDeclaration, kind: ts.SyntaxKind): ts.ClassElement {
    for (const member of classDeclaration.members) {
        const isKind = member.kind === kind;
        if (isKind)
            return member;
    }
    throw new Error(`The class has no member of kind ${kind}`);
}

function findLastStatement(fixture: Fixture): ts.Statement {
    const statements = fixture.sourceFile.statements;
    return statements[statements.length - 1];
}

function assertExportedFunctionThatStartsTmuxHasBlockedReason(): void {
    const fixture = createFixture(`${getSpawnImport()}export function run() { spawnSync("tmux"); }\n`);
    const tracer = createTracer(fixture);
    tracer.scanExport(findFunctionDeclaration(fixture, "run"));
    assert.equal(tracer.reasons.has(BlockReason.Blocked), true);
}

function assertExportedFunctionWithNoCallHasNoReason(): void {
    const fixture = createFixture("export function run() {}\n");
    const tracer = createTracer(fixture);
    tracer.scanExport(findFunctionDeclaration(fixture, "run"));
    assert.equal(tracer.reasons.size, 0);
}

function assertExportedFunctionIsSuppliedByTest(): void {
    const fixture = createFixture("export function run() {}\n");
    const tracer = createTracer(fixture);
    const declaration = findFunctionDeclaration(fixture, "run");
    tracer.scanExport(declaration);
    assert.equal(tracer.suppliedFunctions.has(declaration), true);
}

function assertExportedClassSuppliesOnlyItsConstructor(): void {
    const fixture = createFixture("export class Box { constructor(public size: number) {} start() {} }\n");
    const tracer = createTracer(fixture);
    const classDeclaration = findClassDeclaration(fixture, "Box");
    tracer.scanExport(classDeclaration);
    const constructorKind = fixture.compiler.typescript.SyntaxKind.Constructor;
    assert.equal(tracer.suppliedFunctions.size, 1);
    assert.equal(tracer.suppliedFunctions.has(findMemberOfKind(classDeclaration, constructorKind)), true);
}

function assertExportedClassScansItsConstructorBody(): void {
    const fixture = createFixture(`${getSpawnImport()}export class Box { constructor() { spawnSync("tmux"); } }\n`);
    const tracer = createTracer(fixture);
    tracer.scanExport(findClassDeclaration(fixture, "Box"));
    assert.equal(tracer.reasons.has(BlockReason.Blocked), true);
}

function assertExportedClassDoesNotScanMethodBody(): void {
    const fixture = createFixture(`${getSpawnImport()}export class Box { start() { spawnSync("tmux"); } }\n`);
    const tracer = createTracer(fixture);
    tracer.scanExport(findClassDeclaration(fixture, "Box"));
    assert.equal(tracer.reasons.size, 0);
}

function assertExportedClassScansPropertyInitializer(): void {
    const fixture = createFixture(`${getSpawnImport()}export class Box { value = spawnSync("tmux"); }\n`);
    const tracer = createTracer(fixture);
    tracer.scanExport(findClassDeclaration(fixture, "Box"));
    assert.equal(tracer.reasons.has(BlockReason.Blocked), true);
}

function assertNodeWithTmuxCallHasBlockedReason(): void {
    const fixture = createFixture(`${getSpawnImport()}spawnSync("tmux");\n`);
    const tracer = createTracer(fixture);
    tracer.scanNode(findLastStatement(fixture), new Map());
    assert.equal(tracer.reasons.has(BlockReason.Blocked), true);
}

function assertCallInsideNestedBlockIsFound(): void {
    const fixture = createFixture(`${getSpawnImport()}function run() { { spawnSync("tmux"); } }\n`);
    const tracer = createTracer(fixture);
    tracer.scanNode(findFunctionDeclaration(fixture, "run").body!, new Map());
    assert.equal(tracer.reasons.has(BlockReason.Blocked), true);
}

function assertFunctionNodeIsScannedWhenCodeDoesNotRunOnImport(): void {
    const fixture = createFixture(`${getSpawnImport()}function run() { spawnSync("tmux"); }\n`);
    const tracer = createTracer(fixture, false);
    tracer.scanNode(findFunctionDeclaration(fixture, "run"), new Map());
    assert.equal(tracer.reasons.has(BlockReason.Blocked), true);
}

function assertFunctionNodeIsSkippedWhenCodeRunsOnImport(): void {
    const fixture = createFixture(`${getSpawnImport()}function run() { spawnSync("tmux"); }\n`);
    const tracer = createTracer(fixture, true);
    tracer.scanNode(findFunctionDeclaration(fixture, "run"), new Map());
    assert.equal(tracer.reasons.size, 0);
}

function assertCallOfVariableStatementIsScannedOnImport(): void {
    const fixture = createFixture(`${getSpawnImport()}const started = spawnSync("tmux");\n`);
    const tracer = createTracer(fixture, true);
    tracer.scanNode(findLastStatement(fixture), new Map());
    assert.equal(tracer.reasons.has(BlockReason.Blocked), true);
}

function assertArrowFunctionInitializerIsSkippedOnImport(): void {
    const fixture = createFixture(`${getSpawnImport()}const later = () => spawnSync("tmux");\n`);
    const tracer = createTracer(fixture, true);
    tracer.scanNode(findLastStatement(fixture), new Map());
    assert.equal(tracer.reasons.size, 0);
}

function assertStandardInputNameHasStdinReason(): void {
    const fixture = createFixture("process.stdin;\n");
    const tracer = createTracer(fixture);
    tracer.scanNode(findLastStatement(fixture), new Map());
    assert.equal(tracer.reasons.has(BlockReason.Stdin), true);
}

function assertFunctionWithNoBodyHasNoReason(): void {
    const fixture = createFixture("declare function outside(): void;\n");
    const tracer = createTracer(fixture);
    tracer.scanFunction(findFunctionDeclaration(fixture, "outside"), [], new Map());
    assert.equal(tracer.reasons.size, 0);
}

function assertScannedFunctionThatStartsTmuxHasBlockedReason(): void {
    const fixture = createFixture(`${getSpawnImport()}function run() { spawnSync("tmux"); }\n`);
    const tracer = createTracer(fixture);
    tracer.scanFunction(findFunctionDeclaration(fixture, "run"), [], new Map());
    assert.equal(tracer.reasons.has(BlockReason.Blocked), true);
}

function createRunWithProgramFixture(): Fixture {
    const run = "function run(program: string) { spawnSync(program); }\n";
    return createFixture(`${getSpawnImport()}${run}const first = run("echo");\nconst second = run("tmux");\n`);
}

function assertArgumentTextReachesProgramOfBody(): void {
    const fixture = createRunWithProgramFixture();
    const tracer = createTracer(fixture);
    tracer.scanFunction(findFunctionDeclaration(fixture, "run"), findCallArguments(fixture, "second"), new Map());
    assert.equal(tracer.reasons.has(BlockReason.Blocked), true);
}

function assertSameFunctionWithSameArgumentsIsScannedOnce(): void {
    const fixture = createRunWithProgramFixture();
    const tracer = createTracer(fixture);
    const declaration = findFunctionDeclaration(fixture, "run");
    tracer.scanFunction(declaration, findCallArguments(fixture, "second"), new Map());
    tracer.reasons.clear();
    tracer.scanFunction(declaration, findCallArguments(fixture, "second"), new Map());
    assert.equal(tracer.reasons.size, 0);
}

function assertSameFunctionWithOtherArgumentsIsScannedAgain(): void {
    const fixture = createRunWithProgramFixture();
    const tracer = createTracer(fixture);
    const declaration = findFunctionDeclaration(fixture, "run");
    tracer.scanFunction(declaration, findCallArguments(fixture, "first"), new Map());
    tracer.reasons.clear();
    tracer.scanFunction(declaration, findCallArguments(fixture, "second"), new Map());
    assert.equal(tracer.reasons.has(BlockReason.Blocked), true);
}

function assertArgumentsOfScannedFunctionAreForgottenAfterTheScan(): void {
    const fixture = createRunWithProgramFixture();
    const tracer = createTracer(fixture);
    tracer.scanFunction(findFunctionDeclaration(fixture, "run"), findCallArguments(fixture, "second"), new Map());
    assert.equal(tracer.argumentByParameter.size, 0);
}

function assertArgumentsOfOuterFunctionAreKeptAfterTheScan(): void {
    const fixture = createFixture("function other(outer: string) {}\nfunction run() {}\nconst value = other('x');\n");
    const tracer = createTracer(fixture);
    const outerSymbol = fixture.compiler.checker.getSymbolAtLocation(findFunctionDeclaration(fixture, "other").parameters[0].name)!;
    const outerArgument = findCallArguments(fixture, "value")[0];
    tracer.argumentByParameter.set(outerSymbol, outerArgument);
    tracer.scanFunction(findFunctionDeclaration(fixture, "run"), [], new Map());
    assert.equal(tracer.argumentByParameter.get(outerSymbol), outerArgument);
}

function assertClassConstructorIsScanned(): void {
    const fixture = createFixture(`${getSpawnImport()}class Box { constructor() { spawnSync("tmux"); } }\n`);
    const tracer = createTracer(fixture);
    tracer.scanClass(findClassDeclaration(fixture, "Box"), [], new Map());
    assert.equal(tracer.reasons.has(BlockReason.Blocked), true);
}

function assertClassConstructorGetsTheArguments(): void {
    const fixture = createFixture(`${getSpawnImport()}class Box { constructor(program: string) { spawnSync(program); } }\nconst made = new Box("tmux");\n`);
    const tracer = createTracer(fixture);
    const newExpression = findInitializerOf(fixture, "made") as ts.NewExpression;
    tracer.scanClass(findClassDeclaration(fixture, "Box"), newExpression.arguments!, new Map());
    assert.equal(tracer.reasons.has(BlockReason.Blocked), true);
}

function assertClassMethodIsNotScanned(): void {
    const fixture = createFixture(`${getSpawnImport()}class Box { start() { spawnSync("tmux"); } }\n`);
    const tracer = createTracer(fixture);
    tracer.scanClass(findClassDeclaration(fixture, "Box"), [], new Map());
    assert.equal(tracer.reasons.size, 0);
}

function assertClassPropertyInitializerIsScanned(): void {
    const fixture = createFixture(`${getSpawnImport()}class Box { value = spawnSync("tmux"); }\n`);
    const tracer = createTracer(fixture);
    tracer.scanClass(findClassDeclaration(fixture, "Box"), [], new Map());
    assert.equal(tracer.reasons.has(BlockReason.Blocked), true);
}

function assertClassPropertyInitializerIsScannedOnce(): void {
    const fixture = createFixture(`${getSpawnImport()}class Box { value = spawnSync("tmux"); }\n`);
    const tracer = createTracer(fixture);
    const classDeclaration = findClassDeclaration(fixture, "Box");
    tracer.scanClass(classDeclaration, [], new Map());
    tracer.reasons.clear();
    tracer.scanClass(classDeclaration, [], new Map());
    assert.equal(tracer.reasons.size, 0);
}

function assertClassPropertyWithFunctionValueIsNotScanned(): void {
    const fixture = createFixture(`${getSpawnImport()}class Box { value = () => spawnSync("tmux"); }\n`);
    const tracer = createTracer(fixture);
    tracer.scanClass(findClassDeclaration(fixture, "Box"), [], new Map());
    assert.equal(tracer.reasons.size, 0);
}

function registerScanExportTests(): void {
    test("test_an_exported_function_that_starts_tmux_has_the_blocked_reason", assertExportedFunctionThatStartsTmuxHasBlockedReason);
    test("test_an_exported_function_with_no_call_has_no_reason", assertExportedFunctionWithNoCallHasNoReason);
    test("test_an_exported_function_is_supplied_by_the_test", assertExportedFunctionIsSuppliedByTest);
    test("test_an_exported_class_supplies_only_its_constructor", assertExportedClassSuppliesOnlyItsConstructor);
    test("test_an_exported_class_scans_its_constructor_body", assertExportedClassScansItsConstructorBody);
    test("test_an_exported_class_does_not_scan_a_method_body", assertExportedClassDoesNotScanMethodBody);
    test("test_an_exported_class_scans_a_property_initializer", assertExportedClassScansPropertyInitializer);
}

function registerScanNodeTests(): void {
    test("test_a_node_with_a_tmux_call_has_the_blocked_reason", assertNodeWithTmuxCallHasBlockedReason);
    test("test_a_call_inside_a_nested_block_is_found", assertCallInsideNestedBlockIsFound);
    test("test_a_function_node_is_scanned_when_the_code_does_not_run_on_import", assertFunctionNodeIsScannedWhenCodeDoesNotRunOnImport);
    test("test_a_function_node_is_skipped_when_the_code_runs_on_import", assertFunctionNodeIsSkippedWhenCodeRunsOnImport);
    test("test_the_call_of_a_variable_statement_is_scanned_on_import", assertCallOfVariableStatementIsScannedOnImport);
    test("test_an_arrow_function_initializer_is_skipped_on_import", assertArrowFunctionInitializerIsSkippedOnImport);
    test("test_the_standard_input_name_has_the_stdin_reason", assertStandardInputNameHasStdinReason);
}

function registerScanFunctionTests(): void {
    test("test_a_function_with_no_body_has_no_reason", assertFunctionWithNoBodyHasNoReason);
    test("test_a_scanned_function_that_starts_tmux_has_the_blocked_reason", assertScannedFunctionThatStartsTmuxHasBlockedReason);
    test("test_the_argument_text_reaches_the_program_of_the_body", assertArgumentTextReachesProgramOfBody);
    test("test_the_same_function_with_the_same_arguments_is_scanned_once", assertSameFunctionWithSameArgumentsIsScannedOnce);
    test("test_the_same_function_with_other_arguments_is_scanned_again", assertSameFunctionWithOtherArgumentsIsScannedAgain);
    test("test_the_arguments_of_a_scanned_function_are_forgotten_after_the_scan", assertArgumentsOfScannedFunctionAreForgottenAfterTheScan);
    test("test_the_arguments_of_an_outer_function_are_kept_after_the_scan", assertArgumentsOfOuterFunctionAreKeptAfterTheScan);
}

function registerScanClassTests(): void {
    test("test_a_class_constructor_is_scanned", assertClassConstructorIsScanned);
    test("test_a_class_constructor_gets_the_arguments", assertClassConstructorGetsTheArguments);
    test("test_a_class_method_is_not_scanned", assertClassMethodIsNotScanned);
    test("test_a_class_property_initializer_is_scanned", assertClassPropertyInitializerIsScanned);
    test("test_a_class_property_initializer_is_scanned_once", assertClassPropertyInitializerIsScannedOnce);
    test("test_a_class_property_with_a_function_value_is_not_scanned", assertClassPropertyWithFunctionValueIsNotScanned);
}

function main(): void {
    registerScanExportTests();
    registerScanNodeTests();
    registerScanFunctionTests();
    registerScanClassTests();
}

if (import.meta.main) {
    main();
}
