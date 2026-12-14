// The check command of one fix box shows only its kind of debt, and each lost test.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { writeFileSync } from "node:fs";
import { executeDebtCheck } from "./checkDebtTestHelpers.ts";
import { createFolder } from "./formatDebtCheckTestHelpers.ts";
import { createSplitRepo } from "./splitTestHelper.ts";
import { writeTestSnapshot } from "./testGuardPart4.ts";

test("test_kind_filter_prints_only_messages_of_that_kind", { timeout: 60000 }, () => {
    // a long function and a global variable in one file
    const source = `let total = 0;\n\nexport function getTotal(): number {\n${"    total += 1;\n".repeat(20)}    return total;\n}\n`;
    const folder = createFolder({ "sample.ts": source });
    const result = executeDebtCheck("--kind", "longFunction", `${folder}/sample.ts`);
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.equal(result.stdout.split("    line ").length - 1, 1, result.stdout);
});

test("test_kind_filter_still_prints_a_lost_test", { timeout: 60000 }, () => {
    const folder = createFolder({ "sample.test.ts": "test(\"keepsAlphaValue\", run);\n" });
    writeTestSnapshot(folder);
    writeFileSync(`${folder}/sample.test.ts`, "test.skip(\"keepsAlphaValue\", run);\n");
    const result = executeDebtCheck("--kind", "longFunction", `${folder}/sample.test.ts`);
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.ok(result.stdout.includes("keepsAlphaValue"), result.stdout);
});

test("test_type_error_kind_prints_the_error_of_the_path_only", { timeout: 120000 }, () => {
    const wrong = "export const WRONG: number = \"text\";\n";
    const folder = createSplitRepo({ "a.ts": wrong, "b.ts": wrong });
    const result = executeDebtCheck("--kind", "typeError", `${folder}/a.ts`);
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.ok(result.stdout.includes("TS2322"), result.stdout);
    assert.equal(result.stdout.includes("b.ts"), false, result.stdout);
});

test("test_an_unknown_kind_word_is_a_crash", { timeout: 60000 }, () => {
    const folder = createFolder({ "sample.ts": "export {};\n" });
    const result = executeDebtCheck("--kind", "banana", `${folder}/sample.ts`);
    assert.equal(result.status, 3, result.stdout + result.stderr);
});
