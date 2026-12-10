// The check command of a fix prompt reads the debt of the files of its helper.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { collectFixFacts, type FixFacts } from "./buildFixPrompt.ts";
import { formatExportedValuePrompt } from "./formatExportedValuePrompt.ts";
import { formatFixPrompt } from "./formatFixPrompt.ts";
import { getDebtCheckCommand } from "./formatDebtCheck.ts";

function createFolder(files: Record<string, string>): string {
    const folder = realpathSync(mkdtempSync(`${tmpdir()}/debt check-`));
    spawnSync("git", ["init", "-q"], { cwd: folder });
    for (const [name, text] of Object.entries(files))
        writeFileSync(`${folder}/${name}`, text);
    return folder;
}

function collectFactsOfA(folder: string): FixFacts {
    const detail = { eslintLines: [], eslintMessages: [], longCommentLines: [], lineCount: 1, missingTest: false };
    return collectFixFacts(`${folder}/a.ts`, folder, detail, undefined, []);
}

// A helper can run the command from any folder, so the test starts it from an unrelated one.
function executeCommand(command: string): SpawnSyncReturns<string> {
    return spawnSync("sh", ["-c", command], { cwd: createFolder({}), encoding: "utf8" });
}

function assertTheCommandReportsTheDebtOfTheSourceFile(): void {
    // The source file has a function name without a verb.
    const folder = createFolder({ "a.ts": "export function thing(): void {}\n" });
    const run = executeCommand(collectFactsOfA(folder).checkCommand);
    // The check finds it.
    assert.equal(run.status, 1);
    assert.match(run.stdout, /a\.ts/);
}

function assertTheCommandOfACleanFileExitsZero(): void {
    // The source file has no debt and no test file.
    const folder = createFolder({ "a.ts": "export function getOne(): number {\n    return 1;\n}\n" });
    // The check names no missing file.
    assert.equal(executeCommand(collectFactsOfA(folder).checkCommand).status, 0);
}

function assertTheCommandReportsTheDebtOfTheTestFile(): void {
    // Only the test file has debt.
    const folder = createFolder({ "a.ts": "export function getOne(): number {\n    return 1;\n}\n", "a.test.ts": "function thing(): void {}\n" });
    const run = executeCommand(collectFactsOfA(folder).checkCommand);
    // The check finds it.
    assert.match(run.stdout, /a\.test\.ts/);
}

function assertTheCommandLeavesTheFileUnchanged(): void {
    // The file has a fault that eslint can repair by itself.
    const source = "export function getOne(): number {\n    var one = 1;\n    return one;\n}\n";
    const folder = createFolder({ "a.ts": source });
    executeCommand(collectFactsOfA(folder).checkCommand);
    // The check only reads.
    assert.equal(readFileSync(`${folder}/a.ts`, "utf8"), source);
}

function assertTheValuePromptHoldsTheCommandOfAllItsFiles(): void {
    // A job with a source file and one importer.
    const job = { sourcePath: "/p/a.ts", valueNames: ["VALUE"], messages: [], fileSet: ["/p/a.ts", "/p/b.ts"] };
    // The prompt holds one command for both files.
    assert.ok(formatExportedValuePrompt(job, []).includes(getDebtCheckCommand(job.fileSet)));
}

function assertTheFixPromptHoldsTheCheckCommandOfItsFacts(): void {
    // The facts of a file with no debt.
    const facts = collectFactsOfA(createFolder({ "a.ts": "x\n" }));
    // The prompt gives the helper the command.
    assert.ok(formatFixPrompt(facts).includes(facts.checkCommand));
}

function listSentencesOfDebtCheck(prompt: string, checkCommand: string): string {
    return prompt.split("## Debt check")[1].replace(checkCommand, "");
}

function assertTheValuePromptNamesItsSourceFileOutsideTheCommand(): void {
    // A job with a source file and one importer.
    const job = { sourcePath: "/p/a.ts", valueNames: ["VALUE"], messages: [], fileSet: ["/p/a.ts", "/p/b.ts"] };
    // The sentences of the check name the source file.
    assert.ok(listSentencesOfDebtCheck(formatExportedValuePrompt(job, []), getDebtCheckCommand(job.fileSet)).includes("/p/a.ts"));
}

