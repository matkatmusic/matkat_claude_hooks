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
    assert.ok(run.stdout.includes("left for you: page.html:1:"));
});

test("test_a_python_module_name_in_a_string_is_left_for_you", () => {
    // old stem foo_bar, line: mock.patch("pkg.foo_bar.run")
    const leftovers = listLeftoverLines("/r/a.py", "a.py", `mock.patch("pkg.foo_bar.run")\n`, new Set(), new Set(["foo_bar"]));
    // one live line
    assert.equal(leftovers.liveLines.length, 1);
});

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

test("test_a_markdown_file_is_not_changed_and_its_lines_are_counted_with_the_comment_lines", () => {
    // const { repo, run } = renameTexts({ "README.md": `run ./a-b.ts\n` });
    // assert.equal(readRepoFile(repo, "README.md"), `run ./a-b.ts\n`);
    const { repo, run } = renameTexts({ "README.md": "run ./a-b.ts\n" });
    assert.equal(readRepoFile(repo, "README.md"), "run ./a-b.ts\n");
    assert.equal(readCommentLineCount(run), 1);
    assert.deepEqual(listLeftForYouLines(run), []);
});

test("test_a_live_line_with_a_path_that_names_no_renamed_file_is_printed_and_kept", () => {
    const text = `const path = "./nowhere/a-b.ts";\n`;
    const { repo, run } = renameTexts({ "user.ts": text });
    assert.equal(readRepoFile(repo, "user.ts"), text);
    assert.equal(listLeftForYouLines(run).length, 1);
});
