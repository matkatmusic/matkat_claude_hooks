// The tracer reads the source with the TypeScript checker and tells which exports cannot start in a plain test.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { BlockReason, listSourceFacts, loadSourceProgram, type SourceFacts } from "./sourceFacts.ts";

// Writes a.ts and the other files into a new folder, and traces a.ts.
function traceSource(source: string, otherFiles: Record<string, string> = {}): SourceFacts {
    const folder = realpathSync(mkdtempSync(`${tmpdir()}/source facts-`));
    for (const [name, text] of Object.entries({ ...otherFiles, "a.ts": source }))
        writeFileSync(`${folder}/${name}`, text);
    return listSourceFacts(loadSourceProgram([`${folder}/a.ts`]), `${folder}/a.ts`);
}

// The reason of the export named run, or undefined when it can start in a test.
function findRunReason(body: string, before: string = "", otherFiles: Record<string, string> = {}): BlockReason | undefined {
    const facts = traceSource(`${before}\nexport function run() {\n${body}\n}\n`, otherFiles);
    return facts.untestable.find((entry) => entry.functionName === "run")?.reason;
}

const CHILD = `import { execFileSync, execSync, spawn, spawnSync } from "node:child_process";\n`;

test("test_each_kind_of_export_is_listed", () => {
    const source = [
        "export function first() {}",
        "export const second = () => 1;",
        "export default function third() {}",
        "function fourth() {}",
        "export { fourth as renamed };",
        "export class Box { public open() {} private shut() {} static make() {} #hidden() {} }",
        "export const tools = { cut() {}, glue: () => 1, size: 3 };",
        "export interface Shape { side: number }",
        "export const LIMIT = 3;",
        `export { other } from "./b.ts";`,
        `export * from "./b.ts";`,
    ].join("\n");
    const facts = traceSource(source, { "b.ts": "export function other() {}\nexport function more() {}\n" });
    assert.deepEqual([...facts.exportedNames].sort(), ["Box.make", "Box.open", "first", "renamed", "second", "third", "tools.cut", "tools.glue"]);
    assert.deepEqual(facts.untestable, []);
});

test("test_a_file_with_no_export_lists_nothing", () => {
    assert.deepEqual(traceSource("const a = 1;\n").exportedNames, []);
});

test("test_an_unnamed_default_export_is_listed_as_default", () => {
    assert.deepEqual(traceSource("export default () => 1;\n").exportedNames, ["default"]);
});

