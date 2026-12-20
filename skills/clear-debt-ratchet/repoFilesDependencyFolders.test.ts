// The rename and split tools read and write only repo files: git lists them, and dependency folders are skipped.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { symlinkSync } from "node:fs";
import { relative } from "node:path";
import { createRepo, getSourceText, readRepoFile } from "./renameDebtTestHelper.ts";
import { executeRenameOfLog } from "./renameDebtFilesPythonTestHelpers.ts";
import { renameExportedFunction } from "./renameExportedFunction.ts";
import { createSplitRepo } from "./splitTestHelper.ts";
import { addPythonSplits } from "./splitPythonFile.ts";
import { listRepoFiles } from "./repoFiles.ts";

const oldImportText = "from foo_bar import run\n";

test("test_listing_repo_files_skips_dot_venv_and_node_modules", () => {
    // a repo where git does not ignore a .venv folder and a node_modules folder
    const repo = createRepo({ "a.py": "", ".venv/lib/pkg.py": "", "node_modules/pkg/user.ts": "", "sub/.venv/x.py": "" });
    // list the repo files
    const paths: string[] = [];
    for (const filePath of listRepoFiles(repo))
        paths.push(relative(repo, filePath));
    // only the repo file is listed
    assert.deepEqual(paths, ["a.py"]);
});

test("test_python_file_rename_leaves_a_package_file_under_dot_venv_unchanged", () => {
    // foo_bar.py is renamed, and a file under .venv imports it
    const repo = createRepo({ "foo_bar.py": "def run():\n    pass\n", ".venv/lib/pkg.py": oldImportText });
    const run = executeRenameOfLog(repo, ["foo_bar.py"]);
    assert.equal(run.status, 0, run.stderr);
    // the file under .venv is unchanged
    assert.equal(readRepoFile(repo, ".venv/lib/pkg.py"), oldImportText);
});

test("test_python_file_rename_leaves_a_package_file_under_node_modules_unchanged", () => {
    // foo_bar.py is renamed, and a file under node_modules imports it
    const repo = createRepo({ "foo_bar.py": "def run():\n    pass\n", "node_modules/pkg/use.py": oldImportText });
    const run = executeRenameOfLog(repo, ["foo_bar.py"]);
    assert.equal(run.status, 0, run.stderr);
    // the file under node_modules is unchanged
    assert.equal(readRepoFile(repo, "node_modules/pkg/use.py"), oldImportText);
});

test("test_python_file_rename_follows_an_untracked_file_that_git_does_not_ignore", () => {
    // foo_bar.py is renamed, and a new file that is not in a commit imports it
    const repo = createRepo({ "foo_bar.py": "def run():\n    pass\n", "newUse.py": oldImportText });
    const run = executeRenameOfLog(repo, ["foo_bar.py"]);
    assert.equal(run.status, 0, run.stderr);
    // the new file has the new import
    assert.equal(readRepoFile(repo, "newUse.py"), "from fooBar import run\n");
});

test("test_python_file_rename_does_not_touch_a_dot_venv_link_to_a_folder_outside_the_repo", () => {
    // .venv is a link to a folder outside the repo, and that folder holds a file that imports foo_bar
    const outsideFolder = createRepo({ "pkg.py": oldImportText });
    const repo = createRepo({ "foo_bar.py": "def run():\n    pass\n" });
    symlinkSync(outsideFolder, `${repo}/.venv`);
    const run = executeRenameOfLog(repo, ["foo_bar.py"]);
    assert.equal(run.status, 0, run.stderr);
    // the file outside the repo is unchanged
    assert.equal(readRepoFile(outsideFolder, "pkg.py"), oldImportText);
});

test("test_python_function_rename_leaves_a_file_under_dot_venv_unchanged", () => {
    // mod.py defines userCheck, and a file under .venv calls it
    const useText = "from mod import userCheck\nuserCheck()\n";
    const repo = createSplitRepo({ "mod.py": "def userCheck():\n    return 1\n", "use.py": useText, ".venv/lib/pkg.py": useText });
    // rename the function
    renameExportedFunction(repo, `${repo}/mod.py`, "userCheck", "validateUser");
    // the repo file follows, and the file under .venv is unchanged
    assert.equal(readRepoFile(repo, "use.py"), "from mod import validateUser\nvalidateUser()\n");
    assert.equal(readRepoFile(repo, ".venv/lib/pkg.py"), useText);
});

test("test_python_split_leaves_a_file_under_dot_venv_unchanged", () => {
    // mod.py is too long, and a file under .venv imports from it
    const modText = "def first():\n    return 1\n\n\ndef last():\n    return 2\n";
    const repo = createSplitRepo({ "mod.py": modText, "use.py": "from mod import last\n", ".venv/lib/pkg.py": "from mod import last\n" });
    // split mod.py
    const report = addPythonSplits(repo, { newFiles: [], leftFiles: [`${repo}/mod.py`] }, 5);
    // the split happened, and the file under .venv is unchanged
    assert.deepEqual(report, { newFiles: [`${repo}/modPart2.py`], leftFiles: [] });
    assert.equal(readRepoFile(repo, ".venv/lib/pkg.py"), "from mod import last\n");
});

test("test_typescript_function_rename_leaves_a_file_under_node_modules_unchanged", () => {
    // a.ts exports getValue, and a file under node_modules imports it
    const useText = `import { getValue } from "../../a.ts";\nexport const total = getValue();\n`;
    const repo = createRepo({ "a.ts": getSourceText(), "node_modules/pkg/user.ts": useText });
    // rename the function
    renameExportedFunction(repo, `${repo}/a.ts`, "getValue", "readValue");
    // the file under node_modules is unchanged
    assert.equal(readRepoFile(repo, "node_modules/pkg/user.ts"), useText);
});

test("test_typescript_function_rename_follows_an_untracked_file_that_git_does_not_ignore", () => {
    // a.ts exports getValue, and a new file that is not in a commit imports it
    const repo = createRepo({ "a.ts": getSourceText(), "newUse.ts": `import { getValue } from "./a.ts";\nexport const total = getValue();\n` });
    // rename the function
    renameExportedFunction(repo, `${repo}/a.ts`, "getValue", "readValue");
    // the new file has the new name
    assert.equal(readRepoFile(repo, "newUse.ts"), `import { readValue } from "./a.ts";\nexport const total = readValue();\n`);
});
