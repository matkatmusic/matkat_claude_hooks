// The command text gives the number of helpers.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { parseCommandText } from "./skillBodyCommandText.ts";
import {
    assertCommandTextGivesTheHelperCount,
    assertCommandTextThrowsForTheExtraWord,
    assertCommandTextThrowsForTheNumberOfHelpers,
} from "./skillBodyCommandTextTestHelpers.ts";

// Obsolete: the split step runs no copy writer. startLap.ts gets the numbers.

// Turned off: the files per helper word is gone, so these tests have no behaviour to pin.
// test(`test_command text "" gives 1 files per agent`, () => {
//     assertCommandTextGivesTheFilesPerAgent("", 1);
// });
// test(`test_command text "5" gives 1 files per agent`, () => {
//     assertCommandTextGivesTheFilesPerAgent("5", 1);
// });
// test(`test_command text "2 3" gives 3 files per agent`, () => {
//     assertCommandTextGivesTheFilesPerAgent("2 3", 3);
// });
// The sketch takes no other word: an extra word now throws.
// test(`test_command text "2 3 extra\\n" gives 3 files per agent`, () => {
//     assertCommandTextGivesTheFilesPerAgent("2 3 extra\n", 3);
// });
test("test_a_phase_word_is_refused", () => {
    assert.throws(parseCommandText.bind(null, "tests"), /tests/);
});
// Turned off: "2 3 extra" now throws for the word 3, so the next test pins the new refusal.
// test("test_a_word_after_the_two_numbers_is_refused", () => {
//     assert.throws(parseCommandText.bind(null, "2 3 extra\n"), /extra/);
// });
test("test_a_word_after_the_helper_count_is_refused", () => {
    assert.throws(parseCommandText.bind(null, "2 extra\n"), /extra/);
});
test(`test_command text "2 3" is refused for the second number`, () => {
    assertCommandTextThrowsForTheExtraWord("2 3", "3");
});

// Turned off: the files per helper word is gone, so a bad second word is refused as an extra word.
// test(`test_command text "2 0" throws for the files per agent`, () => {
//     assertCommandTextThrowsForTheFilesPerAgent("2 0");
// });
// test(`test_command text "2 -1" throws for the files per agent`, () => {
//     assertCommandTextThrowsForTheFilesPerAgent("2 -1");
// });
// test(`test_command text "2 2.5" throws for the files per agent`, () => {
//     assertCommandTextThrowsForTheFilesPerAgent("2 2.5");
// });
// test(`test_command text "2 abc" throws for the files per agent`, () => {
//     assertCommandTextThrowsForTheFilesPerAgent("2 abc");
// });


// The second word is now the number of files per agent, so "3 extra words" throws.
test(`test_command text "7" gives 7 helpers`, () => {
    assertCommandTextGivesTheHelperCount("7", 7);
});
test(`test_command text "" gives 4 helpers`, () => {
    assertCommandTextGivesTheHelperCount("", 4);
});
test(`test_command text "\\n" gives 4 helpers`, () => {
    assertCommandTextGivesTheHelperCount("\n", 4);
});
test(`test_parse command text "7" gives the helper count 7`, () => {
    assert.deepEqual(parseCommandText("7"), { helperCount: 7 });
});
test(`test_parse command text "" gives the helper count 4`, () => {
    assert.deepEqual(parseCommandText(""), { helperCount: 4 });
});
// test(`test_command text "3 5 extra words\\n" gives 3 helpers`, () => {
//     assertCommandTextGivesTheMaxHelpers("3 5 extra words\n", 3);
// });

test(`test_command text "0" throws`, () => {
    assertCommandTextThrowsForTheNumberOfHelpers("0");
});
test(`test_command text "-1" throws`, () => {
    assertCommandTextThrowsForTheNumberOfHelpers("-1");
});
test(`test_command text "2.5" throws`, () => {
    assertCommandTextThrowsForTheNumberOfHelpers("2.5");
});
test(`test_command text "abc" throws`, () => {
    assertCommandTextThrowsForTheNumberOfHelpers("abc");
});
