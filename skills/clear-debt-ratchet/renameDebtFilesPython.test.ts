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

// The warning is not a place: the repair agent gets it as an instruction.
// test("test_a_python_rename_reports_what_it_cannot_follow", () => {
//     // rename one .py file
//     const repo = createRepo({ "foo_bar.py": "" });
//     const run = executeRenameOfLog(repo, ["foo_bar.py"]);
//     assert.equal(run.status, 0, run.stderr);
//     // stdout holds the 'left for you: Python file renames' line
//     assert.ok(run.stdout.includes("left for you: Python file renames"));
// });
test("test_a_clean_python_file_rename_gives_no_leftover_line", () => {
    // a repo with one Python file with a bad name and no user of it
    const repo = createRepo({ "foo_bar.py": "" });
    // run the file rename
    const run = executeRenameOfLog(repo, ["foo_bar.py"]);
    assert.equal(run.status, 0, run.stderr);
    // no leftover line, and the answer names the old Python module
    const answer = JSON.parse(run.stdout);
    assert.deepEqual([answer.leftoverLines, answer.oldPythonStems], [[], ["foo_bar"]]);
});

// test("test_a_typescript_rename_leaves_python_files_unchanged", () => {
//     // a .py file holds the string 'bad_name.ts'; rename bad_name.ts
//     const repo = createRepo({ "bad_name.ts": "", "a.py": `NAME = "bad_name.ts"\n` });
//     const run = executeRenameOfLog(repo, ["bad_name.ts"]);
//     assert.equal(run.status, 0, run.stderr);
//     // the .py text is unchanged
//     assert.equal(readRepoFile(repo, "a.py"), `NAME = "bad_name.ts"\n`);
// });
test("test_a_typescript_rename_changes_the_name_in_python_files", () => {
    // a .py file holds the string 'bad_name.ts'; rename bad_name.ts
    const repo = createRepo({ "bad_name.ts": "", "a.py": `NAME = "bad_name.ts"\n` });
    const run = executeRenameOfLog(repo, ["bad_name.ts"]);
    assert.equal(run.status, 0, run.stderr);
    // the .py text holds the new name
    assert.equal(readRepoFile(repo, "a.py"), `NAME = "badName.ts"\n`);
});

// Off: a code file now gets one whole word replace, so strings and unparsed files change too (user ruling).
// test("test_a_rewritten_patch_target_gives_no_left_for_you_line", () => {
//     // a test file patches foo_bar and also holds the name in an f-string, a joined string, a variable and a log text
//     const kept = `patch(f"foo_bar.{name}")\npatch("foo_bar." + name)\nNAME = "foo_bar.x"\nprint("foo_bar.x")\n`;
//     const repo = createRepo({ "foo_bar.py": "", "use.py": `monkeypatch.setattr("foo_bar.run", 1)\n${kept}` });
//     const run = executeRenameOfLog(repo, ["foo_bar.py"]);
//     assert.equal(run.status, 0, run.stderr);
//     assert.equal(readRepoFile(repo, "use.py"), `monkeypatch.setattr("fooBar.run", 1)\n${kept}`);
//     assert.ok(!run.stdout.includes("use.py:1:"), run.stdout);
//     for (const lineNumber of [2, 3, 4, 5])
//         assert.ok(run.stdout.includes(`leftover: use.py:${lineNumber}:`), run.stdout);
// });
//
// test("test_a_python_file_that_does_not_parse_keeps_its_patch_target", () => {
//     const text = `patch("foo_bar.x")\ndef (:\n`;
//     const repo = createRepo({ "foo_bar.py": "", "broken.py": text });
//     const run = executeRenameOfLog(repo, ["foo_bar.py"]);
//     assert.equal(run.status, 0, run.stderr);
//     assert.equal(readRepoFile(repo, "broken.py"), text);
//     assert.ok(run.stdout.includes("leftover: broken.py:1:"), run.stdout);
// });
//
// test("test_a_typescript_rename_keeps_a_python_patch_target", () => {
//     const text = `patch("bad_name.x")\n`;
//     const repo = createRepo({ "bad_name.ts": "", "bad_name.py": "", "a.py": text });
//     const run = executeRenameOfLog(repo, ["bad_name.ts"]);
//     assert.equal(run.status, 0, run.stderr);
//     assert.equal(readRepoFile(repo, "a.py"), text);
// });

// test("test_a_python_rename_treats_text_files_as_a_typescript_rename_does", () => {
//     const markdown = "Run `foo_bar.py` and `bad_name.ts`.\n";
//     const repo = createRepo({ "foo_bar.py": "", "bad_name.ts": "", "README.md": markdown, "notes.txt": "python foo_bar.py\nnode bad_name.ts\n" });
//     const run = executeRenameOfLog(repo, ["foo_bar.py", "bad_name.ts"]);
//     assert.equal(run.status, 0, run.stderr);
//     // a .md line is counted and listed, for the two languages
//     assert.equal(readRepoFile(repo, "README.md"), markdown);
//     // assert.ok(run.stdout.includes("comment lines with an old name: 1"), run.stdout);
//     assert.equal(JSON.parse(run.stdout).commentLineCount, 1);
//     // assert.ok(!run.stdout.includes("leftover: README.md"), run.stdout);
//     assert.ok(run.stdout.includes("leftover: README.md:1:"), run.stdout);
//     // another text file gives a line, for the two languages
//     assert.ok(run.stdout.includes("leftover: notes.txt:1:"), run.stdout);
//     assert.ok(run.stdout.includes("leftover: notes.txt:2:"), run.stdout);
// });
test("test_a_python_rename_and_a_typescript_rename_both_change_text_files", () => {
    const repo = createRepo({ "foo_bar.py": "", "bad_name.ts": "", "README.md": "Run `foo_bar.py` and `bad_name.ts`.\n", "notes.txt": "python foo_bar.py\nnode bad_name.ts\n" });
    const run = executeRenameOfLog(repo, ["foo_bar.py", "bad_name.ts"]);
    assert.equal(run.status, 0, run.stderr);
    // the .md line and the .txt lines hold the new names, for the two languages
    assert.equal(readRepoFile(repo, "README.md"), "Run `fooBar.py` and `badName.ts`.\n");
    assert.equal(readRepoFile(repo, "notes.txt"), "python fooBar.py\nnode badName.ts\n");
    // no line is counted and no line is listed
    assert.equal(JSON.parse(run.stdout).commentLineCount, 0);
    assert.deepEqual(JSON.parse(run.stdout).leftoverLines, []);
});