function assertTheValuePromptWithoutImportersNamesItsSourceFile(): void {
    // A job with a source file and no importer.
    const job = { sourcePath: "/p/a.ts", valueNames: ["VALUE"], messages: [], fileSet: ["/p/a.ts"] };
    // The sentences of the check name the source file.
    assert.ok(listSentencesOfDebtCheck(formatExportedValuePrompt(job, []), getDebtCheckCommand(job.fileSet)).includes("/p/a.ts"));
}

function assertTheFixPromptNamesItsSourceFileOutsideTheCommand(): void {
    // A source file with a test file.
    const folder = createFolder({ "a.ts": "x\n", "a.test.ts": "x\n" });
    const facts = collectFactsOfA(folder);
    // The sentences of the check name the source file.
    assert.ok(listSentencesOfDebtCheck(formatFixPrompt(facts), facts.checkCommand).includes(facts.sourcePath));
}

function assertTheFixPromptOfAFileWithNoTestFileNamesItsSourceFile(): void {
    // A source file with no test file.
    const facts = collectFactsOfA(createFolder({ "a.ts": "x\n" }));
    // The sentences of the check name the source file.
    assert.ok(listSentencesOfDebtCheck(formatFixPrompt(facts), facts.checkCommand).includes(facts.sourcePath));
}

function assertEachFixPromptOfSeveralFilesNamesOnlyItsOwnSourceFile(): void {
    // Two source files of one helper.
    const folder = createFolder({ "a.ts": "x\n", "b.ts": "x\n" });
    const detail = { eslintLines: [], eslintMessages: [], longCommentLines: [], lineCount: 1, missingTest: false };
    const factsOfA = collectFixFacts(`${folder}/a.ts`, folder, detail, undefined, []);
    const factsOfB = collectFixFacts(`${folder}/b.ts`, folder, detail, undefined, []);
    // The sentences of the check of the prompt for b.ts name b.ts and not a.ts.
    const sentences = listSentencesOfDebtCheck(formatFixPrompt(factsOfB), factsOfB.checkCommand);
    assert.ok(sentences.includes(factsOfB.sourcePath));
    assert.ok(!sentences.includes(factsOfA.sourcePath));
}

function assertTheFixPromptOfATestFileNamesTheTestFile(): void {
    // A test file is the file of the prompt.
    const folder = createFolder({ "a.test.ts": "x\n" });
    const detail = { eslintLines: [], eslintMessages: [], longCommentLines: [], lineCount: 1, missingTest: false };
    const facts = collectFixFacts(`${folder}/a.test.ts`, folder, detail, undefined, []);
    // The sentences of the check name the test file.
    assert.ok(listSentencesOfDebtCheck(formatFixPrompt(facts), facts.checkCommand).includes(facts.sourcePath));
}

function main(): void {
    test("test_the_value_prompt_names_its_source_file_outside_the_command", assertTheValuePromptNamesItsSourceFileOutsideTheCommand);
    test("test_the_value_prompt_without_importers_names_its_source_file", assertTheValuePromptWithoutImportersNamesItsSourceFile);
    test("test_the_fix_prompt_names_its_source_file_outside_the_command", assertTheFixPromptNamesItsSourceFileOutsideTheCommand);
    test("test_the_fix_prompt_of_a_file_with_no_test_file_names_its_source_file", assertTheFixPromptOfAFileWithNoTestFileNamesItsSourceFile);
    test("test_each_fix_prompt_of_several_files_names_only_its_own_source_file", assertEachFixPromptOfSeveralFilesNamesOnlyItsOwnSourceFile);
    test("test_the_fix_prompt_of_a_test_file_names_the_test_file", assertTheFixPromptOfATestFileNamesTheTestFile);
    test("test_the_fix_prompt_holds_the_check_command_of_its_facts", assertTheFixPromptHoldsTheCheckCommandOfItsFacts);
    test("test_the_check_command_reports_the_debt_of_the_source_file", assertTheCommandReportsTheDebtOfTheSourceFile);
    test("test_the_check_command_of_a_clean_file_exits_zero", assertTheCommandOfACleanFileExitsZero);
    test("test_the_check_command_reports_the_debt_of_the_test_file", assertTheCommandReportsTheDebtOfTheTestFile);
    test("test_the_check_command_leaves_the_file_unchanged", assertTheCommandLeavesTheFileUnchanged);
    test("test_the_value_prompt_holds_the_check_command_of_all_its_files", assertTheValuePromptHoldsTheCommandOfAllItsFiles);
}

if (import.meta.main) {
    main();
}
