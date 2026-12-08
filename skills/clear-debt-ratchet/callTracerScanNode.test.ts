// The call tracer scans one node, and skips the code that does not run on import.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { BlockReason } from "./sourceFacts.ts";
import { createFixture, createTracer, findFunctionDeclaration, findLastStatement, getSpawnImport } from "./callTracerTestHelper.ts";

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

function main(): void {
    test("test_a_node_with_a_tmux_call_has_the_blocked_reason", assertNodeWithTmuxCallHasBlockedReason);
    test("test_a_call_inside_a_nested_block_is_found", assertCallInsideNestedBlockIsFound);
    test("test_a_function_node_is_scanned_when_the_code_does_not_run_on_import", assertFunctionNodeIsScannedWhenCodeDoesNotRunOnImport);
    test("test_a_function_node_is_skipped_when_the_code_runs_on_import", assertFunctionNodeIsSkippedWhenCodeRunsOnImport);
    test("test_the_call_of_a_variable_statement_is_scanned_on_import", assertCallOfVariableStatementIsScannedOnImport);
    test("test_an_arrow_function_initializer_is_skipped_on_import", assertArrowFunctionInitializerIsSkippedOnImport);
    test("test_the_standard_input_name_has_the_stdin_reason", assertStandardInputNameHasStdinReason);
}

if (import.meta.main) {
    main();
}