const BLOCKED_BODIES: [string, string, string][] = [
    ["spawn_tmux", CHILD, `spawn("tmux", ["ls"]);`],
    ["spawnSync_a_claude_path", CHILD, `spawnSync("/usr/local/bin/claude");`],
    ["execSync_a_tmux_line", CHILD, `execSync("tmux ls");`],
    ["Bun_spawn_claude", "", `Bun.spawn(["claude", "-p"]);`],
    ["Bun_shell_tmux", "", "Bun.$`tmux ls`;"],
    ["a_program_constant", `${CHILD}const PROGRAM = "tmux";`, `spawnSync(PROGRAM);`],
    ["a_program_parameter", `${CHILD}function start(program: string) { spawnSync(program); }`, `start("tmux");`],
    ["a_program_array_parameter", `function start(command: string[]) { Bun.spawn(command); }`, `start(["tmux", "ls"]);`],
    ["fetch", "", `fetch("http://x");`],
    ["a_WebSocket", "", `new WebSocket("ws://x");`],
    ["Bun_serve", "", `Bun.serve({ fetch: () => new Response() });`],
    ["Bun_connect", "", `Bun.connect({ hostname: "x", port: 1, socket: {} });`],
    ["node_http", `import { request } from "node:http";`, `request("http://x");`],
    ["the_net_module", `import net from "net";`, `net.connect(1);`],
    ["the_typesafe_sdk", `import { Jev } from "@typesafe-ai/sdk";`, `new Jev();`],
    ["an_anthropic_client_method", `import Anthropic from "@anthropic-ai/sdk";\nconst client = new Anthropic();`, `client.messages.create({});`],
    ["a_mod_http_fetch", "", `const $: any = {};\n$.http.fetch("x");`],
    ["a_mod_model_call", "", `const $: any = {};\n$.model.complete("x");`],
    ["a_named_callback", `${CHILD}function start() { spawnSync("tmux"); }`, `[1].forEach(start);`],
    ["a_class_method", `${CHILD}class Pane { open() { spawnSync("tmux"); } }`, `new Pane().open();`],
    ["a_constructor", `${CHILD}class Pane { constructor() { spawnSync("tmux"); } }`, `new Pane();`],
    ["an_object_member", `${CHILD}const panes = { open: () => spawnSync("tmux") };`, `panes.open();`],
    ["a_call_cycle", `function again(n: number) { run(); fetch("x"); }`, `again(1);`],
    ["a_function_asserted_to_a_type", `${CHILD}type Runner = (argv: string[]) => unknown;\nconst io = { run: ((argv: string[]) => spawnSync(argv[0])) as Runner };`, `io.run(["tmux"]);`],
    ["a_named_function_asserted_to_a_type", `${CHILD}type Runner = (argv: string[]) => unknown;\nfunction start(argv: string[]) { spawnSync(argv[0]); }\nconst io = { run: start as unknown as Runner };`, `io.run(["tmux"]);`],
    ["a_spread_object_member", `${CHILD}const panes = { open() { spawnSync("tmux"); } };\nconst lib = { ...panes };`, `lib.open();`],
    ["a_destructured_program", `${CHILD}function start(argv: string[]) { const [program, ...rest] = argv; spawnSync(program, rest); }`, `start(["tmux", "ls"]);`],
    ["a_program_that_is_computed_from_a_tmux_argument", `${CHILD}function pick(name: string) { return "/bin/" + name; }\nfunction start(argv: string[]) { const found = pick(argv[0]); spawnSync(found); }`, `start(["tmux", "ls"]);`],
];

test("test_a_program_path_made_with_join_or_resolve_is_named_by_its_last_part", () => {
    const before = `${CHILD}import { join, resolve } from "node:path";\nconst LINT = resolve(import.meta.dirname, "..", "eslint");\nconst PANE = join("/usr/bin", "tmux");`;
    assert.equal(findRunReason("spawnSync(LINT);", before), undefined);
    assert.equal(findRunReason("spawnSync(PANE);", before), BlockReason.Blocked);
});

// Only the parameters of the export itself come from the test.
const INNER_PARAMETER_BODIES: [string, BlockReason | undefined, string, string][] = [
    ["an_object_handed_to_an_inner_function", BlockReason.Blocked, `${CHILD}const panes = { open() { spawnSync("tmux"); } };\nfunction use(lib: { open(): void }) { lib.open(); }`, "use(panes);"],
    ["a_default_parameter", BlockReason.Blocked, `${CHILD}function open() { spawnSync("tmux"); }\nfunction use(step = open) { step(); }`, "use();"],
    ["a_function_handed_on_two_levels", BlockReason.Blocked, `${CHILD}function open() { spawnSync("tmux"); }\nfunction use(step: () => void) { step(); }\nfunction pass(next: () => void) { use(next); }`, "pass(open);"],
    ["a_second_call_with_another_object", BlockReason.Blocked, `${CHILD}const quiet = { open() {} };\nconst panes = { open() { spawnSync("tmux"); } };\nfunction use(lib: { open(): void }) { lib.open(); }`, "use(quiet);\nuse(panes);"],
    ["an_interface_parameter_that_nothing_fills", BlockReason.Untraced, "interface Door { open(): void }\ndeclare const doors: Door[];", "doors.forEach((door) => door.open());"],
    ["a_let_program_that_changes", BlockReason.UnnamedProgram, CHILD, `let program = "git";\nprogram = "tmux";\nspawnSync(program);`],
    ["a_built_in_method_of_an_inner_parameter", undefined, "function clean(name: string) { return name.trim(); }", `["a"].map(clean);`],
    ["a_promise_resolve_call", undefined, "", `return new Promise<number>((resolve) => resolve(1));`],
    ["a_function_that_hands_its_parameter_to_itself", undefined, "function again(step: () => void, n: number) { if (n > 0) again(step, n - 1); step(); }\nfunction quiet() {}", "again(quiet, 2);"],
];

