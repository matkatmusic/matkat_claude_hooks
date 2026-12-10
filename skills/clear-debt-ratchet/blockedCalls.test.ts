// Calls that start programs, use the network or read stdin keep an export out of plain tests.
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

function buildReasonAssertion(body: string, before: string, reason: BlockReason | undefined): () => void {
    function assertRunReason(): void {
        assert.equal(findRunReason(body, before), reason);
    }
    return assertRunReason;
}

function listSpawnBlockedBodies(): [string, string, string][] {
    const child = getChildImportLine();
    return [
        ["spawn_tmux", child, `spawn("tmux", ["ls"]);`],
        ["spawnSync_a_claude_path", child, `spawnSync("/usr/local/bin/claude");`],
        ["execSync_a_tmux_line", child, `execSync("tmux ls");`],
        ["Bun_spawn_claude", "", `Bun.spawn(["claude", "-p"]);`],
        ["Bun_shell_tmux", "", "Bun.$`tmux ls`;"],
        ["a_program_constant", `${child}const PROGRAM = "tmux";`, `spawnSync(PROGRAM);`],
        ["a_program_parameter", `${child}function start(program: string) { spawnSync(program); }`, `start("tmux");`],
        ["a_program_array_parameter", `function start(command: string[]) { Bun.spawn(command); }`, `start(["tmux", "ls"]);`],
        ["a_named_callback", `${child}function start() { spawnSync("tmux"); }`, `[1].forEach(start);`],
        ["a_class_method", `${child}class Pane { open() { spawnSync("tmux"); } }`, `new Pane().open();`],
    ];
}

function listNetworkBlockedBodies(): [string, string, string][] {
    return [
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
    ];
}

function listIndirectBlockedBodies(): [string, string, string][] {
    const child = getChildImportLine();
    return [
        ["a_constructor", `${child}class Pane { constructor() { spawnSync("tmux"); } }`, `new Pane();`],
        ["an_object_member", `${child}const panes = { open: () => spawnSync("tmux") };`, `panes.open();`],
        ["a_call_cycle", `function again(n: number) { run(); fetch("x"); }`, `again(1);`],
        ["a_function_asserted_to_a_type", `${child}type Runner = (argv: string[]) => unknown;\nconst io = { run: ((argv: string[]) => spawnSync(argv[0])) as Runner };`, `io.run(["tmux"]);`],
        ["a_named_function_asserted_to_a_type", `${child}type Runner = (argv: string[]) => unknown;\nfunction start(argv: string[]) { spawnSync(argv[0]); }\nconst io = { run: start as unknown as Runner };`, `io.run(["tmux"]);`],
        ["a_spread_object_member", `${child}const panes = { open() { spawnSync("tmux"); } };\nconst lib = { ...panes };`, `lib.open();`],
        ["a_destructured_program", `${child}function start(argv: string[]) { const [program, ...rest] = argv; spawnSync(program, rest); }`, `start(["tmux", "ls"]);`],
        ["a_program_that_is_computed_from_a_tmux_argument", `${child}function pick(name: string) { return "/bin/" + name; }\nfunction start(argv: string[]) { const found = pick(argv[0]); spawnSync(found); }`, `start(["tmux", "ls"]);`],
    ];
}

function listFreeBodies(): [string, string, string][] {
    const child = getChildImportLine();
    return [
        ["git", child, `const result = spawnSync("git", ["status"]);\nresult.stdout.toString().split("\\n");`],
        ["a_program_parameter_that_is_git", `${child}function start(program: string) { execFileSync(program); }`, `start("git");`],
        ["built_in_calls", `import { readFileSync } from "node:fs";\nimport { join } from "node:path";`, `const items: string[] = [];\nitems.push(join("a", "b"), readFileSync("x", "utf8"));\nnew Date().toISOString();\nconsole.log(JSON.stringify(items));`],
        ["a_callback_parameter", "function apply(step: () => void) { step(); }", "apply(() => 1);"],
        ["a_function_that_nothing_calls", `function unused() { fetch("x"); }`, "return 1;"],
    ];
}

function listOtherReasons(): [string, BlockReason, string, string][] {
    const child = getChildImportLine();
    return [
        ["an_own_program_parameter", BlockReason.UnnamedProgram, child, `spawnSync(process.argv[2]);`],
        ["a_shell_program", BlockReason.UnnamedProgram, child, `spawnSync("sh", ["-c", "x"]);`],
        ["a_Bun_shell_that_starts_with_a_value", BlockReason.UnnamedProgram, "", "const name = process.argv[2];\nBun.$`${name} ls`;"],
        ["an_import_of_a_variable", BlockReason.Untraced, "", `const name = process.argv[2];\nimport(name);`],
        ["a_call_through_an_interface", BlockReason.Untraced, "interface Door { open(): void }\ndeclare const door: Door;", "door.open();"],
        ["a_map_of_functions", BlockReason.Untraced, "declare const table: Record<string, () => void>;", `table["x"]();`],
        ["an_any_value", BlockReason.Untraced, "", `const thing = JSON.parse("1");\nthing.open();`],
        ["reading_file_descriptor_0", BlockReason.Stdin, `import { readFileSync } from "node:fs";`, `readFileSync(0, "utf8");`],
        ["process_stdin", BlockReason.Stdin, "", `process.stdin.on("data", () => 1);`],
        ["Bun_stdin", BlockReason.Stdin, "", `return Bun.stdin.text();`],
    ];
}

function assertStdinIsNamedBeforeUntracedCalls(): void {
    const body = `const payload = JSON.parse(readFileSync(0, "utf8"));\npayload.prompt.trimStart();`;
    assert.equal(findRunReason(body, `import { readFileSync } from "node:fs";`), BlockReason.Stdin);
}

function assertBlockedCallInOtherFileIsFound(): void {
    const otherFiles = {
        "b.ts": `export { openPane as open } from "./c.ts";\n`,
        "c.ts": `import { spawnSync } from "node:child_process";\nexport function openPane() { spawnSync("tmux"); }\n`,
    };
    assert.equal(findRunReason("open();", `import { open } from "./b.ts";`, otherFiles), BlockReason.Blocked);
}

function registerBlockedBodyTests(): void {
    const blockedBodies = [...listSpawnBlockedBodies(), ...listNetworkBlockedBodies(), ...listIndirectBlockedBodies()];
    for (const [caseName, before, body] of blockedBodies)
        test(`test_${caseName}_is_blocked`, buildReasonAssertion(body, before, BlockReason.Blocked));
}

function registerFreeBodyTests(): void {
    for (const [caseName, before, body] of listFreeBodies())
        test(`test_${caseName}_can_start_in_a_test`, buildReasonAssertion(body, before, undefined));
}

function registerOtherReasonTests(): void {
    for (const [caseName, reason, before, body] of listOtherReasons())
        test(`test_${caseName}_gets_its_own_reason`, buildReasonAssertion(body, before, reason));
}

function main(): void {
    test("test_reading_stdin_is_named_before_the_untraced_calls_on_its_value", assertStdinIsNamedBeforeUntracedCalls);
    registerBlockedBodyTests();
    test("test_a_blocked_call_in_another_file_is_found_through_a_re_export", assertBlockedCallInOtherFileIsFound);
    registerFreeBodyTests();
    registerOtherReasonTests();
}

if (import.meta.main) {
    main();
}
