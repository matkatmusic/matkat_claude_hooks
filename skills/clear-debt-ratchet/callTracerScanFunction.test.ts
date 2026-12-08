// The call tracer scans a function body with the arguments of its call.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { BlockReason } from "./sourceFacts.ts";
import { createFixture, createTracer, findCallArguments, findFunctionDeclaration, getSpawnImport, type Fixture } from "./callTracerTestHelper.ts";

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

function main(): void {
    test("test_a_function_with_no_body_has_no_reason", assertFunctionWithNoBodyHasNoReason);
    test("test_a_scanned_function_that_starts_tmux_has_the_blocked_reason", assertScannedFunctionThatStartsTmuxHasBlockedReason);
    test("test_the_argument_text_reaches_the_program_of_the_body", assertArgumentTextReachesProgramOfBody);
    test("test_the_same_function_with_the_same_arguments_is_scanned_once", assertSameFunctionWithSameArgumentsIsScannedOnce);
    test("test_the_same_function_with_other_arguments_is_scanned_again", assertSameFunctionWithOtherArgumentsIsScannedAgain);
    test("test_the_arguments_of_a_scanned_function_are_forgotten_after_the_scan", assertArgumentsOfScannedFunctionAreForgottenAfterTheScan);
    test("test_the_arguments_of_an_outer_function_are_kept_after_the_scan", assertArgumentsOfOuterFunctionAreKeptAfterTheScan);
}

if (import.meta.main) {
    main();
}
