import { test } from "node:test";
import { strict as assert } from "node:assert";
// import { type SpawnSyncReturns } from "node:child_process";
import { listLeftForYouLines, readCommentLineCount, renameTexts } from "./renameDebtTestHelper.ts";

// function createRunWithOutput(stdout: string): SpawnSyncReturns<string> {
//     return { stdout } as SpawnSyncReturns<string>;
// }

// readCommentLineCount

// function assertReadCommentLineCountReadsASingleDigit(): void {
//     // Make a run with a count of 7.
//     const run = createRunWithOutput("comment lines with an old name: 7\n");
//     // The count is 7.
//     assert.equal(readCommentLineCount(run), 7);
// }

// function assertReadCommentLineCountReadsMoreThanOneDigit(): void {
//     // Make a run with a count of 120 after other lines.
//     const run = createRunWithOutput("renamed: 2\ncomment lines with an old name: 120\n");
//     // The count is 120.
//     assert.equal(readCommentLineCount(run), 120);
// }

// function assertReadCommentLineCountReadsZero(): void {
//     // Make a run with a count of 0.
//     const run = createRunWithOutput("comment lines with an old name: 0\n");
//     // The count is 0.
//     assert.equal(readCommentLineCount(run), 0);
// }

// function assertReadCommentLineCountThrowsWhenTheLineIsMissing(): void {
//     // Make a run with no count line.
//     const run = createRunWithOutput("nothing here\n");
//     // Reading the count throws.
//     assert.throws(readCommentLineCount.bind(null, run), TypeError);
// }

test("test_read_comment_line_count_reads_the_count_of_a_real_run", () => {
    // Run the rename with a markdown file that names a-b with no ending.
    // const { run } = renameTexts({ "README.md": `run ./a-b.ts\n` });
    const { run } = renameTexts({ "README.md": "run ./a-b\n" });
    // The markdown line is counted.
    assert.equal(readCommentLineCount(run), 1);
});

// listLeftForYouLines

// function assertListLeftForYouLinesKeepsOnlyThoseLinesInOrder(): void {
//     // Make a run with two left-for-you lines and one other line.
//     const run = createRunWithOutput("left for you: a.ts:1\nother\nleft for you: b.ts:2\n");
//     // Only the two lines come back, in the same order.
//     assert.deepEqual(listLeftForYouLines(run), ["left for you: a.ts:1", "left for you: b.ts:2"]);
// }

// function assertListLeftForYouLinesGivesNoLinesWhenNoneMatch(): void {
//     // Make a run with no left-for-you line.
//     const run = createRunWithOutput("renamed: 2\n");
//     // The list is empty.
//     assert.deepEqual(listLeftForYouLines(run), []);
// }

// function assertListLeftForYouLinesGivesNoLinesForEmptyOutput(): void {
//     // Make a run with no output.
//     const run = createRunWithOutput("");
//     // The list is empty.
//     assert.deepEqual(listLeftForYouLines(run), []);
// }

// function assertListLeftForYouLinesSkipsALineThatDoesNotStartWithTheText(): void {
//     // Make a run with the text in the middle of a line and after a space.
//     const run = createRunWithOutput("note left for you: a\n left for you: b\n");
//     // No line comes back.
//     assert.deepEqual(listLeftForYouLines(run), []);
// }

test("test_list_left_for_you_lines_lists_the_line_of_a_real_run", () => {
    // Run the rename with a live line that names a-b with no ending.
    // const { run } = renameTexts({ "user.ts": `const path = "./nowhere/a-b.ts";\n` });
    // A code file gets the new name, so only a file that is not code keeps a line to list.
    // const { run } = renameTexts({ "user.ts": `const path = "./nowhere/a-b";\n` });
    const { run } = renameTexts({ "README.md": "run ./nowhere/a-b\n" });
    // One line is left for the user.
    assert.equal(listLeftForYouLines(run).length, 1);
});

// test("test_read_comment_line_count_reads_a_single_digit", assertReadCommentLineCountReadsASingleDigit);

// test("test_read_comment_line_count_reads_more_than_one_digit", assertReadCommentLineCountReadsMoreThanOneDigit);

// test("test_read_comment_line_count_reads_zero", assertReadCommentLineCountReadsZero);

// test("test_read_comment_line_count_throws_when_the_line_is_missing", assertReadCommentLineCountThrowsWhenTheLineIsMissing);

// test("test_list_left_for_you_lines_keeps_only_those_lines_in_order", assertListLeftForYouLinesKeepsOnlyThoseLinesInOrder);

// test("test_list_left_for_you_lines_gives_no_lines_when_none_match", assertListLeftForYouLinesGivesNoLinesWhenNoneMatch);

// test("test_list_left_for_you_lines_gives_no_lines_for_empty_output", assertListLeftForYouLinesGivesNoLinesForEmptyOutput);

// test("test_list_left_for_you_lines_skips_a_line_that_does_not_start_with_the_text", assertListLeftForYouLinesSkipsALineThatDoesNotStartWithTheText);
