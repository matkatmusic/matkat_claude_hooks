// Parameters and values are followed, and a cycle of them is traced one time.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { BlockReason, listSourceFacts, loadSourceProgram, type SourceFacts } from "./sourceFacts.ts";

// Writes a.ts and the other files into a new folder, and traces a.ts.
function scanSourceFacts(source: string, otherFiles: Record<string, string> = {}): SourceFacts {
    const folder = realpathSync(mkdtempSync(`${tmpdir()}/source facts-`));
    for (const [name, text] of Object.entries({ ...otherFiles, "a.ts": source }))
        writeFileSync(`${folder}/${name}`, text);
    return listSourceFacts(loadSourceProgram([`${folder}/a.ts`]), `${folder}/a.ts`);
}

// The reason of the export named run, or undefined when it can start in a test.
function findRunReason(body: string, before: string = "", otherFiles: Record<string, string> = {}): BlockReason | undefined {
    const facts = scanSourceFacts(`${before}\nexport function run() {\n${body}\n}\n`, otherFiles);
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

function assertParameterOfExportThatInnerFunctionGetsIsSuppliedByTest(): void {
    const source = `function use(box: { open(): void }, step: () => void) { box.open(); step(); }\nexport function run(box: { open(): void }, step: () => void) { use(box, step); }\n`;
    assert.deepEqual(scanSourceFacts(source).untestable, []);
}

function assertParameterOfPrivateMethodDoesNotComeFromTest(): void {
    const child = getChildImportLine();
    const source = `${child}const panes = { open() { spawnSync("tmux"); } };\nexport class Box { public start() { this.use(panes); } private use(lib: { open(): void }) { lib.open(); } }\n`;
    assert.deepEqual(scanSourceFacts(source).untestable, [{ functionName: "Box.start", reason: BlockReason.Blocked }]);
}

function assertOwnCallbackParameterOfExportIsNotBlocked(): void {
    const facts = scanSourceFacts("export function run(step: () => void, box: { open(): void }) { step(); box.open(); }\n");
    assert.deepEqual(facts.untestable, []);
}

// The code names itself again and again. The tracer stops at the second visit and keeps the cycle reason.
function listFunctionCycleBodies(): [string, BlockReason | undefined, string, string][] {
    const child = getChildImportLine();
    return [
        ["a_function_that_calls_itself", undefined, "function again() { again(); }", "again();"],
        ["two_functions_that_call_each_other_and_start_tmux", BlockReason.Blocked, `${child}function ping() { pong(); }\nfunction pong() { ping(); spawnSync("tmux"); }`, "ping();"],
        ["a_cycle_of_three_functions_that_starts_tmux", BlockReason.Blocked, `${child}function a() { b(); }\nfunction b() { c(); }\nfunction c() { a(); spawnSync("tmux"); }`, "a();"],
        ["an_object_member_that_calls_its_own_object", undefined, "const tools = { again() { tools.again(); } };", "tools.again();"],
        ["an_object_member_that_calls_its_own_object_and_starts_tmux", BlockReason.Blocked, `${child}const tools = { again() { tools.again(); spawnSync("tmux"); } };`, "tools.again();"],
        ["two_values_that_name_each_other", undefined, "const first: any = second;\nconst second: any = first;", "first();"],
        ["a_function_whose_argument_grows_in_a_cycle", undefined, "function grow(text: string) { grow(text + 'a'); }", "grow('');"],
    ];
}

function listClassCycleBodies(): [string, BlockReason | undefined, string, string][] {
    const child = getChildImportLine();
    return [
        ["a_class_that_builds_itself_in_a_static_property", undefined, "class Pane { private static instance = new Pane(); }", "new Pane();"],
        ["a_class_that_builds_itself_in_a_static_property_and_starts_tmux", BlockReason.Blocked, `${child}class Pane { private static instance = new Pane(); constructor() { spawnSync("tmux"); } }`, "new Pane();"],
        ["two_classes_that_build_each_other", undefined, "class A { b = new B(); }\nclass B { a = new A(); }", "new A();"],
        ["a_cycle_of_three_classes", undefined, "class A { b = new B(); }\nclass B { c = new C(); }\nclass C { a = new A(); }", "new A();"],
        ["a_cycle_of_classes_that_starts_tmux_in_a_property", BlockReason.Blocked, `${child}class A { b = new B(); }\nclass B { a = new A(); c = spawnSync("tmux"); }`, "new A();"],
    ];
}

// A second call of the same code with another argument is not a loop and must still be traced.
function listChangedArgumentCycleBodies(): [string, BlockReason | undefined, string, string][] {
    const child = getChildImportLine();
    return [
        ["a_function_declaration_that_calls_itself_with_tmux", BlockReason.Blocked, `${child}function start(program: string): void { start("tmux"); spawnSync(program); }`, `start("git");`],
        ["an_arrow_function_that_calls_itself_with_tmux", BlockReason.Blocked, `${child}const start = (program: string): void => { start("tmux"); spawnSync(program); };`, `start("git");`],
        ["an_arrow_function_in_an_object_that_calls_itself_with_tmux", BlockReason.Blocked, `${child}const panes = { open: (program: string): void => { panes.open("tmux"); spawnSync(program); } };`, `panes.open("git");`],
        ["a_class_that_builds_itself_with_tmux_in_a_static_property", BlockReason.Blocked, `${child}class Pane { private static instance = new Pane("tmux"); constructor(program: string) { spawnSync(program); } }`, `new Pane("git");`],
        ["a_function_that_calls_itself_through_an_alias_with_tmux", BlockReason.Blocked, `${child}const alias = start;\nfunction start(program: string): void { if (program === "x") alias("tmux"); spawnSync(program); }`, `start("git");`],
    ];
}

function buildReasonAssertion(body: string, before: string, reason: BlockReason | undefined): () => void {
    function assertRunReason(): void {
        assert.equal(findRunReason(body, before), reason);
    }
    return assertRunReason;
}

function registerCycleTests(): void {
    const cycleBodies = [...listFunctionCycleBodies(), ...listClassCycleBodies(), ...listChangedArgumentCycleBodies()];
    for (const [caseName, reason, before, body] of cycleBodies)
        test(`test_${caseName}_is_traced_once`, buildReasonAssertion(body, before, reason));
}

function main(): void {
    test("test_the_parameter_of_an_export_that_an_inner_function_gets_is_supplied_by_the_test", assertParameterOfExportThatInnerFunctionGetsIsSuppliedByTest);
    test("test_the_parameter_of_a_private_method_does_not_come_from_the_test", assertParameterOfPrivateMethodDoesNotComeFromTest);
    test("test_the_own_callback_parameter_of_an_export_is_not_blocked", assertOwnCallbackParameterOfExportIsNotBlocked);
    registerCycleTests();
}

if (import.meta.main) {
    main();
}
