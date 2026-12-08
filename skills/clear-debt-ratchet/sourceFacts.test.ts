// The tracer reads the source with the TypeScript checker and tells which exports cannot start in a plain test.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { BlockReason, listSourceFacts, loadSourceProgram, type SourceFacts } from "./sourceFacts.ts";

// Writes a.ts and the other files into a new folder, and traces a.ts.
function getTracedSourceFacts(source: string, otherFiles: Record<string, string> = {}): SourceFacts {
    const folder = realpathSync(mkdtempSync(`${tmpdir()}/source facts-`));
    for (const [name, text] of Object.entries({ ...otherFiles, "a.ts": source }))
        writeFileSync(`${folder}/${name}`, text);
    return listSourceFacts(loadSourceProgram([`${folder}/a.ts`]), `${folder}/a.ts`);
}

// The reason of the export named run, or undefined when it can start in a test.
function findRunReason(body: string, before: string = "", otherFiles: Record<string, string> = {}): BlockReason | undefined {
    const facts = getTracedSourceFacts(`${before}\nexport function run() {\n${body}\n}\n`, otherFiles);
    for (const entry of facts.untestable) {
        const isRun = entry.functionName === "run";
        if (isRun)
            return entry.reason;
    }
    return undefined;
}

function getChildImportLine(): string {
    return `import { execFileSync, execSync, spawn, spawnSync } from "node:child_process";\n`;
}

function listFunctionNames(untestable: SourceFacts["untestable"]): string[] {
    const functionNames: string[] = [];
    for (const entry of untestable)
        functionNames.push(entry.functionName);
    return functionNames;
}

function assertProgramParameterOfExportHasNoName(): void {
    const facts = getTracedSourceFacts(`${getChildImportLine()}export function run(program: string) { spawnSync(program); }\n`);
    assert.deepEqual(facts.untestable, [{ functionName: "run", reason: BlockReason.UnnamedProgram }]);
}
test("test_a_program_parameter_of_the_export_itself_has_no_name", assertProgramParameterOfExportHasNoName);

function assertEveryBlockedExportIsListedAndFreeOneIsNot(): void {
    const facts = getTracedSourceFacts(`export function a() { fetch("x"); }\nexport const b = () => a();\nexport function c() { return 1; }\n`);
    assert.deepEqual(listFunctionNames(facts.untestable), ["a", "b"]);
}
test("test_every_blocked_export_is_listed_and_a_free_one_is_not", assertEveryBlockedExportIsListedAndFreeOneIsNot);

function assertExportedClassWithStaticPropertyIsTraced(): void {
    const facts = getTracedSourceFacts(`export class Pane { private static instance = new Pane(); public open() {} }\n`);
    assert.deepEqual(facts.untestable, []);
}
test("test_an_exported_class_that_builds_itself_in_a_static_property_is_traced", assertExportedClassWithStaticPropertyIsTraced);

function assertSameFunctionReachedByTwoPathsGivesOneAnswer(): void {
    const source = `${getChildImportLine()}function leaf() { spawnSync("tmux"); }\nfunction left() { leaf(); }\nfunction right() { leaf(); }\nexport function run() { left(); right(); }\n`;
    assert.deepEqual(getTracedSourceFacts(source).untestable, [{ functionName: "run", reason: BlockReason.Blocked }]);
}
test("test_the_same_function_reached_by_two_paths_gives_one_answer", assertSameFunctionReachedByTwoPathsGivesOneAnswer);

// The tracer walks a chain with recursion: 1500 calls deep works and 2000 overflows the stack.
function assertStraightChainOf1000CallsIsTraced(): void {
    const chainLength = 1000;
    const functions: string[] = [`${getChildImportLine()}`];
    for (let index = 0; index < chainLength - 1; index++)
        functions.push(`function step${index}() { step${index + 1}(); }`);
    functions.push(`function step${chainLength - 1}() { spawnSync("tmux"); }`);
    assert.equal(findRunReason("step0();", functions.join("\n")), BlockReason.Blocked);
}
test("test_a_straight_chain_of_1000_calls_is_traced", assertStraightChainOf1000CallsIsTraced);

function assertTopLevelValueThatStartsTmuxIsBlockedInitializer(): void {
    assert.equal(getTracedSourceFacts(`${getChildImportLine()}const panes = spawnSync("tmux");\n`).hasBlockedInitializer, true);
}
test("test_a_top_level_value_that_starts_tmux_is_a_blocked_initializer", assertTopLevelValueThatStartsTmuxIsBlockedInitializer);

function assertTopLevelFunctionValueDoesNotRunOnImport(): void {
    const source = `${getChildImportLine()}function open() { spawnSync("tmux"); }\nconst later = () => open();\nconst table = { open, other: () => open() };\n`;
    assert.equal(getTracedSourceFacts(source).hasBlockedInitializer, false);
}
test("test_a_top_level_function_value_does_not_run_on_import", assertTopLevelFunctionValueDoesNotRunOnImport);

function assertSourceFactsHoldExportedValues(): void {
    // The traced source exports one value.
    const facts = getTracedSourceFacts("export const LIMIT = 3;\n");
    // The facts list the value with its lines.
    assert.deepEqual(facts.exportedValues, [{ name: "LIMIT", firstLine: 1, lastLine: 1 }]);
}
test("test_source_facts_hold_the_exported_values", assertSourceFactsHoldExportedValues);
