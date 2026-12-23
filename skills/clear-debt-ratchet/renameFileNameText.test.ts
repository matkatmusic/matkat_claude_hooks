// A file rename changes the old file name, with its ending, in every text file of the repo.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRepo, readCommentLineCount, readRepoFile } from "./renameDebtTestHelper.ts";
import { executeRenameOfLog } from "./renameDebtFilesPythonTestHelpers.ts";
import { applyRenames } from "./renameDebtFiles.ts";

test("test_a_readme_line_with_the_old_python_file_name_gets_the_new_name", () => {
    // a repo with dropbox_sync.py and a README.md line that runs dropbox_sync.py
    const repo = createRepo({ "dropbox_sync.py": "", "README.md": "Run dropbox_sync.py now.\n" });
    // rename dropbox_sync.py
    const run = executeRenameOfLog(repo, ["dropbox_sync.py"]);
    assert.equal(run.status, 0, run.stderr);
    // the README.md line holds the new file name
    assert.equal(readRepoFile(repo, "README.md"), "Run dropboxSync.py now.\n");
});

test("test_a_readme_line_with_the_old_typescript_file_name_gets_the_new_name", () => {
    // a repo with a-b.ts and a README.md line that runs bun a-b.ts
    const repo = createRepo({ "a-b.ts": "", "README.md": "Run bun a-b.ts now.\n" });
    // rename a-b.ts
    const run = executeRenameOfLog(repo, ["a-b.ts"]);
    assert.equal(run.status, 0, run.stderr);
    // the README.md line holds the new file name
    assert.equal(readRepoFile(repo, "README.md"), "Run bun aB.ts now.\n");
});

test("test_a_line_that_the_rename_changed_is_no_leftover_line_and_no_comment_line", () => {
    // a README.md line with dropbox_sync.py
    const repo = createRepo({ "dropbox_sync.py": "", "README.md": "Run dropbox_sync.py now.\n" });
    // rename dropbox_sync.py
    const run = executeRenameOfLog(repo, ["dropbox_sync.py"]);
    // no leftover line and a comment line count of 0
    assert.deepEqual(JSON.parse(run.stdout).leftoverLines, []);
    assert.equal(readCommentLineCount(run), 0);
});

test("test_a_bare_old_name_stays_and_its_line_is_listed", () => {
    // a README.md with a line that runs "python -m dropbox_sync" and a line with dropbox_sync.py
    const repo = createRepo({ "dropbox_sync.py": "", "README.md": "python -m dropbox_sync\nrun dropbox_sync.py\n" });
    // rename dropbox_sync.py
    executeRenameOfLog(repo, ["dropbox_sync.py"]);
    // the bare name stays, the name with the ending changes
    assert.equal(readRepoFile(repo, "README.md"), "python -m dropbox_sync\nrun dropboxSync.py\n");
    // // only line 1 is listed
    // Off: the module name part of leftoverLines (user ruling on the whole word replace).
    // assert.deepEqual(JSON.parse(run.stdout).leftoverLines, ["leftover: README.md:1: python -m dropbox_sync"]);
});

// Off: a comment in a code file now gets the new name (user ruling).
// test("test_a_comment_line_with_a_bare_old_name_is_counted_and_listed", () => {
//     // user.ts has a comment line with "./a-b" and no ending
//     const repo = createRepo({ "a-b.ts": "", "user.ts": "// see ./a-b\n" });
//     // rename a-b.ts
//     const run = executeRenameOfLog(repo, ["a-b.ts"]);
//     // one comment line is counted and listed
//     assert.equal(readCommentLineCount(run), 1);
//     assert.deepEqual(JSON.parse(run.stdout).leftoverLines, ["leftover: user.ts:1: // see ./a-b"]);
// });

test("test_a_name_that_ends_with_the_old_name_is_not_changed", () => {
    // README.md names my_dropbox_sync.py
    const text = "run my_dropbox_sync.py\n";
    const repo = createRepo({ "dropbox_sync.py": "", "README.md": text });
    // rename dropbox_sync.py
    executeRenameOfLog(repo, ["dropbox_sync.py"]);
    // the line is the same
    assert.equal(readRepoFile(repo, "README.md"), text);
});

test("test_a_name_with_a_longer_ending_is_not_changed", () => {
    // README.md names dropbox_sync.pyc
    const text = "delete dropbox_sync.pyc\n";
    const repo = createRepo({ "dropbox_sync.py": "", "README.md": text });
    // rename dropbox_sync.py
    executeRenameOfLog(repo, ["dropbox_sync.py"]);
    // the line is the same
    assert.equal(readRepoFile(repo, "README.md"), text);
});

