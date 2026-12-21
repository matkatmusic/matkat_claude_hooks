#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { listLeftForYouLines, readCommentLineCount, readRepoFile, renameTexts } from "./renameDebtTestHelper.ts";
import { listCommentRanges } from "./commentRanges.ts";

test("test_listCommentRanges_finds_a_python_comment", () => {
    // Text with code, then a # comment.
    const text = "x = 1  # note\n";
    // One range is over the comment.
    assert.deepEqual(listCommentRanges("a.py", text), [[7, 13]]);
});

test("test_listCommentRanges_keeps_a_hash_in_triple_quoted_python_text", () => {
    // A multi-line triple-quoted string with a # line.
    const text = 'x = """\n# not a comment\n"""\n';
    // There is no range.
    assert.deepEqual(listCommentRanges("a.py", text), []);
});

// test("test_a_line_with_code_and_a_trailing_comment_changes_the_code_part_only", () => {
//     const { repo, run } = renameTexts({ "user.ts": `const path = "./a-b.ts"; // ./a-b.ts\n` });
//     assert.equal(readRepoFile(repo, "user.ts"), `const path = "./aB.ts"; // ./a-b.ts\n`);
//     assert.equal(readCommentLineCount(run), 1);
//     // assert.deepEqual(listLeftForYouLines(run), []);
//     assert.deepEqual(listLeftForYouLines(run), [`leftover: user.ts:1: const path = "./aB.ts"; // ./a-b.ts`]);
// });
test("test_a_line_with_code_and_a_trailing_comment_changes_both_parts", () => {
    // user.ts has code and a trailing comment, each with ./a-b.ts
    const { repo, run } = renameTexts({ "user.ts": `const path = "./a-b.ts"; // ./a-b.ts\n` });
    // both parts hold the new name
    assert.equal(readRepoFile(repo, "user.ts"), `const path = "./aB.ts"; // ./aB.ts\n`);
    // no comment line is counted and no line is listed
    assert.equal(readCommentLineCount(run), 0);
    assert.deepEqual(listLeftForYouLines(run), []);
});

// test("test_comment_lines_keep_the_old_name_and_are_counted_and_printed", () => {
//     const files = {
//         "user.ts": "// ./a-b.ts\n/* ./a-b.ts\n   ./a-b.ts */\n",
//         "bunfig.toml": "# ./a-b.ts\n",
//         "scripts/go.sh": "# ./a-b.ts\n",
//         "page.html": "<!-- ./a-b.ts -->\n",
//     };
//     const { repo, run } = renameTexts(files);
//     for (const [path, text] of Object.entries(files))
//         assert.equal(readRepoFile(repo, path), text);
//     assert.equal(readCommentLineCount(run), 6);
//     // assert.deepEqual(listLeftForYouLines(run), []);
//     assert.equal(listLeftForYouLines(run).length, 6);
// });
test("test_comment_lines_get_the_new_name_and_are_not_counted_or_printed", () => {
    // five comment lines in four kinds of file, each with ./a-b.ts
    const files = {
        "user.ts": "// ./a-b.ts\n/* ./a-b.ts\n   ./a-b.ts */\n",
        "bunfig.toml": "# ./a-b.ts\n",
        "scripts/go.sh": "# ./a-b.ts\n",
        "page.html": "<!-- ./a-b.ts -->\n",
    };
    const { repo, run } = renameTexts(files);
    // each comment holds the new name
    for (const [path, text] of Object.entries(files))
        assert.equal(readRepoFile(repo, path), text.replaceAll("a-b.ts", "aB.ts"));
    // no comment line is counted and no line is listed
    assert.equal(readCommentLineCount(run), 0);
    assert.deepEqual(listLeftForYouLines(run), []);
});

// test("test_an_import_inside_a_block_comment_of_a_whole_file_stays_and_is_counted", () => {
//     const text = `/* Disabled.\nimport { x } from "./a-b.ts";\n*/\n`;
//     const { repo, run } = renameTexts({ "user.spec.ts": text });
//     assert.equal(readRepoFile(repo, "user.spec.ts"), text);
//     assert.equal(readCommentLineCount(run), 1);
// });
test("test_an_import_inside_a_block_comment_of_a_whole_file_gets_the_new_name", () => {
    // user.spec.ts has an import of ./a-b.ts inside a block comment
    const text = `/* Disabled.\nimport { x } from "./a-b.ts";\n*/\n`;
    const { repo, run } = renameTexts({ "user.spec.ts": text });
    // the import holds the new name and no comment line is counted
    assert.equal(readRepoFile(repo, "user.spec.ts"), text.replace("a-b.ts", "aB.ts"));
    assert.equal(readCommentLineCount(run), 0);
});
