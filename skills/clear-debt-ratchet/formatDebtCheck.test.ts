// The check command of a fix prompt reads the debt of the files of its helper.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { applyReflowToFile } from "../../comment-length-limiter/reflowComments.ts";
import { computeDebtForFiles } from "../../debt-ratchet/debtComputeBatchPart2.ts";
import { collectFixFacts } from "./buildFixPrompt.ts";
import { DebtKind } from "./debtKinds.ts";
import { formatExportedValuePrompt } from "./formatExportedValuePrompt.ts";
import { formatFixPrompt } from "./formatFixPromptPart2.ts";
import { getDebtCheckCommand } from "./formatDebtCheck.ts";
import { collectFactsOfA, createFolder, executeCommand, listSentencesOfDebtCheck } from "./formatDebtCheckTestHelpers.ts";

test("test_the_value_prompt_names_its_source_file_outside_the_command", () => {
    // A job with a source file and one importer.
    const job = { sourcePath: "/p/a.ts", valueNames: ["VALUE"], messages: [], fileSet: ["/p/a.ts", "/p/b.ts"] };
    // The sentences of the check name the source file.
    assert.ok(listSentencesOfDebtCheck(formatExportedValuePrompt(job, []), getDebtCheckCommand(job.fileSet, DebtKind.GlobalVariable)).includes("/p/a.ts"));
});

test("test_the_value_prompt_without_importers_names_its_source_file", () => {
    // A job with a source file and no importer.
    const job = { sourcePath: "/p/a.ts", valueNames: ["VALUE"], messages: [], fileSet: ["/p/a.ts"] };
    // The sentences of the check name the source file.
    assert.ok(listSentencesOfDebtCheck(formatExportedValuePrompt(job, []), getDebtCheckCommand(job.fileSet, DebtKind.GlobalVariable)).includes("/p/a.ts"));
});

test("test_the_fix_prompt_names_its_source_file_outside_the_command", () => {
    // A source file with a test file.
    const folder = createFolder({ "a.ts": "x\n", "a.test.ts": "x\n" });
    const facts = collectFactsOfA(folder);
    // The sentences of the check name the source file.
    assert.ok(listSentencesOfDebtCheck(formatFixPrompt(facts), facts.checkCommand).includes(facts.sourcePath));
});

test("test_the_fix_prompt_of_a_file_with_no_test_file_names_its_source_file", () => {
    // A source file with no test file.
    const facts = collectFactsOfA(createFolder({ "a.ts": "x\n" }));
    // The sentences of the check name the source file.
    assert.ok(listSentencesOfDebtCheck(formatFixPrompt(facts), facts.checkCommand).includes(facts.sourcePath));
});

test("test_each_fix_prompt_of_several_files_names_only_its_own_source_file", () => {
    // Two source files of one helper.
    const folder = createFolder({ "a.ts": "x\n", "b.ts": "x\n" });
    const detail = { eslintLines: [], eslintMessages: [], longCommentLines: [], lineCount: 1, missingTest: false };
    const factsOfA = collectFixFacts(`${folder}/a.ts`, folder, detail, undefined, []);
    const factsOfB = collectFixFacts(`${folder}/b.ts`, folder, detail, undefined, []);
    // The sentences of the check of the prompt for b.ts name b.ts and not a.ts.
    const sentences = listSentencesOfDebtCheck(formatFixPrompt(factsOfB), factsOfB.checkCommand);
    assert.ok(sentences.includes(factsOfB.sourcePath));
    assert.ok(!sentences.includes(factsOfA.sourcePath));
});

test("test_the_fix_prompt_of_a_test_file_names_the_test_file", () => {
    // A test file is the file of the prompt.
    const folder = createFolder({ "a.test.ts": "x\n" });
    const detail = { eslintLines: [], eslintMessages: [], longCommentLines: [], lineCount: 1, missingTest: false };
    const facts = collectFixFacts(`${folder}/a.test.ts`, folder, detail, undefined, []);
    // The sentences of the check name the test file.
    assert.ok(listSentencesOfDebtCheck(formatFixPrompt(facts), facts.checkCommand).includes(facts.sourcePath));
});

