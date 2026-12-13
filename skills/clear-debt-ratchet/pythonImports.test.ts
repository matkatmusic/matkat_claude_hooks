// The call of pythonImports.py.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createRepo } from "./renameDebtTestHelper.ts";
import { formatPythonImports } from "./pythonImports.ts";

test("test_a_python_file_that_does_not_parse_is_left_for_you_in_a_rename", () => {
    // one file with def getBroken( in the list
    const repo = createRepo({ "broken.py": "def getBroken(\n" });
    const files = [{ path: `${repo}/broken.py`, source: "def getBroken(\n" }];
    const answer = formatPythonImports(files, repo, new Map([[`${repo}/foo_bar.py`, `${repo}/fooBar.py`]]));
    // it is not in files and one unresolved line names it
    assert.deepEqual(answer.files, []);
    assert.deepEqual(answer.unresolvedLines, [`left for you: ${repo}/broken.py does not parse. Its imports were not changed.`]);
});

test("test_an_empty_file_list_gives_no_python_run", () => {
    // formatPythonImports([]) gives two empty lists for a repoRoot that does not exist
    assert.deepEqual(formatPythonImports([], "/no/such/folder", new Map()), { files: [], unresolvedLines: [] });
});
