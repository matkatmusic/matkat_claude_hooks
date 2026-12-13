// A new Python module name must not be the name of a package beside it.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync } from "node:fs";
import { createRepo } from "./renameDebtTestHelper.ts";
import { listRenames, validateNewNames } from "./renameList.ts";

test("test_a_python_name_that_a_package_holds_is_refused", () => {
    // foo_bar.py beside fooBar/__init__.py throws and nothing changes
    const repo = createRepo({ "foo_bar.py": "", "FooBar/__init__.py": "" });
    const renames = listRenames([`${repo}/foo_bar.py`]);
    assert.throws(validateNewNames.bind(null, renames), /package/);
    assert.equal(existsSync(`${repo}/foo_bar.py`), true);
});

test("test_a_folder_without_an_init_file_does_not_block_a_python_name", () => {
    const repo = createRepo({ "foo_bar.py": "", "fooBar/data.txt": "" });
    const renames = listRenames([`${repo}/foo_bar.py`]);
    // A throw here fails the test.
    validateNewNames(renames);
});
