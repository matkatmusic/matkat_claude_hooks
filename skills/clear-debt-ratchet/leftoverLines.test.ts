// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { getSourceText, createRepo, listLeftForYouLines, readCommentLineCount, readRepoFile, renameTexts, executeReportThenRename } from "./renameDebtTestHelper.ts";
import { listLeftoverLines } from "./leftoverLines.ts";
import { executeRenameOfLog } from "./renameDebtFilesPythonTestHelpers.ts";

// Obsolete: the script now changes a name with a file ending in package.json. It prints other names.

test("test_a_line_with_the_path_of_a_renamed_style_file_is_left_for_you", () => {
    // my-page.css is renamed, and page.html holds its path
    const repo = createRepo({ "my-page.css": "", "page.html": "<link href=\"./my-page.css\">\n" });
    const run = executeRenameOfLog(repo, ["my-page.css"]);
    assert.equal(run.status, 0, run.stderr);
    // the line of page.html is reported
    assert.ok(run.stdout.includes("leftover: page.html:1:"));
});

// Off: the rename now replaces a module name in a string, so no line is left to list.
// test("test_a_python_module_name_in_a_string_is_left_for_you", () => {
//     // old stem foo_bar, line: mock.patch("pkg.foo_bar.run")
//     const leftovers = listLeftoverLines("/r/a.py", "a.py", `mock.patch("pkg.foo_bar.run")\n`, new Set(), new Set(["foo_bar"]));
//     // one live line
//     assert.equal(leftovers.liveLines.length, 1);
// });
//
// test("test_an_import_statement_in_a_python_string_is_left_for_you", () => {
//     // old stem foo_bar, line: code = f"import foo_bar, pathlib"
//     const leftovers = listLeftoverLines("/r/a.py", "a.py", `code = f"import foo_bar, pathlib"\n`, new Set(), new Set(["foo_bar"]));
//     // one live line
//     assert.equal(leftovers.liveLines.length, 1);
// });

test("test_a_use_of_an_import_alias_is_not_left_for_you", () => {
    // line: '    foo_bar.run()'
    const leftovers = listLeftoverLines("/r/a.py", "a.py", "    foo_bar.run()\n", new Set(), new Set(["foo_bar"]));
    // no live line
    assert.deepEqual(leftovers.liveLines, []);
});

test("test_a_name_with_no_file_ending_is_printed_and_kept", () => {
    const pageText = `<script src="./a-b"></script>\n`;
    const repo = createRepo({ "a-b.ts": getSourceText(), "page.html": pageText });
    const run = executeReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readRepoFile(repo, "page.html"), pageText);
    assert.ok(run.stdout.includes("page.html:1:"));
});

// test("test_a_markdown_file_is_not_changed_and_its_lines_are_counted_and_listed", () => {
//     // const { repo, run } = renameTexts({ "README.md": `run ./a-b.ts\n` });
//     // assert.equal(readRepoFile(repo, "README.md"), `run ./a-b.ts\n`);
//     const { repo, run } = renameTexts({ "README.md": "run ./a-b.ts\n" });
//     assert.equal(readRepoFile(repo, "README.md"), "run ./a-b.ts\n");
//     assert.equal(readCommentLineCount(run), 1);
//     // assert.deepEqual(listLeftForYouLines(run), []);
//     assert.deepEqual(listLeftForYouLines(run), ["leftover: README.md:1: run ./a-b.ts"]);
// });
test("test_a_markdown_file_gets_the_new_name_and_its_line_is_not_counted_or_listed", () => {
    // README.md has a line with ./a-b.ts
    const { repo, run } = renameTexts({ "README.md": "run ./a-b.ts\n" });
    // the line holds the new name
    assert.equal(readRepoFile(repo, "README.md"), "run ./aB.ts\n");
    // no line is counted and no line is listed
    assert.equal(readCommentLineCount(run), 0);
    assert.deepEqual(listLeftForYouLines(run), []);
});

test("test_a_markdown_line_with_an_old_python_file_name_is_a_leftover_line", () => {
    // old Python stem foo_bar, README.md line: Run `foo_bar.py`.
    const leftovers = listLeftoverLines("/r/README.md", "README.md", "Run `foo_bar.py`.\n", new Set(), new Set(["foo_bar"]));
    // the line is listed in the same form as a live line
    assert.deepEqual(leftovers.liveLines, ["leftover: README.md:1: Run `foo_bar.py`."]);
});

test("test_a_markdown_line_with_an_old_typescript_file_name_is_a_leftover_line", () => {
    // old stem a-b, README.md line: run ./a-b.ts
    const leftovers = listLeftoverLines("/r/README.md", "README.md", "run ./a-b.ts\n", new Set(["a-b"]));
    // the line is listed in the same form as a live line
    assert.deepEqual(leftovers.liveLines, ["leftover: README.md:1: run ./a-b.ts"]);
});

test("test_a_python_comment_line_with_an_old_file_name_is_a_leftover_line", () => {
    // old Python stem foo_bar, a.py line: # runs foo_bar.py
    const leftovers = listLeftoverLines("/r/a.py", "a.py", "# runs foo_bar.py\n", new Set(), new Set(["foo_bar"]));
    // the comment line is listed
    assert.deepEqual(leftovers.liveLines, ["leftover: a.py:1: # runs foo_bar.py"]);
});

