import { test } from "node:test";
import { strict as assert } from "node:assert";
import { realpathSync, rmSync, writeFileSync } from "node:fs";
import { addSameNameDebts } from "./debtRatchetSameName.ts";
import { createFileDebt, executeReadOnlyReport } from "./debtRatchetSameNameTestHelpers.ts";
import { setUpRepo } from "./debtRatchetTestHelpers.ts";
import { readDebtLog } from "./debtRatchetTestHelpersPart2.ts";
import { createRepo } from "../skills/prune-tests/tempRepoTestHelpers.ts";
import { createOneTestFileText } from "../skills/prune-tests/sameNameTestHelpers.ts";

test("test_addSameNameDebts_flags_the_second_file_and_names_the_first_file", () => {
    const repoRoot = createRepo({ "a.test.ts": createOneTestFileText("1"), "b.test.ts": createOneTestFileText("2") });
    // Step: the files come in reverse path order, so the sort picks the first file.
    const files = [`${repoRoot}/b.test.ts`, `${repoRoot}/a.test.ts`];
    const debts = [createFileDebt(files[0]), createFileDebt(files[1])];
    addSameNameDebts(repoRoot, files, debts);
    // Step: the second file gets one entry on the line of its test() call.
    assert.deepEqual(debts[0].eslintMessages, [{ line: 4, column: 1, message: "test name \"test_a\" is also in a.test.ts: give this test a new name" }]);
    assert.deepEqual(debts[0].lines, [4]);
    assert.equal(debts[0].current, 1);
    // Step: the first file gets none.
    assert.deepEqual(debts[1], createFileDebt(files[1]));
});

test("test_addSameNameDebts_flags_both_calls_of_a_title_two_times_in_one_file", () => {
    const repoRoot = createRepo({ "a.test.ts": `${createOneTestFileText("1")}test("test_a", assertA);\n` });
    const files = [`${repoRoot}/a.test.ts`];
    const debts = [createFileDebt(files[0])];
    addSameNameDebts(repoRoot, files, debts);
    const message = "a test name is two times in this file: give this test a new name";
    assert.deepEqual(debts[0].eslintMessages, [{ line: 4, column: 1, message }, { line: 5, column: 1, message }]);
    assert.equal(debts[0].current, 2);
});

test("test_addSameNameDebts_changes_nothing_when_the_titles_differ", () => {
    const repoRoot = createRepo({ "a.test.ts": createOneTestFileText("1"), "b.test.ts": createOneTestFileText("2").replace("test_a", "test_b") });
    const files = [`${repoRoot}/a.test.ts`, `${repoRoot}/b.test.ts`];
    const debts = [createFileDebt(files[0]), createFileDebt(files[1])];
    addSameNameDebts(repoRoot, files, debts);
    assert.deepEqual(debts, [createFileDebt(files[0]), createFileDebt(files[1])]);
});

test("test_debtRatchetReport_writes_the_same_name_entry_to_the_debt_log", () => {
    // Step: setUpRepo has subject.test.ts with the title "a". other.test.ts comes first by path.
    const repo = setUpRepo("export function getValue(): number {\n    return 1;\n}\n");
    writeFileSync(`${repo}/other.test.ts`, "import { test } from \"node:test\";\n\ntest(\"a\", () => {});\n");
    const { logPath, log } = readDebtLog(executeReadOnlyReport(repo));
    const flagged = log.details[realpathSync(`${repo}/subject.test.ts`)];
    assert.deepEqual(flagged.eslintMessages, [{ line: 3, column: 1, message: "test name \"a\" is also in other.test.ts: give this test a new name" }]);
    rmSync(logPath);
});
