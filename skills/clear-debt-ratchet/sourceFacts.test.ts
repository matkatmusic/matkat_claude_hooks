// The tracer reads the source with the TypeScript checker and tells which exports cannot start in a plain test.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { BlockReason } from "./sourceFacts.ts";
import { getChildImportLine, getTracedSourceFacts } from "./sourceFactsTestHelpers.ts";

test("test_a_program_parameter_of_the_export_itself_has_no_name", () => {
    const facts = getTracedSourceFacts(`${getChildImportLine()}export function run(program: string) { spawnSync(program); }\n`);
    assert.deepEqual(facts.untestable, [{ functionName: "run", reason: BlockReason.UnnamedProgram }]);
});

test("test_every_blocked_export_is_listed_and_a_free_one_is_not", () => {
    const facts = getTracedSourceFacts(`export function a() { fetch("x"); }\nexport const b = () => a();\nexport function c() { return 1; }\n`);
    const functionNames: string[] = [];
    for (const entry of facts.untestable)
        functionNames.push(entry.functionName);
    assert.deepEqual(functionNames, ["a", "b"]);
});

test("test_an_exported_class_that_builds_itself_in_a_static_property_is_traced", () => {
    const facts = getTracedSourceFacts(`export class Pane { private static instance = new Pane(); public open() {} }\n`);
    assert.deepEqual(facts.untestable, []);
});

test("test_the_same_function_reached_by_two_paths_gives_one_answer", () => {
    const source = `${getChildImportLine()}function leaf() { spawnSync("tmux"); }\nfunction left() { leaf(); }\nfunction right() { leaf(); }\nexport function run() { left(); right(); }\n`;
    assert.deepEqual(getTracedSourceFacts(source).untestable, [{ functionName: "run", reason: BlockReason.Blocked }]);
});

// The tracer walks a chain with recursion: 1500 calls deep works and 2000 overflows the stack.
test("test_a_straight_chain_of_1000_calls_is_traced", () => {
    const chainLength = 1000;
    const functions: string[] = [`${getChildImportLine()}`];
    for (let index = 0; index < chainLength - 1; index++)
        functions.push(`function step${index}() { step${index + 1}(); }`);
    functions.push(`function step${chainLength - 1}() { spawnSync("tmux"); }`);
    const facts = getTracedSourceFacts(`${functions.join("\n")}\nexport function run() {\nstep0();\n}\n`);
    let runReason: BlockReason | undefined = undefined;
    for (const entry of facts.untestable) {
        const isRun = entry.functionName === "run";
        if (isRun)
            runReason = entry.reason;
    }
    assert.equal(runReason, BlockReason.Blocked);
});

test("test_a_top_level_value_that_starts_tmux_is_a_blocked_initializer", () => {
    assert.equal(getTracedSourceFacts(`${getChildImportLine()}const panes = spawnSync("tmux");\n`).hasBlockedInitializer, true);
});

test("test_a_top_level_function_value_does_not_run_on_import", () => {
    const source = `${getChildImportLine()}function open() { spawnSync("tmux"); }\nconst later = () => open();\nconst table = { open, other: () => open() };\n`;
    assert.equal(getTracedSourceFacts(source).hasBlockedInitializer, false);
});

test("test_source_facts_hold_the_exported_values", () => {
    // The traced source exports one value.
    const facts = getTracedSourceFacts("export const LIMIT = 3;\n");
    // The facts list the value with its lines.
    assert.deepEqual(facts.exportedValues, [{ name: "LIMIT", firstLine: 1, lastLine: 1 }]);
});