for (const [caseName, reason, before, body] of INNER_PARAMETER_BODIES) {
    test(`test_${caseName}_is_traced`, () => {
        assert.equal(findRunReason(body, before), reason);
    });
}

test("test_the_parameter_of_an_export_that_an_inner_function_gets_is_supplied_by_the_test", () => {
    const source = `function use(box: { open(): void }, step: () => void) { box.open(); step(); }\nexport function run(box: { open(): void }, step: () => void) { use(box, step); }\n`;
    assert.deepEqual(traceSource(source).untestable, []);
});

// require() gives no type for a local file, so the tracer says that it cannot follow it.
const LOCAL_LOADS: [string, string, BlockReason][] = [
    ["require", `const lib = require("./b.ts");`, BlockReason.Untraced],
    ["await_import", `const lib = await import("./b.ts");`, BlockReason.Blocked],
];

for (const [caseName, load, reason] of LOCAL_LOADS) {
    test(`test_a_local_file_loaded_with_${caseName}_is_not_taken_as_a_package`, () => {
        const otherFiles = { "b.ts": `import { spawnSync } from "node:child_process";\nexport function openPane() { spawnSync("tmux"); }\n` };
        const facts = traceSource(`export async function run() { ${load} lib.openPane(); }\n`, otherFiles);
        assert.deepEqual(facts.untestable, [{ functionName: "run", reason }]);
    });
}

test("test_the_parameter_of_a_private_method_does_not_come_from_the_test", () => {
    const source = `${CHILD}const panes = { open() { spawnSync("tmux"); } };\nexport class Box { public start() { this.use(panes); } private use(lib: { open(): void }) { lib.open(); } }\n`;
    assert.deepEqual(traceSource(source).untestable, [{ functionName: "Box.start", reason: BlockReason.Blocked }]);
});

test("test_reading_stdin_is_named_before_the_untraced_calls_on_its_value", () => {
    const body = `const payload = JSON.parse(readFileSync(0, "utf8"));\npayload.prompt.trimStart();`;
    assert.equal(findRunReason(body, `import { readFileSync } from "node:fs";`), BlockReason.Stdin);
});

for (const [caseName, before, body] of BLOCKED_BODIES) {
    test(`test_${caseName}_is_blocked`, () => {
        assert.equal(findRunReason(body, before), BlockReason.Blocked);
    });
}

test("test_a_blocked_call_in_another_file_is_found_through_a_re_export", () => {
    const otherFiles = {
        "b.ts": `export { openPane as open } from "./c.ts";\n`,
        "c.ts": `import { spawnSync } from "node:child_process";\nexport function openPane() { spawnSync("tmux"); }\n`,
    };
    assert.equal(findRunReason("open();", `import { open } from "./b.ts";`, otherFiles), BlockReason.Blocked);
});

const FREE_BODIES: [string, string, string][] = [
    ["git", CHILD, `const result = spawnSync("git", ["status"]);\nresult.stdout.toString().split("\\n");`],
    ["a_program_parameter_that_is_git", `${CHILD}function start(program: string) { execFileSync(program); }`, `start("git");`],
    ["built_in_calls", `import { readFileSync } from "node:fs";\nimport { join } from "node:path";`, `const items: string[] = [];\nitems.push(join("a", "b"), readFileSync("x", "utf8"));\nnew Date().toISOString();\nconsole.log(JSON.stringify(items));`],
    ["a_callback_parameter", "function apply(step: () => void) { step(); }", "apply(() => 1);"],
    ["a_function_that_nothing_calls", `function unused() { fetch("x"); }`, "return 1;"],
];

for (const [caseName, before, body] of FREE_BODIES) {
    test(`test_${caseName}_can_start_in_a_test`, () => {
        assert.equal(findRunReason(body, before), undefined);
    });
}

