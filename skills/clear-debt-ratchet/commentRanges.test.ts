#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { listLeftForYouLines, readCommentLineCount, readRepoFile, renameTexts } from "./renameDebtTestHelper.ts";

function assertLineWithTrailingCommentChangesCodePartOnly(): void {
    const { repo, run } = renameTexts({ "user.ts": `const path = "./a-b.ts"; // ./a-b.ts\n` });
    assert.equal(readRepoFile(repo, "user.ts"), `const path = "./aB.ts"; // ./a-b.ts\n`);
    assert.equal(readCommentLineCount(run), 1);
    assert.deepEqual(listLeftForYouLines(run), []);
}

function assertCommentLinesKeepOldNameAndAreCounted(): void {
    const files = {
        "user.ts": `// ./a-b.ts\n/* ./a-b.ts\n   ./a-b.ts */\n`,
        "bunfig.toml": `# ./a-b.ts\n`,
        "scripts/go.sh": `# ./a-b.ts\n`,
        "page.html": `<!-- ./a-b.ts -->\n`,
    };
    const { repo, run } = renameTexts(files);
    for (const [path, text] of Object.entries(files))
        assert.equal(readRepoFile(repo, path), text);
    assert.equal(readCommentLineCount(run), 6);
    assert.deepEqual(listLeftForYouLines(run), []);
}

function assertImportInsideBlockCommentOfWholeFileStaysAndIsCounted(): void {
    const text = `/* Disabled.\nimport { x } from "./a-b.ts";\n*/\n`;
    const { repo, run } = renameTexts({ "user.spec.ts": text });
    assert.equal(readRepoFile(repo, "user.spec.ts"), text);
    assert.equal(readCommentLineCount(run), 1);
}

function main(): void {
    test("test_a_line_with_code_and_a_trailing_comment_changes_the_code_part_only", assertLineWithTrailingCommentChangesCodePartOnly);
    test("test_comment_lines_keep_the_old_name_and_are_counted_not_printed", assertCommentLinesKeepOldNameAndAreCounted);
    test("test_an_import_inside_a_block_comment_of_a_whole_file_stays_and_is_counted", assertImportInsideBlockCommentOfWholeFileStaysAndIsCounted);
}

if (import.meta.main) {
    main();
}
