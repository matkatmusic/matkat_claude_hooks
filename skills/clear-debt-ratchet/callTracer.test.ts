// The call tracer walks the code that a test would start, and collects why it cannot start in a plain test.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { BlockReason } from "./sourceFacts.ts";
import { createFixture, createTracer, findClassDeclaration, findFunctionDeclaration, findMemberOfKind, getSpawnImport } from "./callTracerTestHelper.ts";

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

function main(): void {
    test("test_an_exported_function_that_starts_tmux_has_the_blocked_reason", assertExportedFunctionThatStartsTmuxHasBlockedReason);
    test("test_an_exported_function_with_no_call_has_no_reason", assertExportedFunctionWithNoCallHasNoReason);
    test("test_an_exported_function_is_supplied_by_the_test", assertExportedFunctionIsSuppliedByTest);
    test("test_an_exported_class_supplies_only_its_constructor", assertExportedClassSuppliesOnlyItsConstructor);
    test("test_an_exported_class_scans_its_constructor_body", assertExportedClassScansItsConstructorBody);
    test("test_an_exported_class_does_not_scan_a_method_body", assertExportedClassDoesNotScanMethodBody);
    test("test_an_exported_class_scans_a_property_initializer", assertExportedClassScansPropertyInitializer);
}

if (import.meta.main) {
    main();
}
