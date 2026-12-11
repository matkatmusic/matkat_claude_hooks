// listUnreportedSkippedFiles gives each given-up long file one time.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildLapState } from "./lapTestHelper.ts";
import { listUnreportedSkippedFiles } from "./longFileLists.ts";

function assertAReportedFileIsNotListedAgain(): void {
    // a.ts had its split try and its line, page.html has no line yet
    const state = buildLapState({ triedSplitFiles: ["a.ts"], reportedSplitFiles: ["a.ts"] });
    assert.deepEqual(listUnreportedSkippedFiles(["a.ts", "page.html", "b.ts"], state), ["page.html"]);
}

test("test_a_reported_file_is_not_listed_again", assertAReportedFileIsNotListedAgain);
