// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { getSourceText, createRepo, listLeftForYouLines, readCommentLineCount, readRepoFile, renameTexts, executeReportThenRename } from "./renameDebtTestHelper.ts";

// Obsolete: the script now changes a name with a file ending in package.json. It prints other names.

function assertANameWithNoFileEndingIsPrintedAndKept(): void {
    const pageText = `<script src="./a-b"></script>\n`;
    const repo = createRepo({ "a-b.ts": getSourceText(), "page.html": pageText });
    const run = executeReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readRepoFile(repo, "page.html"), pageText);
    assert.ok(run.stdout.includes("page.html:1:"));
}

function assertAMarkdownFileIsNotChangedAndItsLinesAreCountedWithTheCommentLines(): void {
    const { repo, run } = renameTexts({ "README.md": `run ./a-b.ts\n` });
    assert.equal(readRepoFile(repo, "README.md"), `run ./a-b.ts\n`);
    assert.equal(readCommentLineCount(run), 1);
    assert.deepEqual(listLeftForYouLines(run), []);
}

function assertALiveLineWithAPathThatNamesNoRenamedFileIsPrintedAndKept(): void {
    const text = `const path = "./nowhere/a-b.ts";\n`;
    const { repo, run } = renameTexts({ "user.ts": text });
    assert.equal(readRepoFile(repo, "user.ts"), text);
    assert.equal(listLeftForYouLines(run).length, 1);
}

test("test_a_name_with_no_file_ending_is_printed_and_kept", assertANameWithNoFileEndingIsPrintedAndKept);

test("test_a_markdown_file_is_not_changed_and_its_lines_are_counted_with_the_comment_lines", assertAMarkdownFileIsNotChangedAndItsLinesAreCountedWithTheCommentLines);

test("test_a_live_line_with_a_path_that_names_no_renamed_file_is_printed_and_kept", assertALiveLineWithAPathThatNamesNoRenamedFileIsPrintedAndKept);