test("test_the_fix_prompt_holds_the_check_command_of_its_facts", () => {
    // The facts of a file with no debt.
    const facts = collectFactsOfA(createFolder({ "a.ts": "x\n" }));
    // The prompt gives the helper the command.
    assert.ok(formatFixPrompt(facts).includes(facts.checkCommand));
});

test("test_the_check_command_reports_the_debt_of_the_source_file", () => {
    // The source file has a function name without a verb.
    const folder = createFolder({ "a.ts": "export function thing(): void {}\n" });
    const run = executeCommand(collectFactsOfA(folder).checkCommand);
    // The check finds it.
    assert.equal(run.status, 1);
    assert.match(run.stdout, /a\.ts/);
});

test("test_the_check_command_of_a_clean_file_exits_zero", () => {
    // The source file has no debt and no test file.
    const folder = createFolder({ "a.ts": "export function getOne(): number {\n    return 1;\n}\n" });
    // The check names no missing file.
    assert.equal(executeCommand(collectFactsOfA(folder).checkCommand).status, 0);
});

test("test_the_check_command_reports_the_debt_of_the_test_file", { timeout: 20000 }, () => {
    // Only the test file has debt.
    const folder = createFolder({ "a.ts": "export function getOne(): number {\n    return 1;\n}\n", "a.test.ts": "function thing(): void {}\n" });
    const run = executeCommand(collectFactsOfA(folder).checkCommand);
    // The check finds it.
    assert.match(run.stdout, /a\.test\.ts/);
});

// Off: the check now repairs before it counts, for every file kind, the same steps as the full scan.
// test("test_the_check_command_leaves_the_file_unchanged", () => {
//     // The file has a fault that eslint can repair by itself.
//     const source = "export function getOne(): number {\n    var one = 1;\n    return one;\n}\n";
//     const folder = createFolder({ "a.ts": source });
//     executeCommand(collectFactsOfA(folder).checkCommand);
//     // The check only reads.
//     assert.equal(readFileSync(`${folder}/a.ts`, "utf8"), source);
// });

test("test_the_check_command_leaves_a_file_with_no_auto_fixable_message_unchanged", () => {
    // eslint prints this name fault and cannot repair it.
    const source = "export function totals(): void {\n}\n";
    const folder = createFolder({ "a.ts": source });
    const run = executeCommand(collectFactsOfA(folder).checkCommand);
    assert.equal(run.status, 1, run.stdout + run.stderr);
    assert.equal(readFileSync(`${folder}/a.ts`, "utf8"), source);
});

test("test_after_one_check_the_scan_steps_change_nothing_more", () => {
    // a long comment that reflow joins, and two faults that eslint repairs
    const source = "// one two\n// three four\nexport function getOne(): number {\n  var one = 1\n    return one;\n}\n";
    const folder = createFolder({ "a.ts": source });
    executeCommand(collectFactsOfA(folder).checkCommand);
    const checkedText = readFileSync(`${folder}/a.ts`, "utf8");
    assert.notEqual(checkedText, source);
    // the writes of the full scan, in its order
    applyReflowToFile(`${folder}/a.ts`, true);
    computeDebtForFiles([`${folder}/a.ts`], true);
    applyReflowToFile(`${folder}/a.ts`, true);
    assert.equal(readFileSync(`${folder}/a.ts`, "utf8"), checkedText);
});

test("test_the_value_prompt_holds_the_check_command_of_all_its_files", () => {
    // A job with a source file and one importer.
    const job = { sourcePath: "/p/a.ts", valueNames: ["VALUE"], messages: [], fileSet: ["/p/a.ts", "/p/b.ts"] };
    // The prompt holds one command for both files.
    assert.ok(formatExportedValuePrompt(job, []).includes(getDebtCheckCommand(job.fileSet, DebtKind.GlobalVariable)));
});

test("test_the_value_prompt_tells_the_helper_what_exit_code_3_means", () => {
    // A job with a source file and no importer.
    const job = { sourcePath: "/p/a.ts", valueNames: ["VALUE"], messages: [], fileSet: ["/p/a.ts"] };
    // The check can crash, so the prompt names that exit code.
    assert.match(formatExportedValuePrompt(job, []), /exit code 3/i);
});
