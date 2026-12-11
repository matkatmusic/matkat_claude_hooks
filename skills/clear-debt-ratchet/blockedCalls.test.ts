// Calls that start programs, use the network or read stdin keep an export out of plain tests.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { BlockReason } from "./sourceFacts.ts";
import { assertRunReason, findRunReason, getChildImportLine } from "./blockedCallsTestHelpers.ts";

test("test_reading_stdin_is_named_before_the_untraced_calls_on_its_value", () => {
    const body = `const payload = JSON.parse(readFileSync(0, "utf8"));\npayload.prompt.trimStart();`;
    assert.equal(findRunReason(body, `import { readFileSync } from "node:fs";`), BlockReason.Stdin);
});

test("test_spawn_tmux_is_blocked", () => {
    assertRunReason(`spawn("tmux", ["ls"]);`, getChildImportLine(), BlockReason.Blocked);
});

test("test_spawnSync_a_claude_path_is_blocked", () => {
    assertRunReason(`spawnSync("/usr/local/bin/claude");`, getChildImportLine(), BlockReason.Blocked);
});

test("test_execSync_a_tmux_line_is_blocked", () => {
    assertRunReason(`execSync("tmux ls");`, getChildImportLine(), BlockReason.Blocked);
});

test("test_Bun_spawn_claude_is_blocked", () => {
    assertRunReason(`Bun.spawn(["claude", "-p"]);`, "", BlockReason.Blocked);
});

test("test_Bun_shell_tmux_is_blocked", () => {
    assertRunReason("Bun.$`tmux ls`;", "", BlockReason.Blocked);
});

test("test_a_program_constant_is_blocked", () => {
    assertRunReason(`spawnSync(PROGRAM);`, `${getChildImportLine()}const PROGRAM = "tmux";`, BlockReason.Blocked);
});

test("test_a_program_parameter_is_blocked", () => {
    assertRunReason(`start("tmux");`, `${getChildImportLine()}function start(program: string) { spawnSync(program); }`, BlockReason.Blocked);
});

test("test_a_program_array_parameter_is_blocked", () => {
    assertRunReason(`start(["tmux", "ls"]);`, `function start(command: string[]) { Bun.spawn(command); }`, BlockReason.Blocked);
});

test("test_a_named_callback_is_blocked", () => {
    assertRunReason(`[1].forEach(start);`, `${getChildImportLine()}function start() { spawnSync("tmux"); }`, BlockReason.Blocked);
});

test("test_a_class_method_is_blocked", () => {
    assertRunReason(`new Pane().open();`, `${getChildImportLine()}class Pane { open() { spawnSync("tmux"); } }`, BlockReason.Blocked);
});

test("test_fetch_is_blocked", () => {
    assertRunReason(`fetch("http://x");`, "", BlockReason.Blocked);
});

test("test_a_WebSocket_is_blocked", () => {
    assertRunReason(`new WebSocket("ws://x");`, "", BlockReason.Blocked);
});

test("test_Bun_serve_is_blocked", () => {
    assertRunReason(`Bun.serve({ fetch: () => new Response() });`, "", BlockReason.Blocked);
});

test("test_Bun_connect_is_blocked", () => {
    assertRunReason(`Bun.connect({ hostname: "x", port: 1, socket: {} });`, "", BlockReason.Blocked);
});

test("test_node_http_is_blocked", () => {
    assertRunReason(`request("http://x");`, `import { request } from "node:http";`, BlockReason.Blocked);
});

test("test_the_net_module_is_blocked", () => {
    assertRunReason(`net.connect(1);`, `import net from "net";`, BlockReason.Blocked);
});

test("test_the_typesafe_sdk_is_blocked", () => {
    assertRunReason(`new Jev();`, `import { Jev } from "@typesafe-ai/sdk";`, BlockReason.Blocked);
});

test("test_an_anthropic_client_method_is_blocked", () => {
    assertRunReason(`client.messages.create({});`, `import Anthropic from "@anthropic-ai/sdk";\nconst client = new Anthropic();`, BlockReason.Blocked);
});

test("test_a_mod_http_fetch_is_blocked", () => {
    assertRunReason(`const $: any = {};\n$.http.fetch("x");`, "", BlockReason.Blocked);
});

test("test_a_mod_model_call_is_blocked", () => {
    assertRunReason(`const $: any = {};\n$.model.complete("x");`, "", BlockReason.Blocked);
});

test("test_a_constructor_is_blocked", () => {
    assertRunReason(`new Pane();`, `${getChildImportLine()}class Pane { constructor() { spawnSync("tmux"); } }`, BlockReason.Blocked);
});

test("test_an_object_member_is_blocked", () => {
    assertRunReason(`panes.open();`, `${getChildImportLine()}const panes = { open: () => spawnSync("tmux") };`, BlockReason.Blocked);
});

test("test_a_call_cycle_is_blocked", () => {
    assertRunReason(`again(1);`, `function again(n: number) { run(); fetch("x"); }`, BlockReason.Blocked);
});

test("test_a_function_asserted_to_a_type_is_blocked", () => {
    assertRunReason(`io.run(["tmux"]);`, `${getChildImportLine()}type Runner = (argv: string[]) => unknown;\nconst io = { run: ((argv: string[]) => spawnSync(argv[0])) as Runner };`, BlockReason.Blocked);
});

test("test_a_named_function_asserted_to_a_type_is_blocked", () => {
    assertRunReason(`io.run(["tmux"]);`, `${getChildImportLine()}type Runner = (argv: string[]) => unknown;\nfunction start(argv: string[]) { spawnSync(argv[0]); }\nconst io = { run: start as unknown as Runner };`, BlockReason.Blocked);
});

test("test_a_spread_object_member_is_blocked", () => {
    assertRunReason(`lib.open();`, `${getChildImportLine()}const panes = { open() { spawnSync("tmux"); } };\nconst lib = { ...panes };`, BlockReason.Blocked);
});

test("test_a_destructured_program_is_blocked", () => {
    assertRunReason(`start(["tmux", "ls"]);`, `${getChildImportLine()}function start(argv: string[]) { const [program, ...rest] = argv; spawnSync(program, rest); }`, BlockReason.Blocked);
});

test("test_a_program_that_is_computed_from_a_tmux_argument_is_blocked", () => {
    assertRunReason(`start(["tmux", "ls"]);`, `${getChildImportLine()}function pick(name: string) { return "/bin/" + name; }\nfunction start(argv: string[]) { const found = pick(argv[0]); spawnSync(found); }`, BlockReason.Blocked);
});