test("test_a_typescript_comment_line_with_an_old_file_name_is_a_leftover_line", () => {
    // old stem a-b, user.ts line: // ./a-b.ts
    const leftovers = listLeftoverLines("/r/user.ts", "user.ts", "// ./a-b.ts\n", new Set(["a-b"]));
    // the comment line is listed
    assert.deepEqual(leftovers.liveLines, ["leftover: user.ts:1: // ./a-b.ts"]);
});

test("test_an_old_stem_inside_a_longer_word_is_no_mention", () => {
    // old Python stem dropbox_sync, README.md lines with dropbox_sync_old.py and mydropbox_sync.py
    const leftovers = listLeftoverLines("/r/README.md", "README.md", "run dropbox_sync_old.py\nrun mydropbox_sync.py\n", new Set(), new Set(["dropbox_sync"]));
    // no line is listed
    assert.deepEqual(leftovers.liveLines, []);
});

test("test_a_line_with_code_and_a_comment_that_name_an_old_file_is_listed_one_time", () => {
    // old Python stem foo_bar, one line names it in code and in a comment
    const leftovers = listLeftoverLines("/r/a.py", "a.py", `patch("foo_bar.run")  # foo_bar.py\n`, new Set(), new Set(["foo_bar"]));
    // the line is listed one time
    assert.equal(leftovers.liveLines.length, 1);
});

test("test_a_file_with_a_zero_byte_is_not_read", () => {
    // old Python stem foo_bar, a README.md with a zero byte and a line that names foo_bar.py
    const leftovers = listLeftoverLines("/r/README.md", "README.md", "\u0000\nrun foo_bar.py\n", new Set(), new Set(["foo_bar"]));
    // no line is listed
    assert.deepEqual(leftovers.liveLines, []);
});

test("test_a_file_in_node_modules_is_not_read", () => {
    // README.md in node_modules/pkg names a-b.ts
    const { run } = renameTexts({ "node_modules/pkg/README.md": "run ./a-b.ts\n" });
    // no line is listed and no line is counted
    assert.deepEqual(listLeftForYouLines(run), []);
    assert.equal(readCommentLineCount(run), 0);
});

test("test_a_file_in_a_venv_folder_is_not_read", () => {
    // README.md in .venv/lib names a-b.ts
    const { run } = renameTexts({ ".venv/lib/README.md": "run ./a-b.ts\n" });
    // no line is listed and no line is counted
    assert.deepEqual(listLeftForYouLines(run), []);
    assert.equal(readCommentLineCount(run), 0);
});

test("test_a_file_in_a_git_ignored_folder_is_not_read", () => {
    // .gitignore holds ignored/ and ignored/notes.txt names a-b.ts
    const { run } = renameTexts({ ".gitignore": "ignored/\n", "ignored/notes.txt": "run ./a-b.ts\n" });
    // no line is listed
    assert.deepEqual(listLeftForYouLines(run), []);
});

test("test_a_file_in_the_git_folder_is_not_read", () => {
    // a file in .git names a-b.ts
    const { run } = renameTexts({ ".git/notes.txt": "run ./a-b.ts\n" });
    // no line is listed
    assert.deepEqual(listLeftForYouLines(run), []);
});

test("test_a_very_large_file_lists_its_line_cut_to_160_characters", () => {
    // README.md with a line of 2 million letters, then a-b with no ending
    // const { run } = renameTexts({ "README.md": `${"x".repeat(2_000_000)} ./a-b.ts\n` });
    const { run } = renameTexts({ "README.md": `${"x".repeat(2_000_000)} ./a-b\n` });
    // one line is listed, cut to 160 characters
    const lines = listLeftForYouLines(run);
    assert.equal(lines.length, 1);
    assert.equal(lines[0], `leftover: README.md:1: ${"x".repeat(160)}`);
});

test("test_a_line_that_names_an_old_file_in_a_very_large_file_is_listed", () => {
    // README.md with 100000 other lines, then one line with a-b with no ending
    // const { run } = renameTexts({ "README.md": `${"filler line\n".repeat(100_000)}run ./a-b.ts\n` });
    const { run } = renameTexts({ "README.md": `${"filler line\n".repeat(100_000)}run ./a-b\n` });
    // one line is listed, with its number
    // assert.deepEqual(listLeftForYouLines(run), ["leftover: README.md:100001: run ./a-b.ts"]);
    assert.deepEqual(listLeftForYouLines(run), ["leftover: README.md:100001: run ./a-b"]);
});

test("test_every_line_of_a_file_with_hundreds_of_old_names_is_listed", () => {
    // README.md with 300 lines that name foo_bar.py
    const leftovers = listLeftoverLines("/r/README.md", "README.md", "run foo_bar.py\n".repeat(300), new Set(), new Set(["foo_bar"]));
    // all 300 lines are listed
    assert.equal(leftovers.liveLines.length, 300);
});

// test("test_a_live_line_with_a_path_that_names_no_renamed_file_is_printed_and_kept", () => {
//     const text = `const path = "./nowhere/a-b.ts";\n`;
//     const { repo, run } = renameTexts({ "user.ts": text });
//     assert.equal(readRepoFile(repo, "user.ts"), text);
//     assert.equal(listLeftForYouLines(run).length, 1);
// });
test("test_a_live_line_with_a_path_that_names_no_file_gets_the_new_name", () => {
    // user.ts writes ./nowhere/a-b.ts and no such file exists
    const { repo, run } = renameTexts({ "user.ts": `const path = "./nowhere/a-b.ts";\n` });
    // the path holds the new name and no line is listed
    assert.equal(readRepoFile(repo, "user.ts"), `const path = "./nowhere/aB.ts";\n`);
    assert.deepEqual(listLeftForYouLines(run), []);
});
