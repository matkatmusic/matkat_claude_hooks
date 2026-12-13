// A Python file and its test files are renamed as one unit.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createRepo } from "./renameDebtTestHelper.ts";
import { listRenames } from "./renameList.ts";

test("test_a_python_unit_holds_the_source_and_its_test_file", () => {
    // repo with foo_bar.py and test_foo_bar.py
    const repo = createRepo({ "foo_bar.py": "", "test_foo_bar.py": "" });
    // listRenames of foo_bar.py holds fooBar.py and test_fooBar.py
    const renames = listRenames([`${repo}/foo_bar.py`]);
    assert.deepEqual([...renames.values()].sort(), [`${repo}/fooBar.py`, `${repo}/test_fooBar.py`]);
});

test("test_a_python_test_file_in_the_tests_folder_follows_its_source", () => {
    // repo with src/foo_bar.py and tests/test_foo_bar.py
    const repo = createRepo({ "src/foo_bar.py": "", "tests/test_foo_bar.py": "" });
    // listRenames holds tests/test_fooBar.py
    const renames = listRenames([`${repo}/src/foo_bar.py`]);
    assert.equal(renames.get(`${repo}/tests/test_foo_bar.py`), `${repo}/tests/test_fooBar.py`);
});
