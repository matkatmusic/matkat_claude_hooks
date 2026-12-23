import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { executeCommandLine } from "./executeCommandLine.ts";
import { buildAgentDiagramText, buildPromptNote, createWalkFolder } from "./walkDiagramTestHelpers.ts";

test("test_command_line_gives_each_output_line_and_runs_in_the_given_folder", () => {
    const { folder } = createWalkFolder(buildAgentDiagramText(buildPromptNote("x")));
    const lines = executeCommandLine("bun lines.ts one two", {}, folder, 5);
    assert.deepEqual(lines, ["one", "two"]);
});

test("test_command_line_gives_no_line_for_a_command_that_prints_nothing", () => {
    const { folder } = createWalkFolder(buildAgentDiagramText(buildPromptNote("x")));
    assert.deepEqual(executeCommandLine("bun lines.ts", {}, folder, 5), []);
});

test("test_command_line_fills_a_saved_value_with_a_space_as_one_argument", () => {
    const { folder } = createWalkFolder(buildAgentDiagramText(buildPromptNote("x")));
    const spacedFolder = join(folder, "a b");
    mkdirSync(spacedFolder);
    const lines = executeCommandLine("bun lines.ts {repoFolder}", { repoFolder: [spacedFolder] }, folder, 5);
    assert.deepEqual(lines, [spacedFolder]);
});

test("test_command_line_throws_with_the_output_for_an_exit_code_that_is_not_0", () => {
    const { folder } = createWalkFolder(buildAgentDiagramText(buildPromptNote("x")));
    function executeFailingCommand(): void {
        executeCommandLine("bun fails.ts", {}, folder, 5);
    }
    assert.throws(executeFailingCommand, /exit code 3[\s\S]*out text[\s\S]*error text/);
});

test("test_command_line_throws_for_a_saved_value_that_has_no_value", () => {
    const { folder } = createWalkFolder(buildAgentDiagramText(buildPromptNote("x")));
    function executeMissingValueCommand(): void {
        executeCommandLine("bun lines.ts {missing}", {}, folder, 5);
    }
    assert.throws(executeMissingValueCommand, /no saved value named missing/);
});

test("test_command_line_throws_for_a_command_that_runs_past_its_limit", { timeout: 60000 }, () => {
    const { folder } = createWalkFolder(buildAgentDiagramText(buildPromptNote("x")));
    function executeSlowCommand(): void {
        executeCommandLine("bun sleeps.ts", {}, folder, 1);
    }
    assert.throws(executeSlowCommand, /passed its limit of 1 seconds: bun sleeps.ts/);
});
