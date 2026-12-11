// The call tracer scans one node, and skips the code that does not run on import.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { BlockReason } from "./sourceFacts.ts";
import { createFixture, createTracer, findFunctionDeclaration, findLastStatement, getSpawnImport } from "./callTracerTestHelper.ts";

test("test_a_node_with_a_tmux_call_has_the_blocked_reason", () => {
    const fixture = createFixture(`${getSpawnImport()}spawnSync("tmux");\n`);
    const tracer = createTracer(fixture);
    tracer.scanNode(findLastStatement(fixture), new Map());
    assert.equal(tracer.reasons.has(BlockReason.Blocked), true);
});

test("test_a_call_inside_a_nested_block_is_found", () => {
    const fixture = createFixture(`${getSpawnImport()}function run() { { spawnSync("tmux"); } }\n`);
    const tracer = createTracer(fixture);
    tracer.scanNode(findFunctionDeclaration(fixture, "run").body!, new Map());
    assert.equal(tracer.reasons.has(BlockReason.Blocked), true);
});

test("test_a_function_node_is_scanned_when_the_code_does_not_run_on_import", () => {
    const fixture = createFixture(`${getSpawnImport()}function run() { spawnSync("tmux"); }\n`);
    const tracer = createTracer(fixture, false);
    tracer.scanNode(findFunctionDeclaration(fixture, "run"), new Map());
    assert.equal(tracer.reasons.has(BlockReason.Blocked), true);
});

test("test_a_function_node_is_skipped_when_the_code_runs_on_import", () => {
    const fixture = createFixture(`${getSpawnImport()}function run() { spawnSync("tmux"); }\n`);
    const tracer = createTracer(fixture, true);
    tracer.scanNode(findFunctionDeclaration(fixture, "run"), new Map());
    assert.equal(tracer.reasons.size, 0);
});

test("test_the_call_of_a_variable_statement_is_scanned_on_import", () => {
    const fixture = createFixture(`${getSpawnImport()}const started = spawnSync("tmux");\n`);
    const tracer = createTracer(fixture, true);
    tracer.scanNode(findLastStatement(fixture), new Map());
    assert.equal(tracer.reasons.has(BlockReason.Blocked), true);
});

test("test_an_arrow_function_initializer_is_skipped_on_import", () => {
    const fixture = createFixture(`${getSpawnImport()}const later = () => spawnSync("tmux");\n`);
    const tracer = createTracer(fixture, true);
    tracer.scanNode(findLastStatement(fixture), new Map());
    assert.equal(tracer.reasons.size, 0);
});

test("test_the_standard_input_name_has_the_stdin_reason", () => {
    const fixture = createFixture("process.stdin;\n");
    const tracer = createTracer(fixture);
    tracer.scanNode(findLastStatement(fixture), new Map());
    assert.equal(tracer.reasons.has(BlockReason.Stdin), true);
});
