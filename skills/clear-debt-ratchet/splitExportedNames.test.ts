// A flagged exported function keeps no ban, however the file writes the export.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { collectFixFacts, type FixFacts } from "./buildFixPrompt.ts";
import { collectSourceFacts } from "./writePromptFiles.ts";

function createRepo(): string {
    const repo = realpathSync(mkdtempSync(`${tmpdir()}/export names-`));
    spawnSync("git", ["init", "-q"], { cwd: repo });
    return repo;
}

// The facts of a real a.ts whose debt flags one name, with no rename entry in the log.
function collectFactsOfFlaggedSource(source: string, flaggedName: string): FixFacts {
    const repo = createRepo();
    writeFileSync(`${repo}/a.ts`, source);
    const nameStart = source.search(new RegExp(`\\b${flaggedName}\\b`));
    const lines = source.slice(0, nameStart).split("\n");
    const line = lines.length;
    const column = lines[line - 1].length + 1;
    const eslintMessages = [{ line, column, message: "Function names need a verb from FUNCTION_VERBS." }];
    const detail = { eslintLines: [line], eslintMessages, longCommentLines: [], lineCount: lines.length, missingTest: false };
    const log = { files: {}, total: 1, fileDebtCounts: {}, details: { "a.ts": detail } };
    const sourceFacts = collectSourceFacts(repo, log, ["a.ts"]).get(`${repo}/a.ts`);
    return collectFixFacts(`${repo}/a.ts`, repo, detail, sourceFacts, []);
}

function assertAFlaggedAliasedExportIsNotInTheBanList(): void {
    // The debt flags the declared name of a function that is exported under a second name.
    const facts = collectFactsOfFlaggedSource("function thing() {}\nexport { thing as getThing };\n", "thing");
    // The second name is not banned.
    assert.deepEqual(facts.exportedNames, []);
}

function assertAFlaggedAliasedExportIsInTheRenameList(): void {
    // The same file.
    const facts = collectFactsOfFlaggedSource("function thing() {}\nexport { thing as getThing };\n", "thing");
    // The declared name needs a new name.
    assert.deepEqual(facts.exportedFunctionsToName, ["thing"]);
}

function assertAFlaggedDefaultExportByNameIsNotInTheBanList(): void {
    // The debt flags a function that is the default export by its name.
    const facts = collectFactsOfFlaggedSource("function thing() {}\nexport default thing;\n", "thing");
    // The word "default" is not banned.
    assert.deepEqual(facts.exportedNames, []);
}

function assertAFlaggedMethodOfAnExportedClassIsNotInTheBanList(): void {
    // The debt flags a method of an exported class.
    const facts = collectFactsOfFlaggedSource("export class Runner {\n    thing() {}\n}\n", "thing");
    // The method is not banned.
    assert.deepEqual(facts.exportedNames, []);
}

function assertAFlaggedMethodOfAnExportedClassIsInTheRenameList(): void {
    // The same class.
    const facts = collectFactsOfFlaggedSource("export class Runner {\n    thing() {}\n}\n", "thing");
    // The method needs a new name.
    assert.deepEqual(facts.exportedFunctionsToName, ["thing"]);
}

function assertAnUnflaggedExportStaysInTheBanList(): void {
    // The debt flags a function that is not exported.
    const facts = collectFactsOfFlaggedSource("function thing() {}\nexport function getKept() {}\n", "thing");
    // The export with no debt stays banned, and no export needs a new name.
    assert.deepEqual(facts.exportedNames, ["getKept"]);
    assert.deepEqual(facts.exportedFunctionsToName, []);
}

function assertAVerbMessagePastTheEndOfTheFileAsksForANewReport(): void {
    // The debt log is old: its message points at a line that the file does not have.
    const repo = createRepo();
    writeFileSync(`${repo}/a.ts`, "x\n");
    const eslintMessages = [{ line: 9, column: 1, message: "Function names need a verb from FUNCTION_VERBS." }];
    const detail = { eslintLines: [9], eslintMessages, longCommentLines: [], lineCount: 1, missingTest: false };
    // The error tells the reader to make a new report.
    assert.throws(collectFixFacts.bind(null, `${repo}/a.ts`, repo, detail, undefined, []), /debtRatchetReport/);
}

function main(): void {
    test("test_a_flagged_aliased_export_is_not_in_the_ban_list", assertAFlaggedAliasedExportIsNotInTheBanList);
    test("test_a_flagged_aliased_export_is_in_the_rename_list", assertAFlaggedAliasedExportIsInTheRenameList);
    test("test_a_flagged_default_export_by_name_is_not_in_the_ban_list", assertAFlaggedDefaultExportByNameIsNotInTheBanList);
    test("test_a_flagged_method_of_an_exported_class_is_not_in_the_ban_list", assertAFlaggedMethodOfAnExportedClassIsNotInTheBanList);
    test("test_a_flagged_method_of_an_exported_class_is_in_the_rename_list", assertAFlaggedMethodOfAnExportedClassIsInTheRenameList);
    test("test_an_unflagged_export_stays_in_the_ban_list", assertAnUnflaggedExportStaysInTheBanList);
    test("test_a_verb_message_past_the_end_of_the_file_asks_for_a_new_report", assertAVerbMessagePastTheEndOfTheFileAsksForANewReport);
}

if (import.meta.main) {
    main();
}
