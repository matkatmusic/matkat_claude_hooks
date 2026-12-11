// The call tracer collects why the code a test starts cannot run in a plain test.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { BlockReason } from "./sourceFacts.ts";
import { createFixture, createTracer, findClassDeclaration, findFunctionDeclaration, findMemberOfKind, getSpawnImport } from "./callTracerTestHelper.ts";

test("test_an_exported_function_that_starts_tmux_has_the_blocked_reason", () => {
    const fixture = createFixture(`${getSpawnImport()}export function run() { spawnSync("tmux"); }\n`);
    const tracer = createTracer(fixture);
    tracer.scanExport(findFunctionDeclaration(fixture, "run"));
    assert.equal(tracer.reasons.has(BlockReason.Blocked), true);
});

test("test_an_exported_function_with_no_call_has_no_reason", () => {
    const fixture = createFixture("export function run() {}\n");
    const tracer = createTracer(fixture);
    tracer.scanExport(findFunctionDeclaration(fixture, "run"));
    assert.equal(tracer.reasons.size, 0);
});

test("test_an_exported_function_is_supplied_by_the_test", () => {
    const fixture = createFixture("export function run() {}\n");
    const tracer = createTracer(fixture);
    const declaration = findFunctionDeclaration(fixture, "run");
    tracer.scanExport(declaration);
    assert.equal(tracer.suppliedFunctions.has(declaration), true);
});

test("test_an_exported_class_supplies_only_its_constructor", () => {
    const fixture = createFixture("export class Box { constructor(public size: number) {} start() {} }\n");
    const tracer = createTracer(fixture);
    const classDeclaration = findClassDeclaration(fixture, "Box");
    tracer.scanExport(classDeclaration);
    const constructorKind = fixture.compiler.typescript.SyntaxKind.Constructor;
    assert.equal(tracer.suppliedFunctions.size, 1);
    assert.equal(tracer.suppliedFunctions.has(findMemberOfKind(classDeclaration, constructorKind)), true);
});

test("test_an_exported_class_scans_its_constructor_body", () => {
    const fixture = createFixture(`${getSpawnImport()}export class Box { constructor() { spawnSync("tmux"); } }\n`);
    const tracer = createTracer(fixture);
    tracer.scanExport(findClassDeclaration(fixture, "Box"));
    assert.equal(tracer.reasons.has(BlockReason.Blocked), true);
});

test("test_an_exported_class_does_not_scan_a_method_body", () => {
    const fixture = createFixture(`${getSpawnImport()}export class Box { start() { spawnSync("tmux"); } }\n`);
    const tracer = createTracer(fixture);
    tracer.scanExport(findClassDeclaration(fixture, "Box"));
    assert.equal(tracer.reasons.size, 0);
});

test("test_an_exported_class_scans_a_property_initializer", () => {
    const fixture = createFixture(`${getSpawnImport()}export class Box { value = spawnSync("tmux"); }\n`);
    const tracer = createTracer(fixture);
    tracer.scanExport(findClassDeclaration(fixture, "Box"));
    assert.equal(tracer.reasons.has(BlockReason.Blocked), true);
});
