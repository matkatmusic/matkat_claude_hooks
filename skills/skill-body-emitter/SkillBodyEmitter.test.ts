import { test } from "node:test";
import { strict as assert } from "node:assert";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

test("test_printed_skill_body_is_an_exact_copy_of_conversion_steps", { timeout: 30000 }, () => {
    // run the script as a program, with no typed text
    const printedText = execFileSync("bun", [join(import.meta.dirname, "SkillBodyEmitter.ts")], { encoding: "utf8", input: "" });
    // read the steps file from disk
    const stepsText = readFileSync(join(import.meta.dirname, "conversion-steps.md"), "utf8");
    // every character is the same, the last line break included
    assert.equal(printedText, stepsText);
});
