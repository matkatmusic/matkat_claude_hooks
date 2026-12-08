import { test } from "node:test";
import { strict as assert } from "node:assert";
import { getWords } from "./reflowBlockHelpers.ts";

function test_getWords_drops_the_comment_markers(): void {
    // Scenario: a comment block has markers around two words.  Step 1: get the words.  Step 2: check that only the words stay.
    assert.deepEqual(getWords("<!-- one\ntwo -->", /<!--|-->/g), ["one", "two"]);
}

test("test_getWords_drops_the_comment_markers", test_getWords_drops_the_comment_markers);
