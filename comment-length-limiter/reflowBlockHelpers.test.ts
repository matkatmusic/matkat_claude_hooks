import { test } from "node:test";
import { strict as assert } from "node:assert";
import { getWords } from "./reflowBlockHelpers.ts";

// function test_getWords_drops_the_comment_markers(): void {
//     // Scenario: markers surround two words. Get the words. Check that only the words stay.
//     assert.deepEqual(getWords("<!-- one\ntwo -->", /<!--|-->/g), ["one", "two"]);
// }

// test("test_getWords_drops_the_comment_markers", test_getWords_drops_the_comment_markers);
