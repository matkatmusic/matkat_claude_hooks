// The call tracer scans the constructor and the property initializers of a class.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import type ts from "typescript";
import { BlockReason } from "./sourceFacts.ts";
import { createFixture, createTracer, findClassDeclaration, findInitializerOf, getSpawnImport } from "./callTracerTestHelper.ts";

test("test_a_class_constructor_is_scanned", () => {
    const fixture = createFixture(`${getSpawnImport()}class Box { constructor() { spawnSync("tmux"); } }\n`);
    const tracer = createTracer(fixture);
    tracer.scanClass(findClassDeclaration(fixture, "Box"), [], new Map());
    assert.equal(tracer.reasons.has(BlockReason.Blocked), true);
});

test("test_a_class_constructor_gets_the_arguments", () => {
    const fixture = createFixture(`${getSpawnImport()}class Box { constructor(program: string) { spawnSync(program); } }\nconst made = new Box("tmux");\n`);
    const tracer = createTracer(fixture);
    const newExpression = findInitializerOf(fixture, "made") as ts.NewExpression;
    tracer.scanClass(findClassDeclaration(fixture, "Box"), newExpression.arguments!, new Map());
    assert.equal(tracer.reasons.has(BlockReason.Blocked), true);
});

test("test_a_class_method_is_not_scanned", () => {
    const fixture = createFixture(`${getSpawnImport()}class Box { start() { spawnSync("tmux"); } }\n`);
    const tracer = createTracer(fixture);
    tracer.scanClass(findClassDeclaration(fixture, "Box"), [], new Map());
    assert.equal(tracer.reasons.size, 0);
});

test("test_a_class_property_initializer_is_scanned", () => {
    const fixture = createFixture(`${getSpawnImport()}class Box { value = spawnSync("tmux"); }\n`);
    const tracer = createTracer(fixture);
    tracer.scanClass(findClassDeclaration(fixture, "Box"), [], new Map());
    assert.equal(tracer.reasons.has(BlockReason.Blocked), true);
});

test("test_a_class_property_initializer_is_scanned_once", () => {
    const fixture = createFixture(`${getSpawnImport()}class Box { value = spawnSync("tmux"); }\n`);
    const tracer = createTracer(fixture);
    const classDeclaration = findClassDeclaration(fixture, "Box");
    tracer.scanClass(classDeclaration, [], new Map());
    tracer.reasons.clear();
    tracer.scanClass(classDeclaration, [], new Map());
    assert.equal(tracer.reasons.size, 0);
});

test("test_a_class_property_with_a_function_value_is_not_scanned", () => {
    const fixture = createFixture(`${getSpawnImport()}class Box { value = () => spawnSync("tmux"); }\n`);
    const tracer = createTracer(fixture);
    tracer.scanClass(findClassDeclaration(fixture, "Box"), [], new Map());
    assert.equal(tracer.reasons.size, 0);
});
