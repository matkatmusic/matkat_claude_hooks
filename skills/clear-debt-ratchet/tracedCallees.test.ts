// A called expression is followed to the code that it runs.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { BlockReason } from "./sourceFacts.ts";
import { findRunReason, getChildImportText, loadFactsOfSource } from "./tracedCalleesTestHelpers.ts";

// Only the parameters of the export itself come from the test.
test("test_an_object_handed_to_an_inner_function_is_traced", () => {
    const before = `${getChildImportText()}const panes = { open() { spawnSync("tmux"); } };\nfunction use(lib: { open(): void }) { lib.open(); }`;
    assert.equal(findRunReason("use(panes);", before), BlockReason.Blocked);
});

test("test_a_default_parameter_is_traced", () => {
    const before = `${getChildImportText()}function open() { spawnSync("tmux"); }\nfunction use(step = open) { step(); }`;
    assert.equal(findRunReason("use();", before), BlockReason.Blocked);
});

test("test_a_function_handed_on_two_levels_is_traced", () => {
    const before = `${getChildImportText()}function open() { spawnSync("tmux"); }\nfunction use(step: () => void) { step(); }\nfunction pass(next: () => void) { use(next); }`;
    assert.equal(findRunReason("pass(open);", before), BlockReason.Blocked);
});

test("test_a_second_call_with_another_object_is_traced", () => {
    const before = `${getChildImportText()}const quiet = { open() {} };\nconst panes = { open() { spawnSync("tmux"); } };\nfunction use(lib: { open(): void }) { lib.open(); }`;
    assert.equal(findRunReason("use(quiet);\nuse(panes);", before), BlockReason.Blocked);
});

test("test_an_interface_parameter_that_nothing_fills_is_traced", () => {
    const before = "interface Door { open(): void }\ndeclare const doors: Door[];";
    assert.equal(findRunReason("doors.forEach((door) => door.open());", before), BlockReason.Untraced);
});

test("test_a_let_program_that_changes_is_traced", () => {
    const body = `let program = "git";\nprogram = "tmux";\nspawnSync(program);`;
    assert.equal(findRunReason(body, getChildImportText()), BlockReason.UnnamedProgram);
});

test("test_a_built_in_method_of_an_inner_parameter_is_traced", () => {
    const before = "function clean(name: string) { return name.trim(); }";
    assert.equal(findRunReason(`["a"].map(clean);`, before), undefined);
});

test("test_a_promise_resolve_call_is_traced", () => {
    assert.equal(findRunReason(`return new Promise<number>((resolve) => resolve(1));`, ""), undefined);
});

test("test_a_function_that_hands_its_parameter_to_itself_is_traced", () => {
    const before = "function again(step: () => void, n: number) { if (n > 0) again(step, n - 1); step(); }\nfunction quiet() {}";
    assert.equal(findRunReason("again(quiet, 2);", before), undefined);
});

test("test_a_fallback_value_of_a_parameter_field_can_start_in_a_test", () => {
    const facts = loadFactsOfSource(`export function run(failure: any) { (failure.message ?? "").replaceAll("a", "b"); (failure.kind || "x").trim(); }\n`);
    assert.deepEqual(facts.untestable, []);
});
