// The debt report flags a long comment again after it is split into neighbor lines.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readWordLimit } from "../../comment-length-limiter/commentText.ts";
import { listOverCapLines } from "../../comment-length-limiter/reflowReport.ts";
import { applyReflowToSource } from "../../comment-length-limiter/reflowSource.ts";

// The line numbers that the debt report lists: the report joins the file first, then checks it.
function listFlaggedCommentLines(source: string): number[] {
    const joined = applyReflowToSource(source, "a.ts").text;
    const { runs } = applyReflowToSource(joined, "a.ts");
    return listOverCapLines({ path: "a.ts", runs }).lines;
}

function createWords(count: number): string {
    const words = Array(count).fill("word");
    return words.join(" ");
}

function assertLongCommentCutToOneLineUnderLimitIsNotFlagged(): void {
    // a comment of as many words as the limit is flagged
    assert.deepEqual(listFlaggedCommentLines(`// ${createWords(readWordLimit())}\n`), [1]);
    // the same comment cut to one word less on one line is not flagged
    assert.deepEqual(listFlaggedCommentLines(`// ${createWords(readWordLimit() - 1)}\n`), []);
}

function assertLongCommentSplitIntoTwoNeighborLinesIsFlaggedAgain(): void {
    // each line is short, but the join makes one line over the limit
    const halfLine = `// ${createWords(Math.ceil(readWordLimit() / 2))}\n`;
    assert.deepEqual(listFlaggedCommentLines(`${halfLine}${halfLine}`), [1]);
    // an empty comment line between them does not stop the join
    assert.deepEqual(listFlaggedCommentLines(`${halfLine}//\n${halfLine}`), [1]);
}

function main(): void {
    test("test_a_long_comment_cut_to_one_line_under_the_limit_is_not_flagged", assertLongCommentCutToOneLineUnderLimitIsNotFlagged);
    test("test_a_long_comment_split_into_two_neighbor_lines_is_flagged_again", assertLongCommentSplitIntoTwoNeighborLinesIsFlaggedAgain);
}

if (import.meta.main) {
    main();
}
