// listOldNameLines lists the lines of repo text files that still hold an old name.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { listOldNameLines } from "./renameLeftovers.ts";
import { createRepo } from "./renameDebtTestHelper.ts";

test("test_listOldNameLines_returns_the_path_line_number_and_trimmed_text_of_a_match", () => {
    // A repo has one file with the old name on its second line, indented.
    const repo = createRepo({ "a.ts": "const x = 1;\n    console.log(getValue);\n" });
    // The function runs on that repo.
    const lines = listOldNameLines(repo, "getValue");
    // One entry names the path, the line number 2 and the text without its indent.
    assert.deepEqual(lines, ["leftover: a.ts:2: console.log(getValue);"]);
});

test("test_listOldNameLines_returns_every_matching_line_of_one_file", () => {
    // A repo has one file with the old name on two lines.
    const repo = createRepo({ "a.ts": "getValue();\nother();\ngetValue();\n" });
    // The function runs on that repo.
    const lines = listOldNameLines(repo, "getValue");
    // The result holds line 1 and line 3.
    assert.deepEqual(lines, ["leftover: a.ts:1: getValue();", "leftover: a.ts:3: getValue();"]);
});

test("test_listOldNameLines_returns_an_empty_list_when_no_line_holds_the_old_name", () => {
    // A repo has one file without the old name.
    const repo = createRepo({ "a.ts": "const x = 1;\n" });
    // The function runs on that repo.
    const lines = listOldNameLines(repo, "getValue");
    // The result is empty.
    assert.deepEqual(lines, []);
});

test("test_listOldNameLines_ignores_a_longer_name_that_starts_with_the_old_name", () => {
    // A repo has a file where the old name is the start of a longer name.
    const repo = createRepo({ "a.ts": "getValueTwo();\n" });
    // The function runs on that repo.
    const lines = listOldNameLines(repo, "getValue");
    // The result is empty.
    assert.deepEqual(lines, []);
});

test("test_listOldNameLines_ignores_a_longer_name_that_ends_with_the_old_name", () => {
    // A repo has a file where the old name is the end of a longer name.
    const repo = createRepo({ "a.ts": "forgetValue();\n" });
    // The function runs on that repo.
    const lines = listOldNameLines(repo, "getValue");
    // The result is empty.
    assert.deepEqual(lines, []);
});

test("test_listOldNameLines_ignores_a_name_with_a_dollar_sign_before_the_old_name", () => {
    // A repo has a file where a dollar sign comes right before the old name.
    const repo = createRepo({ "a.ts": "$getValue();\n" });
    // The function runs on that repo.
    const lines = listOldNameLines(repo, "getValue");
    // The result is empty.
    assert.deepEqual(lines, []);
});

test("test_listOldNameLines_matches_an_old_name_that_holds_a_dollar_sign", () => {
    // A repo has a file that uses a name with a dollar sign.
    const repo = createRepo({ "a.ts": "get$Value();\n" });
    // The function runs on that repo with that name.
    const lines = listOldNameLines(repo, "get$Value");
    // The result holds the line.
    assert.deepEqual(lines, ["leftover: a.ts:1: get$Value();"]);
});

test("test_listOldNameLines_matches_an_old_name_between_punctuation", () => {
    // A repo has a file where the old name sits between a dot and a bracket.
    const repo = createRepo({ "a.ts": "tools.getValue();\n" });
    // The function runs on that repo.
    const lines = listOldNameLines(repo, "getValue");
    // The result holds the line.
    assert.deepEqual(lines, ["leftover: a.ts:1: tools.getValue();"]);
});

test("test_listOldNameLines_reads_a_file_in_a_folder_with_a_relative_path", () => {
    // A repo has a file in a sub folder.
    // const repo = createRepo({ "sub/a.md": "use getValue here\n" });
    const repo = createRepo({ "sub/a.ts": "use getValue here\n" });
    // The function runs on that repo.
    const lines = listOldNameLines(repo, "getValue");
    // The path in the result is relative to the repo top.
    // assert.deepEqual(lines, ["leftover: sub/a.md:1: use getValue here"]);
    assert.deepEqual(lines, ["leftover: sub/a.ts:1: use getValue here"]);
});

// renameLeftoversSource.test.ts holds the file types now: only script files.
// test("test_listOldNameLines_reads_each_listed_file_type", () => {
//     // A repo has one file of each type: ts, js, mjs, sh, json and md.
//     const repo = createRepo({ "a.ts": "getValue\n", "a.js": "getValue\n", "a.mjs": "getValue\n", "a.sh": "getValue\n", "a.json": "getValue\n", "a.md": "getValue\n" });
//     // The function runs on that repo.
//     const lines = listOldNameLines(repo, "getValue");
//     // The result names all six files.
//     const expectedLines: string[] = [];
//     for (const name of ["a.js", "a.json", "a.md", "a.mjs", "a.sh", "a.ts"])
//         expectedLines.push(`leftover: ${name}:1: getValue`);
//     assert.deepEqual(lines.sort(), expectedLines);
// });

test("test_listOldNameLines_skips_a_file_of_another_type", () => {
    // A repo has a css file that holds the old name.
    const repo = createRepo({ "a.css": "getValue\n" });
    // The function runs on that repo.
    const lines = listOldNameLines(repo, "getValue");
    // The result is empty.
    assert.deepEqual(lines, []);
});

test("test_listOldNameLines_skips_a_file_that_git_ignores", () => {
    // A repo ignores one file, and both the ignored file and a normal file hold the old name.
    const repo = createRepo({ ".gitignore": "ignored.ts\n", "ignored.ts": "getValue\n", "kept.ts": "getValue\n" });
    // The function runs on that repo.
    const lines = listOldNameLines(repo, "getValue");
    // Only the normal file is in the result.
    assert.deepEqual(lines, ["leftover: kept.ts:1: getValue"]);
});

test("test_listOldNameLines_returns_an_empty_list_for_an_empty_repo", () => {
    // A repo has no files.
    const repo = createRepo({});
    // The function runs on that repo.
    const lines = listOldNameLines(repo, "getValue");
    // The result is empty.
    assert.deepEqual(lines, []);
});
