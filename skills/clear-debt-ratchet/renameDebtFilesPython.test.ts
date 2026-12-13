// A file name rename follows the imports and written paths of Python files.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createRepo, readRepoFile } from "./renameDebtTestHelper.ts";
import { executeRenameOfLog } from "./renameDebtFilesPythonTestHelpers.ts";

test("test_a_python_importer_follows_a_renamed_python_file", () => {
    // repo with foo_bar.py and mainUse.py 'from foo_bar import run'
    const repo = createRepo({ "foo_bar.py": "def run():\n    pass\n", "mainUse.py": "from foo_bar import run\n" });
    // write a file name log, run renameDebtFiles.ts
    const run = executeRenameOfLog(repo, ["foo_bar.py"]);
    assert.equal(run.status, 0, run.stderr);
    // the importer says 'from fooBar import run'
    assert.equal(readRepoFile(repo, "mainUse.py"), "from fooBar import run\n");
});

test("test_a_python_rename_reports_what_it_cannot_follow", () => {
    // rename one .py file
    const repo = createRepo({ "foo_bar.py": "" });
    const run = executeRenameOfLog(repo, ["foo_bar.py"]);
    assert.equal(run.status, 0, run.stderr);
    // stdout holds the 'left for you: Python file renames' line
    assert.ok(run.stdout.includes("left for you: Python file renames"));
});

test("test_a_typescript_rename_leaves_python_files_unchanged", () => {
    // a .py file holds the string 'bad_name.ts'; rename bad_name.ts
    const repo = createRepo({ "bad_name.ts": "", "a.py": `NAME = "bad_name.ts"\n` });
    const run = executeRenameOfLog(repo, ["bad_name.ts"]);
    assert.equal(run.status, 0, run.stderr);
    // the .py text is unchanged
    assert.equal(readRepoFile(repo, "a.py"), `NAME = "bad_name.ts"\n`);
});
