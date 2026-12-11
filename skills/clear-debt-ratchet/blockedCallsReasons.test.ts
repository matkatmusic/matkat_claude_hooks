// Calls that start programs, use the network or read stdin keep an export out of plain tests.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { BlockReason } from "./sourceFacts.ts";
import { assertRunReason, findRunReason, getChildImportLine } from "./blockedCallsTestHelpers.ts";

test("test_a_blocked_call_in_another_file_is_found_through_a_re_export", () => {
    const otherFiles = {
        "b.ts": `export { openPane as open } from "./c.ts";\n`,
        "c.ts": `import { spawnSync } from "node:child_process";\nexport function openPane() { spawnSync("tmux"); }\n`,
    };
    assert.equal(findRunReason("open();", `import { open } from "./b.ts";`, otherFiles), BlockReason.Blocked);
});

test("test_git_can_start_in_a_test", () => {
    assertRunReason(`const result = spawnSync("git", ["status"]);\nresult.stdout.toString().split("\\n");`, getChildImportLine(), undefined);
});

test("test_a_program_parameter_that_is_git_can_start_in_a_test", () => {
    assertRunReason(`start("git");`, `${getChildImportLine()}function start(program: string) { execFileSync(program); }`, undefined);
});

test("test_built_in_calls_can_start_in_a_test", () => {
    assertRunReason(`const items: string[] = [];\nitems.push(join("a", "b"), readFileSync("x", "utf8"));\nnew Date().toISOString();\nconsole.log(JSON.stringify(items));`, `import { readFileSync } from "node:fs";\nimport { join } from "node:path";`, undefined);
});

test("test_a_callback_parameter_can_start_in_a_test", () => {
    assertRunReason("apply(() => 1);", "function apply(step: () => void) { step(); }", undefined);
});

test("test_a_function_that_nothing_calls_can_start_in_a_test", () => {
    assertRunReason("return 1;", `function unused() { fetch("x"); }`, undefined);
});

test("test_an_own_program_parameter_gets_its_own_reason", () => {
    assertRunReason(`spawnSync(process.argv[2]);`, getChildImportLine(), BlockReason.UnnamedProgram);
});

test("test_a_shell_program_gets_its_own_reason", () => {
    assertRunReason(`spawnSync("sh", ["-c", "x"]);`, getChildImportLine(), BlockReason.UnnamedProgram);
});

test("test_a_Bun_shell_that_starts_with_a_value_gets_its_own_reason", () => {
    assertRunReason("const name = process.argv[2];\nBun.$`${name} ls`;", "", BlockReason.UnnamedProgram);
});

test("test_an_import_of_a_variable_gets_its_own_reason", () => {
    assertRunReason(`const name = process.argv[2];\nimport(name);`, "", BlockReason.Untraced);
});

test("test_a_call_through_an_interface_gets_its_own_reason", () => {
    assertRunReason("door.open();", "interface Door { open(): void }\ndeclare const door: Door;", BlockReason.Untraced);
});

test("test_a_map_of_functions_gets_its_own_reason", () => {
    assertRunReason(`table["x"]();`, "declare const table: Record<string, () => void>;", BlockReason.Untraced);
});

test("test_an_any_value_gets_its_own_reason", () => {
    assertRunReason(`const thing = JSON.parse("1");\nthing.open();`, "", BlockReason.Untraced);
});

test("test_reading_file_descriptor_0_gets_its_own_reason", () => {
    assertRunReason(`readFileSync(0, "utf8");`, `import { readFileSync } from "node:fs";`, BlockReason.Stdin);
});

test("test_process_stdin_gets_its_own_reason", () => {
    assertRunReason(`process.stdin.on("data", () => 1);`, "", BlockReason.Stdin);
});

test("test_Bun_stdin_gets_its_own_reason", () => {
    assertRunReason(`return Bun.stdin.text();`, "", BlockReason.Stdin);
});
