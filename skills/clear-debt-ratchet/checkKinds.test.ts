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

test("test_another_kind_word_shows_the_type_errors_of_the_path", { timeout: 120000 }, () => {
    const wrong = "export const WRONG: number = \"text\";\n";
    const folder = createSplitRepo({ "a.ts": wrong, "b.ts": wrong });
    const result = executeDebtCheck("--kind", "other", `${folder}/a.ts`);
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.ok(result.stdout.includes("TS2322"), result.stdout);
    assert.equal(result.stdout.includes("b.ts"), false, result.stdout);
});

test("test_no_kind_word_shows_the_type_errors_of_each_path", { timeout: 120000 }, () => {
    const wrong = "export const WRONG: number = \"text\";\n";
    const folder = createSplitRepo({ "a.test.ts": wrong, "aTestHelpers.ts": wrong });
    const result = executeDebtCheck(`${folder}/a.test.ts`, `${folder}/aTestHelpers.ts`);
    assert.equal(result.stdout.split("TS2322").length - 1, 2, result.stdout + result.stderr);
});

test("test_type_errors_count_toward_the_limit_of_one_batch", { timeout: 120000 }, () => {
    const lines: string[] = [];
    for (let index = 1; index <= 30; index++)
        lines.push(`export const WRONG_${index}: number = "text";`);
    const folder = createSplitRepo({ "a.ts": `${lines.join("\n")}\n` });
    const batch = executeDebtCheck("--kind", "other", `${folder}/a.ts`);
    const all = executeDebtCheck("--kind", "other", "--all", `${folder}/a.ts`);
    assert.equal(batch.stdout.includes("line 30"), false, batch.stdout);
    assert.ok(all.stdout.includes("line 30"), all.stdout + all.stderr);
});

test("test_a_type_script_file_that_does_not_parse_keeps_its_message", { timeout: 120000 }, () => {
    const folder = createSplitRepo({ "a.ts": "export function f( {\n" });
    const result = executeDebtCheck("--kind", "other", "--all", `${folder}/a.ts`);
    assert.ok(result.stdout.includes("This file does not parse"), result.stdout + result.stderr);
});

test("test_a_python_file_that_does_not_parse_keeps_its_message", { timeout: 120000 }, () => {
    const folder = createSplitRepo({ "a.py": "def get_x(:\n    pass\n" });
    const result = executeDebtCheck("--kind", "other", "--all", `${folder}/a.py`);
    assert.ok(result.stdout.includes("This file does not parse"), result.stdout + result.stderr);
});

// Needs pyright on the machine.
test("test_the_check_shows_a_python_type_error", { timeout: 120000 }, () => {
    const folder = createSplitRepo({ "a.py": "def get_value() -> int:\n    return \"1\"\n" });
    const result = executeDebtCheck("--kind", "other", `${folder}/a.py`);
    assert.ok(result.stdout.includes("reportReturnType"), result.stdout + result.stderr);
});

test("test_an_unknown_kind_word_is_a_crash", { timeout: 60000 }, () => {
    const folder = createFolder({ "sample.ts": "export {};\n" });
    const result = executeDebtCheck("--kind", "banana", `${folder}/sample.ts`);
    assert.equal(result.status, 3, result.stdout + result.stderr);
});
