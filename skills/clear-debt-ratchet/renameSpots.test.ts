// writeRenamedFiles writes the new name into every rename spot and returns the count of changed files.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import type ts from "typescript";
import { writeRenamedFiles } from "./renameSpots.ts";
import { loadSourceProgram } from "./sourceFacts.ts";

function createFolderWithFiles(files: Record<string, string>): Record<string, string> {
    const folder = realpathSync(mkdtempSync(`${tmpdir()}/rename spots-`));
    const filePaths: Record<string, string> = {};
    for (const [name, text] of Object.entries(files)) {
        filePaths[name] = `${folder}/${name}`;
        writeFileSync(filePaths[name], text);
    }
    return filePaths;
}

// One spot for the nth time that the word appears in the file text.
function createSpotAtOccurrence(filePath: string, word: string, occurrence: number): ts.RenameLocation {
    const text = readFileSync(filePath, "utf8");
    let start = -1;
    for (let found = 0; found <= occurrence; found++)
        start = text.indexOf(word, start + 1);
    return { fileName: filePath, textSpan: { start, length: word.length } };
}

function assertReplacesTheNameAtOneSpotAndReturnsOne(): void {
    // A file uses the old name once.
    const filePaths = createFolderWithFiles({ "a.ts": "export const first = getValue;\n" });
    const { typescript, program } = loadSourceProgram(Object.values(filePaths));
    // The function runs with one spot at that use.
    const spots = [createSpotAtOccurrence(filePaths["a.ts"], "getValue", 0)];
    const changedFileCount = writeRenamedFiles(typescript, program, spots, "getValue", "readValue");
    // The file holds the new name and the count is 1.
    assert.equal(readFileSync(filePaths["a.ts"], "utf8"), "export const first = readValue;\n");
    assert.equal(changedFileCount, 1);
}
test("test_writeRenamedFiles_replaces_the_name_at_one_spot_and_returns_one", assertReplacesTheNameAtOneSpotAndReturnsOne);

function assertReplacesTwoSpotsOfOneFileWithALongerName(): void {
    // A file uses the old name twice.
    const filePaths = createFolderWithFiles({ "a.ts": "const first = getValue;\nconst second = getValue;\n" });
    const { typescript, program } = loadSourceProgram(Object.values(filePaths));
    // The function runs with both spots, the earlier spot first, and a new name that is longer.
    const spots = [createSpotAtOccurrence(filePaths["a.ts"], "getValue", 0), createSpotAtOccurrence(filePaths["a.ts"], "getValue", 1)];
    const changedFileCount = writeRenamedFiles(typescript, program, spots, "getValue", "readTheValue");
    // Both uses hold the new name and the count is 1.
    assert.equal(readFileSync(filePaths["a.ts"], "utf8"), "const first = readTheValue;\nconst second = readTheValue;\n");
    assert.equal(changedFileCount, 1);
}
test("test_writeRenamedFiles_replaces_two_spots_of_one_file_with_a_longer_name", assertReplacesTwoSpotsOfOneFileWithALongerName);

function assertReplacesTwoSpotsOfOneFileWithAShorterName(): void {
    // A file uses the old name twice.
    const filePaths = createFolderWithFiles({ "a.ts": "const first = getValue;\nconst second = getValue;\n" });
    const { typescript, program } = loadSourceProgram(Object.values(filePaths));
    // The function runs with both spots, the later spot first, and a new name that is shorter.
    const spots = [createSpotAtOccurrence(filePaths["a.ts"], "getValue", 1), createSpotAtOccurrence(filePaths["a.ts"], "getValue", 0)];
    const changedFileCount = writeRenamedFiles(typescript, program, spots, "getValue", "read");
    // Both uses hold the new name and the count is 1.
    assert.equal(readFileSync(filePaths["a.ts"], "utf8"), "const first = read;\nconst second = read;\n");
    assert.equal(changedFileCount, 1);
}
test("test_writeRenamedFiles_replaces_two_spots_of_one_file_with_a_shorter_name", assertReplacesTwoSpotsOfOneFileWithAShorterName);

function assertCountsEachChangedFileOnce(): void {
    // Two files use the old name.
    const filePaths = createFolderWithFiles({ "a.ts": "export const first = getValue;\n", "b.ts": "export const second = getValue;\n" });
    const { typescript, program } = loadSourceProgram(Object.values(filePaths));
    // The function runs with one spot in each file.
    const spots = [createSpotAtOccurrence(filePaths["a.ts"], "getValue", 0), createSpotAtOccurrence(filePaths["b.ts"], "getValue", 0)];
    const changedFileCount = writeRenamedFiles(typescript, program, spots, "getValue", "readValue");
    // Both files hold the new name and the count is 2.
    assert.equal(readFileSync(filePaths["a.ts"], "utf8"), "export const first = readValue;\n");
    assert.equal(readFileSync(filePaths["b.ts"], "utf8"), "export const second = readValue;\n");
    assert.equal(changedFileCount, 2);
}
test("test_writeRenamedFiles_counts_each_changed_file_once", assertCountsEachChangedFileOnce);

