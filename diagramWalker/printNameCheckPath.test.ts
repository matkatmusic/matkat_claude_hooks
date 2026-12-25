import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync } from "node:fs";
import { executeDebtCommand } from "./debtCommandsTestHelpers.ts";

test("test_printNameCheckPath_prints_the_path_of_an_existing_name_check_program", () => {
    // Run the program with no argument.
    const run = executeDebtCommand("printNameCheckPath.ts", []);
    assert.equal(run.status, 0, run.stderr);
    // It prints the full path of the program that checks one new name.
    assert.match(run.stdout.trim(), /^\/.*\/validateProposedName\.ts$/);
    assert.equal(existsSync(run.stdout.trim()), true);
});