test("test_the_own_callback_parameter_of_an_export_is_not_blocked", () => {
    const facts = traceSource("export function run(step: () => void, box: { open(): void }) { step(); box.open(); }\n");
    assert.deepEqual(facts.untestable, []);
});

const OTHER_REASONS: [string, BlockReason, string, string][] = [
    ["an_own_program_parameter", BlockReason.UnnamedProgram, CHILD, `spawnSync(process.argv[2]);`],
    ["a_shell_program", BlockReason.UnnamedProgram, CHILD, `spawnSync("sh", ["-c", "x"]);`],
    ["a_Bun_shell_that_starts_with_a_value", BlockReason.UnnamedProgram, "", "const name = process.argv[2];\nBun.$`${name} ls`;"],
    ["an_import_of_a_variable", BlockReason.Untraced, "", `const name = process.argv[2];\nimport(name);`],
    ["a_call_through_an_interface", BlockReason.Untraced, "interface Door { open(): void }\ndeclare const door: Door;", "door.open();"],
    ["a_map_of_functions", BlockReason.Untraced, "declare const table: Record<string, () => void>;", `table["x"]();`],
    ["an_any_value", BlockReason.Untraced, "", `const thing = JSON.parse("1");\nthing.open();`],
    ["reading_file_descriptor_0", BlockReason.Stdin, `import { readFileSync } from "node:fs";`, `readFileSync(0, "utf8");`],
    ["process_stdin", BlockReason.Stdin, "", `process.stdin.on("data", () => 1);`],
    ["Bun_stdin", BlockReason.Stdin, "", `return Bun.stdin.text();`],
];

for (const [caseName, reason, before, body] of OTHER_REASONS) {
    test(`test_${caseName}_gets_its_own_reason`, () => {
        assert.equal(findRunReason(body, before), reason);
    });
}

test("test_a_fallback_value_of_a_parameter_field_can_start_in_a_test", () => {
    const facts = traceSource(`export function run(failure: any) { (failure.message ?? "").replaceAll("a", "b"); (failure.kind || "x").trim(); }\n`);
    assert.deepEqual(facts.untestable, []);
});

test("test_a_program_parameter_of_the_export_itself_has_no_name", () => {
    const facts = traceSource(`${CHILD}export function run(program: string) { spawnSync(program); }\n`);
    assert.deepEqual(facts.untestable, [{ functionName: "run", reason: BlockReason.UnnamedProgram }]);
});

test("test_every_blocked_export_is_listed_and_a_free_one_is_not", () => {
    const facts = traceSource(`export function a() { fetch("x"); }\nexport const b = () => a();\nexport function c() { return 1; }\n`);
    assert.deepEqual(facts.untestable.map((entry) => entry.functionName), ["a", "b"]);
});

