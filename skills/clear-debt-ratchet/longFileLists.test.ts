/* Turned off: S_TURN_OFF_OLD turned off the code that this file tests.
// listUnreportedSkippedFiles gives each given-up long file one time.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildLapState } from "./lapTestHelper.ts";
import { listUnreportedSkippedFiles } from "./longFileLists.ts";

test("test_a_reported_file_is_not_listed_again", () => {
    // a.ts had its split try and its line, page.html has no line yet
    const state = buildLapState({ triedSplitFiles: ["a.ts"], reportedSplitFiles: ["a.ts"] });
    assert.deepEqual(listUnreportedSkippedFiles(["a.ts", "page.html", "b.ts"], state), ["page.html"]);
});
*/