test("test_a_name_with_a_second_ending_is_not_changed", () => {
    // README.md names dropbox_sync.py.bak
    const text = "keep dropbox_sync.py.bak\n";
    const repo = createRepo({ "dropbox_sync.py": "", "README.md": text });
    // rename dropbox_sync.py
    executeRenameOfLog(repo, ["dropbox_sync.py"]);
    // the line is the same
    assert.equal(readRepoFile(repo, "README.md"), text);
});

test("test_a_name_with_a_longer_stem_after_the_old_name_is_not_changed", () => {
    // README.md names dropbox_sync_old.py
    const text = "see dropbox_sync_old.py\n";
    const repo = createRepo({ "dropbox_sync.py": "", "README.md": text });
    // rename dropbox_sync.py
    executeRenameOfLog(repo, ["dropbox_sync.py"]);
    // the line is the same
    assert.equal(readRepoFile(repo, "README.md"), text);
});

test("test_a_name_after_a_folder_gets_the_new_name", () => {
    // README.md names src/dropbox_sync.py, and the file is in src
    const repo = createRepo({ "src/dropbox_sync.py": "", "README.md": "run src/dropbox_sync.py\n" });
    // rename src/dropbox_sync.py
    executeRenameOfLog(repo, ["src/dropbox_sync.py"]);
    // the line holds the new name
    assert.equal(readRepoFile(repo, "README.md"), "run src/dropboxSync.py\n");
});

test("test_a_name_after_dot_slash_gets_the_new_name", () => {
    // README.md names ./dropbox_sync.py
    const repo = createRepo({ "dropbox_sync.py": "", "README.md": "run ./dropbox_sync.py\n" });
    // rename dropbox_sync.py
    executeRenameOfLog(repo, ["dropbox_sync.py"]);
    // the line holds the new name
    assert.equal(readRepoFile(repo, "README.md"), "run ./dropboxSync.py\n");
});

test("test_a_name_after_a_template_folder_gets_the_new_name", () => {
    // a Python test file writes the path {tmp}/dropbox_sync.py
    const repo = createRepo({ "dropbox_sync.py": "", "use.py": "path = f\"{tmp}/dropbox_sync.py\"\n" });
    // rename dropbox_sync.py
    executeRenameOfLog(repo, ["dropbox_sync.py"]);
    // the string holds the new name
    assert.equal(readRepoFile(repo, "use.py"), "path = f\"{tmp}/dropboxSync.py\"\n");
});

test("test_a_url_with_the_old_name_gets_the_new_name", () => {
    // README.md has a link to the file on a web page
    const repo = createRepo({ "dropbox_sync.py": "", "README.md": "see https://github.com/x/y/blob/main/dropbox_sync.py\n" });
    // rename dropbox_sync.py
    executeRenameOfLog(repo, ["dropbox_sync.py"]);
    // the link holds the new name
    assert.equal(readRepoFile(repo, "README.md"), "see https://github.com/x/y/blob/main/dropboxSync.py\n");
});

test("test_a_markdown_link_and_a_code_span_get_the_new_name", () => {
    // README.md has a link and a code span
    const repo = createRepo({ "dropbox_sync.py": "", "README.md": "[sync](dropbox_sync.py) and `dropbox_sync.py`\n" });
    // rename dropbox_sync.py
    executeRenameOfLog(repo, ["dropbox_sync.py"]);
    // both hold the new name
    assert.equal(readRepoFile(repo, "README.md"), "[sync](dropboxSync.py) and `dropboxSync.py`\n");
});

test("test_a_commented_out_import_line_gets_the_new_name", () => {
    // user.ts has a commented-out import of ./a-b.ts
    const repo = createRepo({ "a-b.ts": "", "user.ts": "// Old: import x from './a-b.ts'\n" });
    // rename a-b.ts
    executeRenameOfLog(repo, ["a-b.ts"]);
    // the comment holds the new name
    assert.equal(readRepoFile(repo, "user.ts"), "// Old: import x from './aB.ts'\n");
});

