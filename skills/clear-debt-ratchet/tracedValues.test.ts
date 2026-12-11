// Parameters and values are followed, and a cycle of them is traced one time.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { BlockReason } from "./sourceFacts.ts";
import { findRunReason, getChildImportLine, scanSourceFacts } from "./tracedValuesTestHelpers.ts";

test("test_the_parameter_of_an_export_that_an_inner_function_gets_is_supplied_by_the_test", () => {
    const source = `function use(box: { open(): void }, step: () => void) { box.open(); step(); }\nexport function run(box: { open(): void }, step: () => void) { use(box, step); }\n`;
    assert.deepEqual(scanSourceFacts(source).untestable, []);
});

test("test_the_parameter_of_a_private_method_does_not_come_from_the_test", () => {
    const child = getChildImportLine();
    const source = `${child}const panes = { open() { spawnSync("tmux"); } };\nexport class Box { public start() { this.use(panes); } private use(lib: { open(): void }) { lib.open(); } }\n`;
    assert.deepEqual(scanSourceFacts(source).untestable, [{ functionName: "Box.start", reason: BlockReason.Blocked }]);
});

test("test_the_own_callback_parameter_of_an_export_is_not_blocked", () => {
    const facts = scanSourceFacts("export function run(step: () => void, box: { open(): void }) { step(); box.open(); }\n");
    assert.deepEqual(facts.untestable, []);
});

// The code names itself again and again. The tracer stops at the second visit and keeps the cycle reason.
test("test_a_function_that_calls_itself_is_traced_once", () => {
    assert.equal(findRunReason("again();", "function again() { again(); }"), undefined);
});

test("test_two_functions_that_call_each_other_and_start_tmux_is_traced_once", () => {
    const child = getChildImportLine();
    assert.equal(findRunReason("ping();", `${child}function ping() { pong(); }\nfunction pong() { ping(); spawnSync("tmux"); }`), BlockReason.Blocked);
});

test("test_a_cycle_of_three_functions_that_starts_tmux_is_traced_once", () => {
    const child = getChildImportLine();
    assert.equal(findRunReason("a();", `${child}function a() { b(); }\nfunction b() { c(); }\nfunction c() { a(); spawnSync("tmux"); }`), BlockReason.Blocked);
});

test("test_an_object_member_that_calls_its_own_object_is_traced_once", () => {
    assert.equal(findRunReason("tools.again();", "const tools = { again() { tools.again(); } };"), undefined);
});

test("test_an_object_member_that_calls_its_own_object_and_starts_tmux_is_traced_once", () => {
    const child = getChildImportLine();
    assert.equal(findRunReason("tools.again();", `${child}const tools = { again() { tools.again(); spawnSync("tmux"); } };`), BlockReason.Blocked);
});

test("test_two_values_that_name_each_other_is_traced_once", () => {
    assert.equal(findRunReason("first();", "const first: any = second;\nconst second: any = first;"), undefined);
});

test("test_a_function_whose_argument_grows_in_a_cycle_is_traced_once", () => {
    assert.equal(findRunReason("grow('');", "function grow(text: string) { grow(text + 'a'); }"), undefined);
});

test("test_a_class_that_builds_itself_in_a_static_property_is_traced_once", () => {
    assert.equal(findRunReason("new Pane();", "class Pane { private static instance = new Pane(); }"), undefined);
});

test("test_a_class_that_builds_itself_in_a_static_property_and_starts_tmux_is_traced_once", () => {
    const child = getChildImportLine();
    assert.equal(findRunReason("new Pane();", `${child}class Pane { private static instance = new Pane(); constructor() { spawnSync("tmux"); } }`), BlockReason.Blocked);
});

test("test_two_classes_that_build_each_other_is_traced_once", () => {
    assert.equal(findRunReason("new A();", "class A { b = new B(); }\nclass B { a = new A(); }"), undefined);
});

test("test_a_cycle_of_three_classes_is_traced_once", () => {
    assert.equal(findRunReason("new A();", "class A { b = new B(); }\nclass B { c = new C(); }\nclass C { a = new A(); }"), undefined);
});

test("test_a_cycle_of_classes_that_starts_tmux_in_a_property_is_traced_once", () => {
    const child = getChildImportLine();
    assert.equal(findRunReason("new A();", `${child}class A { b = new B(); }\nclass B { a = new A(); c = spawnSync("tmux"); }`), BlockReason.Blocked);
});

// A second call of the same code with another argument is not a loop and must still be traced.
test("test_a_function_declaration_that_calls_itself_with_tmux_is_traced_once", () => {
    const child = getChildImportLine();
    assert.equal(findRunReason(`start("git");`, `${child}function start(program: string): void { start("tmux"); spawnSync(program); }`), BlockReason.Blocked);
});

test("test_an_arrow_function_that_calls_itself_with_tmux_is_traced_once", () => {
    const child = getChildImportLine();
    assert.equal(findRunReason(`start("git");`, `${child}const start = (program: string): void => { start("tmux"); spawnSync(program); };`), BlockReason.Blocked);
});

test("test_an_arrow_function_in_an_object_that_calls_itself_with_tmux_is_traced_once", () => {
    const child = getChildImportLine();
    assert.equal(findRunReason(`panes.open("git");`, `${child}const panes = { open: (program: string): void => { panes.open("tmux"); spawnSync(program); } };`), BlockReason.Blocked);
});

test("test_a_class_that_builds_itself_with_tmux_in_a_static_property_is_traced_once", () => {
    const child = getChildImportLine();
    assert.equal(findRunReason(`new Pane("git");`, `${child}class Pane { private static instance = new Pane("tmux"); constructor(program: string) { spawnSync(program); } }`), BlockReason.Blocked);
});

test("test_a_function_that_calls_itself_through_an_alias_with_tmux_is_traced_once", () => {
    const child = getChildImportLine();
    assert.equal(findRunReason(`start("git");`, `${child}const alias = start;\nfunction start(program: string): void { if (program === "x") alias("tmux"); spawnSync(program); }`), BlockReason.Blocked);
});
