// The debt report flags a long comment again after it is split into neighbor lines.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readWordLimit } from "../../comment-length-limiter/commentText.ts";
import { createWords, listFlaggedCommentLines } from "./flaggedCommentLinesTestHelpers.ts";

test("test_a_long_comment_cut_to_one_line_under_the_limit_is_not_flagged", () => {
    // a comment of as many words as the limit is flagged
    assert.deepEqual(listFlaggedCommentLines(`// ${createWords(readWordLimit())}\n`), [1]);
    // the same comment cut to one word less on one line is not flagged
    assert.deepEqual(listFlaggedCommentLines(`// ${createWords(readWordLimit() - 1)}\n`), []);
});

test("test_a_long_comment_split_into_two_neighbor_lines_is_flagged_again", () => {
    // each line is short, but the join makes one line over the limit
    const halfLine = `// ${createWords(Math.ceil(readWordLimit() / 2))}\n`;
    assert.deepEqual(listFlaggedCommentLines(`${halfLine}${halfLine}`), [1]);
    // an empty comment line between them stops the join
    // assert.deepEqual(listFlaggedCommentLines(`${halfLine}//\n${halfLine}`), [1]);
    assert.deepEqual(listFlaggedCommentLines(`${halfLine}//\n${halfLine}`), []);
});