test("test_a_python_comment_line_gets_the_new_name", () => {
    // use.py has a comment with dropbox_sync.py
    const repo = createRepo({ "dropbox_sync.py": "", "use.py": "# runs dropbox_sync.py\n" });
    // rename dropbox_sync.py
    executeRenameOfLog(repo, ["dropbox_sync.py"]);
    // the comment holds the new name
    assert.equal(readRepoFile(repo, "use.py"), "# runs dropboxSync.py\n");
});

test("test_a_typescript_rename_changes_the_name_in_a_python_file", () => {
    // a.py holds the string "a-b.ts"
    const repo = createRepo({ "a-b.ts": "", "a.py": "NAME = \"a-b.ts\"\n" });
    // rename a-b.ts
    executeRenameOfLog(repo, ["a-b.ts"]);
    // the string holds the new name
    assert.equal(readRepoFile(repo, "a.py"), "NAME = \"aB.ts\"\n");
});

test("test_a_test_file_renamed_in_the_same_call_follows_with_its_own_name", () => {
    // README.md names dropbox_sync.py and test_dropbox_sync.py
    const repo = createRepo({ "dropbox_sync.py": "", "test_dropbox_sync.py": "", "README.md": "run dropbox_sync.py and test_dropbox_sync.py\n" });
    // rename both files
    executeRenameOfLog(repo, ["dropbox_sync.py", "test_dropbox_sync.py"]);
    // each name is changed one time
    assert.equal(readRepoFile(repo, "README.md"), "run dropboxSync.py and test_dropboxSync.py\n");
});

test("test_a_chain_of_two_renames_changes_each_name_one_time", () => {
    // one/a_b.py gets the name c_d.py, and two/c_d.py gets the name e_f.py
    const repo = createRepo({ "one/a_b.py": "", "two/c_d.py": "", "README.md": "run a_b.py then c_d.py\n" });
    const renames = new Map([[`${repo}/one/a_b.py`, `${repo}/one/c_d.py`], [`${repo}/two/c_d.py`, `${repo}/two/e_f.py`]]);
    applyRenames(repo, renames);
    // README.md holds c_d.py and e_f.py, not e_f.py two times
    assert.equal(readRepoFile(repo, "README.md"), "run c_d.py then e_f.py\n");
});

test("test_a_chain_across_folders_lists_the_changed_line_and_damages_no_text", () => {
    // one/a_b.py gets the name c_d.py, and two/c_d.py gets the name e_f.py; each .py file holds a line
    const repo = createRepo({ "one/a_b.py": "x = 1\n", "two/c_d.py": "y = 2\n", "README.md": "run a_b.py then c_d.py\n" });
    const renames = new Map([[`${repo}/one/a_b.py`, `${repo}/one/c_d.py`], [`${repo}/two/c_d.py`, `${repo}/two/e_f.py`]]);
    const changes = applyRenames(repo, renames);
    // the line has each name changed one time
    assert.equal(readRepoFile(repo, "README.md"), "run c_d.py then e_f.py\n");
    // the line is listed, because its new name c_d.py is also an old name (the behaviour of today)
    assert.deepEqual(changes.leftovers, ["leftover: README.md:1: run c_d.py then e_f.py"]);
    // the two renamed files keep their text
    assert.equal(readRepoFile(repo, "one/c_d.py"), "x = 1\n");
    assert.equal(readRepoFile(repo, "two/e_f.py"), "y = 2\n");
});

test("test_a_swap_of_two_names_changes_each_name_one_time", () => {
    // one/a_b.py gets the name c_d.py, and two/c_d.py gets the name a_b.py
    const repo = createRepo({ "one/a_b.py": "", "two/c_d.py": "", "README.md": "run a_b.py then c_d.py\n" });
    const renames = new Map([[`${repo}/one/a_b.py`, `${repo}/one/c_d.py`], [`${repo}/two/c_d.py`, `${repo}/two/a_b.py`]]);
    applyRenames(repo, renames);
    // the two names change places one time
    assert.equal(readRepoFile(repo, "README.md"), "run c_d.py then a_b.py\n");
});

test("test_a_name_in_a_file_that_is_renamed_goes_into_the_new_path", () => {
    // dropbox_sync.py holds its own name in a comment
    const repo = createRepo({ "dropbox_sync.py": "# usage: python dropbox_sync.py\n" });
    // rename dropbox_sync.py
    executeRenameOfLog(repo, ["dropbox_sync.py"]);
    // the new file holds the new name and the old path is gone
    assert.equal(readRepoFile(repo, "dropboxSync.py"), "# usage: python dropboxSync.py\n");
    assert.equal(existsSync(`${repo}/dropbox_sync.py`), false);
});