// The code names itself again and again. The tracer must stop at the second visit and still keep the reason of the cycle.
const CYCLE_BODIES: [string, BlockReason | undefined, string, string][] = [
    ["a_function_that_calls_itself", undefined, "function again() { again(); }", "again();"],
    ["two_functions_that_call_each_other_and_start_tmux", BlockReason.Blocked, `${CHILD}function ping() { pong(); }\nfunction pong() { ping(); spawnSync("tmux"); }`, "ping();"],
    ["a_cycle_of_three_functions_that_starts_tmux", BlockReason.Blocked, `${CHILD}function a() { b(); }\nfunction b() { c(); }\nfunction c() { a(); spawnSync("tmux"); }`, "a();"],
    ["an_object_member_that_calls_its_own_object", undefined, "const tools = { again() { tools.again(); } };", "tools.again();"],
    ["an_object_member_that_calls_its_own_object_and_starts_tmux", BlockReason.Blocked, `${CHILD}const tools = { again() { tools.again(); spawnSync("tmux"); } };`, "tools.again();"],
    ["two_values_that_name_each_other", undefined, "const first: any = second;\nconst second: any = first;", "first();"],
    ["a_function_whose_argument_grows_in_a_cycle", undefined, "function grow(text: string) { grow(text + 'a'); }", "grow('');"],
    ["a_class_that_builds_itself_in_a_static_property", undefined, "class Pane { private static instance = new Pane(); }", "new Pane();"],
    ["a_class_that_builds_itself_in_a_static_property_and_starts_tmux", BlockReason.Blocked, `${CHILD}class Pane { private static instance = new Pane(); constructor() { spawnSync("tmux"); } }`, "new Pane();"],
    ["two_classes_that_build_each_other", undefined, "class A { b = new B(); }\nclass B { a = new A(); }", "new A();"],
    ["a_cycle_of_three_classes", undefined, "class A { b = new B(); }\nclass B { c = new C(); }\nclass C { a = new A(); }", "new A();"],
    ["a_cycle_of_classes_that_starts_tmux_in_a_property", BlockReason.Blocked, `${CHILD}class A { b = new B(); }\nclass B { a = new A(); c = spawnSync("tmux"); }`, "new A();"],
    // A second call of the same code with another argument is not a loop and must still be traced.
    ["a_function_declaration_that_calls_itself_with_tmux", BlockReason.Blocked, `${CHILD}function start(program: string): void { start("tmux"); spawnSync(program); }`, `start("git");`],
    ["an_arrow_function_that_calls_itself_with_tmux", BlockReason.Blocked, `${CHILD}const start = (program: string): void => { start("tmux"); spawnSync(program); };`, `start("git");`],
    ["an_arrow_function_in_an_object_that_calls_itself_with_tmux", BlockReason.Blocked, `${CHILD}const panes = { open: (program: string): void => { panes.open("tmux"); spawnSync(program); } };`, `panes.open("git");`],
    ["a_class_that_builds_itself_with_tmux_in_a_static_property", BlockReason.Blocked, `${CHILD}class Pane { private static instance = new Pane("tmux"); constructor(program: string) { spawnSync(program); } }`, `new Pane("git");`],
    ["a_function_that_calls_itself_through_an_alias_with_tmux", BlockReason.Blocked, `${CHILD}const alias = start;\nfunction start(program: string): void { if (program === "x") alias("tmux"); spawnSync(program); }`, `start("git");`],
];

for (const [caseName, reason, before, body] of CYCLE_BODIES) {
    test(`test_${caseName}_is_traced_once`, () => {
        assert.equal(findRunReason(body, before), reason);
    });
}

test("test_an_exported_class_that_builds_itself_in_a_static_property_is_traced", () => {
    const facts = traceSource(`export class Pane { private static instance = new Pane(); public open() {} }\n`);
    assert.deepEqual(facts.untestable, []);
});

test("test_the_same_function_reached_by_two_paths_gives_one_answer", () => {
    const source = `${CHILD}function leaf() { spawnSync("tmux"); }\nfunction left() { leaf(); }\nfunction right() { leaf(); }\nexport function run() { left(); right(); }\n`;
    assert.deepEqual(traceSource(source).untestable, [{ functionName: "run", reason: BlockReason.Blocked }]);
});

// The tracer walks a chain with recursion: 1500 calls deep works and 2000 overflows the stack.
test("test_a_straight_chain_of_1000_calls_is_traced", () => {
    const chainLength = 1000;
    const functions: string[] = [`${CHILD}`];
    for (let index = 0; index < chainLength - 1; index++)
        functions.push(`function step${index}() { step${index + 1}(); }`);
    functions.push(`function step${chainLength - 1}() { spawnSync("tmux"); }`);
    assert.equal(findRunReason("step0();", functions.join("\n")), BlockReason.Blocked);
});

test("test_a_top_level_value_that_starts_tmux_is_a_blocked_initializer", () => {
    assert.equal(traceSource(`${CHILD}const panes = spawnSync("tmux");\n`).hasBlockedInitializer, true);
});

test("test_a_top_level_function_value_does_not_run_on_import", () => {
    const source = `${CHILD}function open() { spawnSync("tmux"); }\nconst later = () => open();\nconst table = { open, other: () => open() };\n`;
    assert.equal(traceSource(source).hasBlockedInitializer, false);
});
