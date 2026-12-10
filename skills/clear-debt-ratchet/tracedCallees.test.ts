// A called expression is followed to the code that it runs.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { BlockReason, listSourceFacts, loadSourceProgram, type SourceFacts } from "./sourceFacts.ts";

// Writes a.ts and the other files into a new folder, and traces a.ts.
function loadFactsOfSource(source: string, otherFiles: Record<string, string> = {}): SourceFacts {
    const folder = realpathSync(mkdtempSync(`${tmpdir()}/source facts-`));
    for (const [name, text] of Object.entries({ ...otherFiles, "a.ts": source }))
        writeFileSync(`${folder}/${name}`, text);
    return listSourceFacts(loadSourceProgram([`${folder}/a.ts`]), `${folder}/a.ts`);
}

// The reason of the export named run, or undefined when it can start in a test.
function findRunReason(body: string, before: string = "", otherFiles: Record<string, string> = {}): BlockReason | undefined {
    const facts = loadFactsOfSource(`${before}\nexport function run() {\n${body}\n}\n`, otherFiles);
    for (const entry of facts.untestable) {
        const isRunEntry = entry.functionName === "run";
        if (isRunEntry)
            return entry.reason;
    }
    return undefined;
}

function getChildImportText(): string {
    return `import { execFileSync, execSync, spawn, spawnSync } from "node:child_process";\n`;
}

// Only the parameters of the export itself come from the test.
function assertTheBodyIsTracedToTheReason(reason: BlockReason | undefined, before: string, body: string): void {
    assert.equal(findRunReason(body, before), reason);
}

function assertAnObjectHandedToAnInnerFunctionIsTraced(): void {
    const before = `${getChildImportText()}const panes = { open() { spawnSync("tmux"); } };\nfunction use(lib: { open(): void }) { lib.open(); }`;
    assertTheBodyIsTracedToTheReason(BlockReason.Blocked, before, "use(panes);");
}

function assertADefaultParameterIsTraced(): void {
    const before = `${getChildImportText()}function open() { spawnSync("tmux"); }\nfunction use(step = open) { step(); }`;
    assertTheBodyIsTracedToTheReason(BlockReason.Blocked, before, "use();");
}

function assertAFunctionHandedOnTwoLevelsIsTraced(): void {
    const before = `${getChildImportText()}function open() { spawnSync("tmux"); }\nfunction use(step: () => void) { step(); }\nfunction pass(next: () => void) { use(next); }`;
    assertTheBodyIsTracedToTheReason(BlockReason.Blocked, before, "pass(open);");
}

function assertASecondCallWithAnotherObjectIsTraced(): void {
    const before = `${getChildImportText()}const quiet = { open() {} };\nconst panes = { open() { spawnSync("tmux"); } };\nfunction use(lib: { open(): void }) { lib.open(); }`;
    assertTheBodyIsTracedToTheReason(BlockReason.Blocked, before, "use(quiet);\nuse(panes);");
}

function assertAnInterfaceParameterThatNothingFillsIsTraced(): void {
    const before = "interface Door { open(): void }\ndeclare const doors: Door[];";
    assertTheBodyIsTracedToTheReason(BlockReason.Untraced, before, "doors.forEach((door) => door.open());");
}

function assertALetProgramThatChangesIsTraced(): void {
    const body = `let program = "git";\nprogram = "tmux";\nspawnSync(program);`;
    assertTheBodyIsTracedToTheReason(BlockReason.UnnamedProgram, getChildImportText(), body);
}

function assertABuiltInMethodOfAnInnerParameterIsTraced(): void {
    const before = "function clean(name: string) { return name.trim(); }";
    assertTheBodyIsTracedToTheReason(undefined, before, `["a"].map(clean);`);
}

function assertAPromiseResolveCallIsTraced(): void {
    assertTheBodyIsTracedToTheReason(undefined, "", `return new Promise<number>((resolve) => resolve(1));`);
}

function assertAFunctionThatHandsItsParameterToItselfIsTraced(): void {
    const before = "function again(step: () => void, n: number) { if (n > 0) again(step, n - 1); step(); }\nfunction quiet() {}";
    assertTheBodyIsTracedToTheReason(undefined, before, "again(quiet, 2);");
}

function assertAFallbackValueOfAParameterFieldCanStartInATest(): void {
    const facts = loadFactsOfSource(`export function run(failure: any) { (failure.message ?? "").replaceAll("a", "b"); (failure.kind || "x").trim(); }\n`);
    assert.deepEqual(facts.untestable, []);
}

test("test_an_object_handed_to_an_inner_function_is_traced", assertAnObjectHandedToAnInnerFunctionIsTraced);
test("test_a_default_parameter_is_traced", assertADefaultParameterIsTraced);
test("test_a_function_handed_on_two_levels_is_traced", assertAFunctionHandedOnTwoLevelsIsTraced);
test("test_a_second_call_with_another_object_is_traced", assertASecondCallWithAnotherObjectIsTraced);
test("test_an_interface_parameter_that_nothing_fills_is_traced", assertAnInterfaceParameterThatNothingFillsIsTraced);
test("test_a_let_program_that_changes_is_traced", assertALetProgramThatChangesIsTraced);
test("test_a_built_in_method_of_an_inner_parameter_is_traced", assertABuiltInMethodOfAnInnerParameterIsTraced);
test("test_a_promise_resolve_call_is_traced", assertAPromiseResolveCallIsTraced);
test("test_a_function_that_hands_its_parameter_to_itself_is_traced", assertAFunctionThatHandsItsParameterToItselfIsTraced);

test("test_a_fallback_value_of_a_parameter_field_can_start_in_a_test", assertAFallbackValueOfAParameterFieldCanStartInATest);