test("test_a_binary_file_with_the_old_name_is_not_changed", () => {
    // a file with a zero byte holds dropbox_sync.py
    const text = "dropbox_sync.py\u0000\u0001\n";
    const repo = createRepo({ "dropbox_sync.py": "", "data.bin": text });
    // rename dropbox_sync.py
    executeRenameOfLog(repo, ["dropbox_sync.py"]);
    // the file is the same
    assert.equal(readRepoFile(repo, "data.bin"), text);
});

test("test_a_file_with_an_invalid_byte_keeps_every_byte", () => {
    // a file holds the byte 0xFF, which is not valid text, and dropbox_sync.py
    const bytes = Buffer.concat([Buffer.from("run dropbox_sync.py "), Buffer.from([0xff]), Buffer.from("\n")]);
    const repo = createRepo({ "dropbox_sync.py": "" });
    writeFileSync(`${repo}/data.txt`, bytes);
    // rename dropbox_sync.py
    executeRenameOfLog(repo, ["dropbox_sync.py"]);
    // the bytes on disk are the same
    assert.deepEqual(readFileSync(`${repo}/data.txt`), bytes);
});

test("test_a_python_file_with_an_invalid_byte_that_imports_a_renamed_module_keeps_every_byte", () => {
    // use.py imports foo_bar and holds the byte 0xFF in a comment
    const bytes = Buffer.concat([Buffer.from("from foo_bar import run\n# "), Buffer.from([0xff]), Buffer.from("\nrun()\n")]);
    const repo = createRepo({ "foo_bar.py": "def run():\n    pass\n" });
    writeFileSync(`${repo}/use.py`, bytes);
    // rename foo_bar.py
    const run = executeRenameOfLog(repo, ["foo_bar.py"]);
    // the bytes on disk are the same
    assert.deepEqual(readFileSync(`${repo}/use.py`), bytes);
    // the file is listed as a file that the import step did not read, so no rewrite reaches it
    const leftoverLines: string[] = JSON.parse(run.stdout).leftoverLines;
    let isListed = false;
    for (const line of leftoverLines) {
        const isUseLine = line.startsWith(`leftover: ${repo}/use.py`);
        if (isUseLine)
            isListed = true;
    }
    assert.ok(isListed);
});

test("test_a_python_file_with_a_latin_one_mark_and_a_byte_0xFF_keeps_every_byte", () => {
    // use.py names the encoding latin-1, imports foo_bar and holds the byte 0xFF in a string
    const bytes = Buffer.concat([Buffer.from("# -*- coding: latin-1 -*-\nfrom foo_bar import run\nNAME = \""), Buffer.from([0xff]), Buffer.from("\"\nrun()\n")]);
    const repo = createRepo({ "foo_bar.py": "def run():\n    pass\n" });
    writeFileSync(`${repo}/use.py`, bytes);
    // rename foo_bar.py
    const run = executeRenameOfLog(repo, ["foo_bar.py"]);
    // the bytes on disk are the same
    assert.deepEqual(readFileSync(`${repo}/use.py`), bytes);
    // the file is listed as a file that the import step did not read, so no rewrite reaches it
    const leftoverLines: string[] = JSON.parse(run.stdout).leftoverLines;
    let isListed = false;
    for (const line of leftoverLines) {
        const isUseLine = line.startsWith(`leftover: ${repo}/use.py`);
        if (isUseLine)
            isListed = true;
    }
    assert.ok(isListed);
});

test("test_a_python_file_with_an_invalid_byte_that_is_renamed_keeps_every_byte", () => {
    // foo_bar.py holds the byte 0xFF in a comment
    const bytes = Buffer.concat([Buffer.from("# "), Buffer.from([0xff]), Buffer.from("\ndef run():\n    pass\n")]);
    const repo = createRepo({});
    writeFileSync(`${repo}/foo_bar.py`, bytes);
    // rename foo_bar.py
    executeRenameOfLog(repo, ["foo_bar.py"]);
    // the file moved and its bytes are the same
    assert.equal(existsSync(`${repo}/foo_bar.py`), false);
    assert.deepEqual(readFileSync(`${repo}/fooBar.py`), bytes);
});