function assertLeavesAFileWithoutSpotsUnchanged(): void {
    // Two files use the old name, and only one file has a spot.
    const filePaths = createFolderWithFiles({ "a.ts": "export const first = getValue;\n", "b.ts": "export const second = getValue;\n" });
    const { typescript, program } = loadSourceProgram(Object.values(filePaths));
    // The function runs with a spot in the first file only.
    const spots = [createSpotAtOccurrence(filePaths["a.ts"], "getValue", 0)];
    const changedFileCount = writeRenamedFiles(typescript, program, spots, "getValue", "readValue");
    // The second file keeps the old name and the count is 1.
    assert.equal(readFileSync(filePaths["b.ts"], "utf8"), "export const second = getValue;\n");
    assert.equal(changedFileCount, 1);
}
test("test_writeRenamedFiles_leaves_a_file_without_spots_unchanged", assertLeavesAFileWithoutSpotsUnchanged);

function assertReturnsZeroAndChangesNothingWhenThereAreNoSpots(): void {
    // A file uses the old name.
    const filePaths = createFolderWithFiles({ "a.ts": "export const first = getValue;\n" });
    const { typescript, program } = loadSourceProgram(Object.values(filePaths));
    // The function runs with an empty list of spots.
    const changedFileCount = writeRenamedFiles(typescript, program, [], "getValue", "readValue");
    // The file keeps the old name and the count is 0.
    assert.equal(readFileSync(filePaths["a.ts"], "utf8"), "export const first = getValue;\n");
    assert.equal(changedFileCount, 0);
}
test("test_writeRenamedFiles_returns_zero_and_changes_nothing_when_there_are_no_spots", assertReturnsZeroAndChangesNothingWhenThereAreNoSpots);

function assertKeepsTheKeyOfAShorthandProperty(): void {
    // A file has a shorthand property that uses the old name as key and value.
    const filePaths = createFolderWithFiles({ "a.ts": "const getValue = 1;\nexport const tools = { getValue };\n" });
    const { typescript, program } = loadSourceProgram(Object.values(filePaths));
    // The function runs with a spot on the shorthand property only.
    const spots = [createSpotAtOccurrence(filePaths["a.ts"], "getValue", 1)];
    writeRenamedFiles(typescript, program, spots, "getValue", "readValue");
    // The key keeps the old name and the value gets the new name.
    assert.equal(readFileSync(filePaths["a.ts"], "utf8"), "const getValue = 1;\nexport const tools = { getValue: readValue };\n");
}
test("test_writeRenamedFiles_keeps_the_key_of_a_shorthand_property", assertKeepsTheKeyOfAShorthandProperty);

function assertReplacesANameAtTheStartOfAFile(): void {
    // A file starts with the old name.
    const filePaths = createFolderWithFiles({ "a.ts": "getValue();\n" });
    const { typescript, program } = loadSourceProgram(Object.values(filePaths));
    // The function runs with a spot at position 0.
    const spots = [createSpotAtOccurrence(filePaths["a.ts"], "getValue", 0)];
    writeRenamedFiles(typescript, program, spots, "getValue", "readValue");
    // The file starts with the new name.
    assert.equal(readFileSync(filePaths["a.ts"], "utf8"), "readValue();\n");
}
test("test_writeRenamedFiles_replaces_a_name_at_the_start_of_a_file", assertReplacesANameAtTheStartOfAFile);

function assertDoesNotChangeTheSpotListOrder(): void {
    // A file uses the old name twice, and the spots are in the earlier first order.
    const filePaths = createFolderWithFiles({ "a.ts": "getValue();\ngetValue();\n" });
    const { typescript, program } = loadSourceProgram(Object.values(filePaths));
    const spots = [createSpotAtOccurrence(filePaths["a.ts"], "getValue", 0), createSpotAtOccurrence(filePaths["a.ts"], "getValue", 1)];
    const startsBefore: number[] = [];
    for (const spot of spots)
        startsBefore.push(spot.textSpan.start);
    // The function runs.
    writeRenamedFiles(typescript, program, spots, "getValue", "readValue");
    // The spot list keeps its order.
    const startsAfter: number[] = [];
    for (const spot of spots)
        startsAfter.push(spot.textSpan.start);
    assert.deepEqual(startsAfter, startsBefore);
}
test("test_writeRenamedFiles_does_not_change_the_spot_list_order", assertDoesNotChangeTheSpotListOrder);
