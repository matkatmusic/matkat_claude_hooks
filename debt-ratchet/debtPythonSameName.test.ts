import { test } from "node:test";
import { strict as assert } from "node:assert";
import { addSameNameDebts } from "./debtRatchetSameName.ts";
import { createFileDebt } from "./debtRatchetSameNameTestHelpers.ts";
import { createRepo } from "../skills/prune-tests/tempRepoTestHelpers.ts";

test("test_two_python_test_files_with_one_test_name_give_one_debt", () => {
    const repoRoot = createRepo({ "test_a.py": "def test_a():\n    pass\n", "test_b.py": "def test_a():\n    pass\n" });
    const files = [`${repoRoot}/test_b.py`, `${repoRoot}/test_a.py`];
    const debts = [createFileDebt(files[0]), createFileDebt(files[1])];
    addSameNameDebts(repoRoot, files, debts);
    const message = "test name \"test_a\" is also in test_a.py: give this test a new name";
    assert.deepEqual(debts[0].eslintMessages, [{ line: 1, column: 1, message }]);
    assert.deepEqual(debts[1], createFileDebt(files[1]));
});

test("test_a_repeat_inside_one_python_test_file_is_counted_one_time", () => {
    const repoRoot = createRepo({ "test_a.py": "def test_a():\n    pass\n", "test_b.py": "def test_a():\n    pass\ndef test_a():\n    pass\n" });
    const files = [`${repoRoot}/test_a.py`, `${repoRoot}/test_b.py`];
    const debts = [createFileDebt(files[0]), createFileDebt(files[1])];
    addSameNameDebts(repoRoot, files, debts);
    assert.equal(debts[0].current, 0);
    assert.equal(debts[1].current, 1);
});

test("test_a_python_test_file_that_does_not_parse_is_skipped", () => {
    const repoRoot = createRepo({ "test_a.py": "def test_a():\n    pass\ndef broken(:\n", "test_b.py": "def test_a():\n    pass\n" });
    const files = [`${repoRoot}/test_a.py`, `${repoRoot}/test_b.py`];
    const debts = [createFileDebt(files[0]), createFileDebt(files[1])];
    addSameNameDebts(repoRoot, files, debts);
    assert.deepEqual(debts, [createFileDebt(files[0]), createFileDebt(files[1])]);
});

test("test_a_python_file_without_the_test_prefix_holds_no_test_name", () => {
    const repoRoot = createRepo({ "a.py": "def test_a():\n    pass\n", "test_b.py": "def test_a():\n    pass\n" });
    const files = [`${repoRoot}/a.py`, `${repoRoot}/test_b.py`];
    const debts = [createFileDebt(files[0]), createFileDebt(files[1])];
    addSameNameDebts(repoRoot, files, debts);
    assert.deepEqual(debts, [createFileDebt(files[0]), createFileDebt(files[1])]);
});

test("test_a_python_class_method_debt_is_on_the_line_of_that_method", () => {
    const methodText = "    def test_a(self):\n        pass\n";
    const repoRoot = createRepo({ "test_a.py": `class TestB:\n${methodText}`, "test_b.py": `class TestA:\n${methodText}class TestB:\n${methodText}` });
    const files = [`${repoRoot}/test_a.py`, `${repoRoot}/test_b.py`];
    const debts = [createFileDebt(files[0]), createFileDebt(files[1])];
    addSameNameDebts(repoRoot, files, debts);
    assert.deepEqual(debts[1].lines, [5]);
});

test("test_a_python_file_with_a_byte_order_mark_gets_its_same_name_debt", () => {
    const repoRoot = createRepo({ "test_a.py": "def test_a():\n    pass\n", "test_b.py": `${String.fromCharCode(0xfeff)}def test_a():\n    pass\n` });
    const files = [`${repoRoot}/test_a.py`, `${repoRoot}/test_b.py`];
    const debts = [createFileDebt(files[0]), createFileDebt(files[1])];
    addSameNameDebts(repoRoot, files, debts);
    assert.deepEqual(debts[1].lines, [1]);
});

test("test_a_python_test_with_its_def_split_over_two_lines_gets_its_debt", () => {
    const repoRoot = createRepo({ "test_a.py": "def test_a():\n    pass\n", "test_b.py": "def \\\n    test_a():\n    pass\n" });
    const files = [`${repoRoot}/test_a.py`, `${repoRoot}/test_b.py`];
    const debts = [createFileDebt(files[0]), createFileDebt(files[1])];
    addSameNameDebts(repoRoot, files, debts);
    assert.deepEqual(debts[1].lines, [1]);
});

test("test_a_python_function_debt_is_not_on_the_line_of_a_method_with_its_name", () => {
    const repoRoot = createRepo({ "test_a.py": "def test_a():\n    pass\n", "test_b.py": "class TestX:\n    def test_a(self):\n        pass\n\ndef test_a():\n    pass\n" });
    const files = [`${repoRoot}/test_a.py`, `${repoRoot}/test_b.py`];
    const debts = [createFileDebt(files[0]), createFileDebt(files[1])];
    addSameNameDebts(repoRoot, files, debts);
    assert.deepEqual(debts[1].lines, [5]);
});
