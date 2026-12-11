import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { readRemovalRecords, removeLeadingDash, removeMarkedLinesFromFile, validateRemovalRecordMatchesLine } from "./prunePapercuts.ts";
import { createTempFiles } from "./prunePapercutsTestHelpers.ts";

test("removes only the marked lines", () => {
    // Scenario: four lines, a prune file marks lines 2 and 4; only those leave.
    const { pruneJsonPath, papercutsPath } = createTempFiles(
        ["- keep one", "- drop two", "- keep three", "- drop four"],
        [
            { line: 2, textStart: "- drop two", reason: "gone", proof: "x" },
            { line: 4, textStart: "- drop four", reason: "gone", proof: "x" },
        ],
    );
    // Step: run the script function.
    removeMarkedLinesFromFile(pruneJsonPath, papercutsPath);
    // Step: the file holds only the two unmarked lines.
    assert.equal(readFileSync(papercutsPath, "utf8"), "- keep one\n- keep three\n");
});

test("matches when only one side has the leading dash", () => {
    // Scenario: only one side has the leading dash.  Step: record without dash, line with dash.
    const withoutDash = { line: 1, textStart: "alpha", reason: "gone", proof: "x" };
    validateRemovalRecordMatchesLine(withoutDash, ["- alpha beta"]);
    // Step: check a record with the dash against a line without the dash.
    const withDash = { line: 1, textStart: "- alpha", reason: "gone", proof: "x" };
    validateRemovalRecordMatchesLine(withDash, ["alpha beta"]);
    // Step: the helper removes exactly one leading dash.
    assert.equal(removeLeadingDash("- - alpha"), "- alpha");
});

test("throws on start-text mismatch and leaves the file unchanged", () => {
    // Scenario: one record matches and one record does not match.  Step: make the files.
    const originalLines = ["- keep one", "- drop two", "- keep three"];
    const { pruneJsonPath, papercutsPath } = createTempFiles(
        originalLines,
        [
            { line: 2, textStart: "- drop two", reason: "gone", proof: "x" },
            { line: 3, textStart: "- different words", reason: "gone", proof: "x" },
        ],
    );
    // Step: the run throws and the message names line 3.
    assert.throws(removeMarkedLinesFromFile.bind(null, pruneJsonPath, papercutsPath), /line 3/);
    // Step: the file is unchanged.
    assert.equal(readFileSync(papercutsPath, "utf8"), originalLines.join("\n") + "\n");
});

test("throws on a line number past the end", () => {
    // Scenario: a record points at line 5 of a two-line file.  Step: make the files.
    const { pruneJsonPath, papercutsPath } = createTempFiles(
        ["- one", "- two"],
        [{ line: 5, textStart: "- one", reason: "gone", proof: "x" }],
    );
    // Step: the run throws and the message names line 5.
    assert.throws(removeMarkedLinesFromFile.bind(null, pruneJsonPath, papercutsPath), /line 5/);
    // Step: the file is unchanged.
    assert.equal(readFileSync(papercutsPath, "utf8"), "- one\n- two\n");
});

test("throws on a duplicate line number", () => {
    // Scenario: two records share line 2.  Step: make the files.
    const { pruneJsonPath, papercutsPath } = createTempFiles(
        ["- one", "- two", "- three"],
        [
            { line: 2, textStart: "- two", reason: "gone", proof: "x" },
            { line: 2, textStart: "- two", reason: "replaced", proof: "y" },
        ],
    );
    // Step: the run throws and the message names line 2.
    assert.throws(removeMarkedLinesFromFile.bind(null, pruneJsonPath, papercutsPath), /line 2/);
    // Step: the file is unchanged.
    assert.equal(readFileSync(papercutsPath, "utf8"), "- one\n- two\n- three\n");
});

test("skips the end marker", () => {
    // Scenario: the prune file ends with an end marker.  Step: make a file with one record and the marker.
    const { pruneJsonPath } = createTempFiles(
        ["- one"],
        [{ line: 1, textStart: "- one", reason: "gone", proof: "x" }, { end: true }],
    );
    // Step: read the records.
    const records = readRemovalRecords(pruneJsonPath);
    // Step: only the record with a line number comes back.
    assert.equal(records.length, 1);
    assert.equal(records[0].line, 1);
});
