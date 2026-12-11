import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
    addAll,
    createProject,
    createSmallAddition,
    getJournalFolder,
    listDates,
    listJournalFileNames,
    readWeekDiagram,
    readWeekJournal,
    writeInput,
} from "./weekFileTestHelpers.ts";

// function test_createProjectMakesAnExistingFolder(): void {
//     // make a project
//     const projectRoot = createProject();
//     // the folder exists
//     assert.equal(existsSync(projectRoot), true);
// }

// function test_createProjectMakesADifferentFolderEachCall(): void {
//     // make two projects
//     const first = createProject();
//     const second = createProject();
//     // the folders differ
//     assert.notEqual(first, second);
// }

// function test_getJournalFolderJoinsTheProjectRootWithTheJournalPath(): void {
//     // ask for the journal folder of a project
//     const folder = getJournalFolder("/work/p");
//     // the folder is under .claude_hooks/journal
//     assert.equal(folder, "/work/p/.claude_hooks/journal");
// }

// function test_writeInputWritesTheAdditionAsJson(): void {
//     // write an addition into a project
//     const projectRoot = createProject();
//     const addition = createSmallAddition("2030-01-01", "a", "09:00", 1);
//     const inputFile = writeInput(projectRoot, addition, "input.json");
//     // the file holds the addition as JSON
//     assert.deepEqual(JSON.parse(readFileSync(inputFile, "utf8")), addition);
// }

// function test_writeInputReturnsThePathInsideTheProject(): void {
//     // write an input file with a chosen name
//     const projectRoot = createProject();
//     const inputFile = writeInput(projectRoot, {}, "named.json");
//     // the returned path is the project folder plus the name
//     assert.equal(inputFile, join(projectRoot, "named.json"));
// }

// function test_addAllWithNoAdditionsWritesNoJournalFiles(): void {
//     // add an empty list to a project
//     const projectRoot = createProject();
//     addAll(projectRoot, []);
//     // the journal folder has no files
//     assert.equal(existsSync(getJournalFolder(projectRoot)), false);
// }

// function test_addAllWritesTheWeekFilesForTheAdditions(): void {
//     // add one addition to a project
//     const projectRoot = createProject();
//     addAll(projectRoot, [createSmallAddition("2030-01-01", "a", "09:00", 1)]);
//     // the first week file pair exists
//     assert.deepEqual(listJournalFileNames(projectRoot), ["journal-2029-12-31-1.json", "journal-2029-12-31-1.mmd"]);
// }

// function test_readWeekJournalReturnsTheSessionsOfTheWeekFile(): void {
//     // add two additions on two days
//     const projectRoot = createProject();
//     addAll(projectRoot, [createSmallAddition("2030-01-01", "a", "09:00", 1), createSmallAddition("2030-01-02", "b", "10:00", 2)]);
//     // the journal of week file 1 holds both days
//     assert.deepEqual(listDates(readWeekJournal(projectRoot, 1).days), ["2030-01-01", "2030-01-02"]);
// }

// function test_readWeekJournalThrowsForAMissingWeekFile(): void {
//     // add one addition: only week file 1 exists
//     const projectRoot = createProject();
//     addAll(projectRoot, [createSmallAddition("2030-01-01", "a", "09:00", 1)]);
//     // reading week file 7 throws
//     assert.throws(readWeekJournal.bind(null, projectRoot, 7));
// }

// function test_readWeekDiagramReturnsTheDiagramText(): void {
//     // add one addition
//     const projectRoot = createProject();
//     addAll(projectRoot, [createSmallAddition("2030-01-01", "a", "09:00", 1)]);
//     // the diagram text holds the entry sentence
//     assert.equal(readWeekDiagram(projectRoot, 1).includes("Entry 1."), true);
// }

// function test_readWeekDiagramThrowsForAMissingWeekFile(): void {
//     // add one addition: only week file 1 exists
//     const projectRoot = createProject();
//     addAll(projectRoot, [createSmallAddition("2030-01-01", "a", "09:00", 1)]);
//     // reading the diagram of week file 7 throws
//     assert.throws(readWeekDiagram.bind(null, projectRoot, 7));
// }

// test("createProject makes an existing folder", test_createProjectMakesAnExistingFolder);
// test("createProject makes a different folder each call", test_createProjectMakesADifferentFolderEachCall);
// test("getJournalFolder joins the project root with the journal path", test_getJournalFolderJoinsTheProjectRootWithTheJournalPath);
// test("writeInput writes the addition as JSON", test_writeInputWritesTheAdditionAsJson);
// test("writeInput returns the path inside the project", test_writeInputReturnsThePathInsideTheProject);
// test("addAll with no additions writes no journal files", test_addAllWithNoAdditionsWritesNoJournalFiles);
// test("addAll writes the week files for the additions", test_addAllWritesTheWeekFilesForTheAdditions);
// test("readWeekJournal returns the sessions of the week file", test_readWeekJournalReturnsTheSessionsOfTheWeekFile);
// test("readWeekJournal throws for a missing week file", test_readWeekJournalThrowsForAMissingWeekFile);
// test("readWeekDiagram returns the diagram text", test_readWeekDiagramReturnsTheDiagramText);
// test("readWeekDiagram throws for a missing week file", test_readWeekDiagramThrowsForAMissingWeekFile);