test("test_a_python_test_file_with_an_invalid_byte_follows_its_code_file_with_the_same_bytes", () => {
    // test_foo_bar.py imports foo_bar and holds the byte 0xFF in a comment
    const bytes = Buffer.concat([Buffer.from("import foo_bar\n# "), Buffer.from([0xff]), Buffer.from("\n")]);
    const repo = createRepo({ "foo_bar.py": "" });
    writeFileSync(`${repo}/test_foo_bar.py`, bytes);
    // rename foo_bar.py and test_foo_bar.py
    executeRenameOfLog(repo, ["foo_bar.py", "test_foo_bar.py"]);
    // the test file moved and its bytes are the same
    assert.deepEqual(readFileSync(`${repo}/test_fooBar.py`), bytes);
});

test("test_a_python_file_with_a_real_replacement_letter_gets_its_import_rewritten_and_keeps_the_letter", () => {
    // use.py is valid text that imports foo_bar and holds the letter U+FFFD in a comment
    const repo = createRepo({ "foo_bar.py": "", "use.py": "from foo_bar import run\n# \uFFFD\n" });
    // rename foo_bar.py
    executeRenameOfLog(repo, ["foo_bar.py"]);
    // the import is rewritten and the letter stays
    assert.equal(readRepoFile(repo, "use.py"), "from fooBar import run\n# \uFFFD\n");
});

test("test_a_valid_python_file_beside_a_file_with_an_invalid_byte_gets_its_import_rewritten", () => {
    // use.py has a valid import of foo_bar, bad.py has the byte 0xFF
    const repo = createRepo({ "foo_bar.py": "", "use.py": "from foo_bar import run\n" });
    writeFileSync(`${repo}/bad.py`, Buffer.concat([Buffer.from("from foo_bar import run\n# "), Buffer.from([0xff]), Buffer.from("\n")]));
    // rename foo_bar.py
    executeRenameOfLog(repo, ["foo_bar.py"]);
    // the valid file holds the new import
    assert.equal(readRepoFile(repo, "use.py"), "from fooBar import run\n");
});

test("test_a_file_with_a_byte_order_mark_gets_the_new_name", () => {
    // a file starts with a byte order mark and names dropbox_sync.py
    const repo = createRepo({ "dropbox_sync.py": "", "README.md": "\uFEFFrun dropbox_sync.py\n" });
    // rename dropbox_sync.py
    executeRenameOfLog(repo, ["dropbox_sync.py"]);
    // the name changes and the mark stays
    assert.equal(readRepoFile(repo, "README.md"), "\uFEFFrun dropboxSync.py\n");
});

test("test_a_file_with_multi_byte_letters_gets_the_new_name_and_keeps_the_letters", () => {
    // a file holds é and 日本 and names dropbox_sync.py
    const repo = createRepo({ "dropbox_sync.py": "", "README.md": "é 日本 run dropbox_sync.py\n" });
    // rename dropbox_sync.py
    executeRenameOfLog(repo, ["dropbox_sync.py"]);
    // the name changes and the letters stay
    assert.equal(readRepoFile(repo, "README.md"), "é 日本 run dropboxSync.py\n");
});

test("test_an_empty_file_stays_empty", () => {
    // an empty README.md
    const repo = createRepo({ "dropbox_sync.py": "", "README.md": "" });
    // rename dropbox_sync.py
    const run = executeRenameOfLog(repo, ["dropbox_sync.py"]);
    assert.equal(run.status, 0, run.stderr);
    // the file is empty
    assert.equal(readRepoFile(repo, "README.md"), "");
});

test("test_a_file_with_a_real_replacement_letter_is_not_changed", () => {
    // a file holds the letter U+FFFD and dropbox_sync.py
    const text = "\uFFFD run dropbox_sync.py\n";
    const repo = createRepo({ "dropbox_sync.py": "", "README.md": text });
    // rename dropbox_sync.py
    executeRenameOfLog(repo, ["dropbox_sync.py"]);
    // the file is the same
    assert.equal(readRepoFile(repo, "README.md"), text);
});

test("test_a_lock_file_with_the_old_name_is_not_changed", () => {
    // bun.lock and package-lock.json hold dropbox_sync.py
    const text = "\"dropbox_sync.py\"\n";
    const repo = createRepo({ "dropbox_sync.py": "", "bun.lock": text, "package-lock.json": text });
    // rename dropbox_sync.py
    executeRenameOfLog(repo, ["dropbox_sync.py"]);
    // both files are the same
    assert.equal(readRepoFile(repo, "bun.lock"), text);
    assert.equal(readRepoFile(repo, "package-lock.json"), text);
});

