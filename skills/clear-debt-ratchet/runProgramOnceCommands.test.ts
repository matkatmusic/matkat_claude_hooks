// The calls of one command line that holds more than one program.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync } from "node:fs";
import { createFakeRepo, executeOnce, executeWithThen } from "./runProgramOnceTestHelpers.ts";

test("test_then_runs_the_second_program_when_no_agent_is_needed", () => {
    assert.equal(existsSync(executeWithThen(false)), true);
});

test("test_then_skips_the_second_program_when_an_agent_is_needed", () => {
    assert.equal(existsSync(executeWithThen(true)), false);
});

test("test_a_failed_program_output_names_the_program_file", () => {
    // a program that fails
    const repo = createFakeRepo("process.exit(3);");
    const run = executeOnce(repo);
    // the output holds its file name, so a joined command names the program
    assert.ok(run.stdout.includes("fake.ts failed:"), run.stdout);
});