test("test_package_json_script_main_and_bin_get_the_new_name", () => {
    // package.json names a-b.ts in scripts, main and bin
    const text = "{ \"main\": \"a-b.ts\", \"bin\": { \"x\": \"./a-b.ts\" }, \"scripts\": { \"start\": \"bun a-b.ts\" } }\n";
    const repo = createRepo({ "a-b.ts": "", "package.json": text });
    // rename a-b.ts
    executeRenameOfLog(repo, ["a-b.ts"]);
    // each entry holds the new name
    assert.equal(readRepoFile(repo, "package.json"), text.replaceAll("a-b.ts", "aB.ts"));
});

test("test_a_typescript_import_with_and_without_the_ending_changes_one_time", () => {
    // user.ts imports ./a-b and ./a-b.ts
    const repo = createRepo({ "a-b.ts": "export const x = 1;\n", "user.ts": "import { x } from \"./a-b\";\nimport { x as y } from \"./a-b.ts\";\n" });
    // rename a-b.ts
    executeRenameOfLog(repo, ["a-b.ts"]);
    // each import holds the new name
    assert.equal(readRepoFile(repo, "user.ts"), "import { x } from \"./aB\";\nimport { x as y } from \"./aB.ts\";\n");
});

test("test_a_file_that_git_ignores_is_not_changed", () => {
    // an ignored folder holds a file with dropbox_sync.py
    const text = "run dropbox_sync.py\n";
    const repo = createRepo({ "dropbox_sync.py": "", ".gitignore": "ignored/\n", "ignored/notes.txt": text });
    // rename dropbox_sync.py
    executeRenameOfLog(repo, ["dropbox_sync.py"]);
    // the file is the same
    assert.equal(readRepoFile(repo, "ignored/notes.txt"), text);
});

test("test_a_path_to_a_file_of_the_same_name_that_is_not_renamed_stays", () => {
    // two folders hold dropbox_sync.py, README.md names both with a folder
    const repo = createRepo({ "a/dropbox_sync.py": "", "b/dropbox_sync.py": "", "README.md": "run a/dropbox_sync.py and b/dropbox_sync.py\n" });
    // rename a/dropbox_sync.py only
    executeRenameOfLog(repo, ["a/dropbox_sync.py"]);
    // only the path to the renamed file changes
    assert.equal(readRepoFile(repo, "README.md"), "run a/dropboxSync.py and b/dropbox_sync.py\n");
});

test("test_a_name_with_no_folder_that_two_files_have_stays_and_is_listed", () => {
    // two folders hold dropbox_sync.py, README.md names it with no folder
    const repo = createRepo({ "a/dropbox_sync.py": "", "b/dropbox_sync.py": "", "README.md": "run dropbox_sync.py\n" });
    // rename a/dropbox_sync.py only
    const run = executeRenameOfLog(repo, ["a/dropbox_sync.py"]);
    // the line stays and is listed
    assert.equal(readRepoFile(repo, "README.md"), "run dropbox_sync.py\n");
    assert.deepEqual(JSON.parse(run.stdout).leftoverLines, ["leftover: README.md:1: run dropbox_sync.py"]);
});

// Off: two new names for one old stem are refused now (renameWholeWord.test.ts).
// test("test_a_name_with_no_folder_that_two_renamed_files_give_different_names_stays", () => {
//     // one/a_b.py gets c_d.py and two/a_b.py gets e_f.py
//     const repo = createRepo({ "one/a_b.py": "", "two/a_b.py": "", "README.md": "run a_b.py\n" });
//     const renames = new Map([[`${repo}/one/a_b.py`, `${repo}/one/c_d.py`], [`${repo}/two/a_b.py`, `${repo}/two/e_f.py`]]);
//     applyRenames(repo, renames);
//     // the line stays
//     assert.equal(readRepoFile(repo, "README.md"), "run a_b.py\n");
// });

test("test_a_file_with_a_very_long_word_is_read_in_short_time", () => {
    // a README.md with a word of 3 million letters and a-b.ts after it
    const repo = createRepo({ "a-b.ts": "", "README.md": `${"x".repeat(3_000_000)} a-b.ts\n` });
    // rename a-b.ts
    const startTime = Date.now();
    executeRenameOfLog(repo, ["a-b.ts"]);
    // the run takes less than 20 seconds and the name changes
    assert.ok(Date.now() - startTime < 20_000);
    assert.ok(readRepoFile(repo, "README.md").endsWith(" aB.ts\n"));
});
