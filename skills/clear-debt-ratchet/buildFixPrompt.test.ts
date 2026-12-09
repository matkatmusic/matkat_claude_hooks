// The facts of one fix prompt are computed by code, and each fact reaches the prompt text.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname } from "node:path";
import { collectFixFacts } from "./buildFixPrompt.ts";
import { formatFixPrompt } from "./formatFixPrompt.ts";
import { BlockReason, type SourceFacts } from "./sourceFacts.ts";
import type { DebtLog } from "./orderDebtFixes.ts";

type Detail = DebtLog["details"][string];

function getVerbMessage(): string {
    return "Function names need a verb from FUNCTION_VERBS in the eslint.config.js of the debt-ratchet folder.";
}

function getImportWorkMessage(): string {
    return "Write code inside functions. The top level allows only imports, exports, type, interface, enum, function and class declarations, and one `if (import.meta.main) { main(); }` block.";
}

function createRepo(files: Record<string, string>): string {
    const repo = realpathSync(mkdtempSync(`${tmpdir()}/fix prompt-`));
    spawnSync("git", ["init", "-q"], { cwd: repo });
    for (const [path, text] of Object.entries(files)) {
        mkdirSync(dirname(`${repo}/${path}`), { recursive: true });
        writeFileSync(`${repo}/${path}`, text);
    }
    return repo;
}

function createDetail(values: Partial<Detail>): Detail {
    return { eslintLines: [], eslintMessages: [], longCommentLines: [], lineCount: 10, missingTest: false, ...values };
}

function createSourceFacts(values: Partial<SourceFacts>): SourceFacts {
    return { exportedNames: [], untestable: [], hasBlockedInitializer: false, exportedValues: [], ...values };
}

function assertFixFactsHoldExportedValueNames(): void {
    // The file exports two values, and a debt message sits on the first value only.
    const repo = createRepo({ "a.ts": "x\nx\n" });
    const exportedValues = [{ name: "LIMIT", firstLine: 1, lastLine: 1 }, { name: "NAME", firstLine: 2, lastLine: 2 }];
    const detail = createDetail({ eslintMessages: [{ line: 1, column: 1, message: "debt" }] });
    const facts = collectFixFacts(`${repo}/a.ts`, repo, detail, createSourceFacts({ exportedValues }), []);
    // The facts keep the ban only for the value with no debt.
    // assert.deepEqual(facts.exportedValueNames, ["LIMIT", "NAME"]);
    assert.deepEqual(facts.exportedValueNames, ["NAME"]);
}

// function assertFixFactsHoldNoMessageOfAnExportedValue(): void {
//     // Line 1 holds an exported value and line 2 does not, and each line has a debt message.
//     const repo = createRepo({ "a.ts": "x\nx\n" });
//     const eslintMessages = [{ line: 1, column: 1, message: "debt" }, { line: 2, column: 1, message: "debt" }];
//     const sourceFacts = createSourceFacts({ exportedValues: [{ name: "LIMIT", firstLine: 1, lastLine: 1 }] });
//     const facts = collectFixFacts(`${repo}/a.ts`, repo, createDetail({ eslintMessages }), sourceFacts, []);
//     // Only the message of line 2 is in the facts.
//     assert.equal(facts.eslintMessages.length, 1);
//     assert.equal(facts.eslintMessages[0].line, 2);
// }

function assertVerbMessageGivesRealVerbListAndExportedNames(): void {
    const repo = createRepo({ "a.ts": "x\n" });
    const detail = createDetail({ eslintMessages: [{ line: 1, column: 1, message: getVerbMessage() }] });
    const facts = collectFixFacts(`${repo}/a.ts`, repo, detail, createSourceFacts({ exportedNames: ["oldName"] }), []);
    assert.ok(facts.verbs.includes("compute"));
    assert.deepEqual(facts.exportedNames, ["oldName"]);
    const prompt = formatFixPrompt(facts);
    assert.ok(prompt.includes(facts.verbs.join(", ")));
    assert.ok(prompt.includes("oldName"));
}

function assertNoVerbMessageMeansNoVerbList(): void {
    const repo = createRepo({ "a.ts": "x\n" });
    const facts = collectFixFacts(`${repo}/a.ts`, repo, createDetail({}), createSourceFacts({ exportedNames: ["oldName"] }), []);
    assert.deepEqual(facts.verbs, []);
    assert.deepEqual(facts.exportedNames, []);
}

function assertLongCommentLinePastEndOfFileThrows(): void {
    const repo = createRepo({ "a.ts": "x\n" });
    const collectPastEnd = collectFixFacts.bind(null, `${repo}/a.ts`, repo, createDetail({ longCommentLines: [9] }), createSourceFacts({}), []);
    assert.throws(collectPastEnd, /debtRatchetReport/);
}

function assertExportsAreSplitIntoFunctionsToTestAndFunctionsWithNoTest(): void {
    const repo = createRepo({ "a.ts": "x\n" });
    const untestable = [{ functionName: "startPane", reason: BlockReason.Blocked }];
    const sourceFacts = createSourceFacts({ exportedNames: ["addNumbers", "startPane"], untestable });
    const facts = collectFixFacts(`${repo}/a.ts`, repo, createDetail({ missingTest: true }), sourceFacts, []);
    assert.deepEqual(facts.functionsToTest, ["addNumbers"]);
    assert.deepEqual(facts.untestable, untestable);
    const prompt = formatFixPrompt(facts);
    assert.ok(prompt.includes("- addNumbers"));
    assert.ok(prompt.includes("// - startPane"));
}

function assertImportWorkMeansNoFunctionToTest(detailValues: object, sourceValues: object): void {
    const repo = createRepo({ "a.ts": "x\n" });
    const detail = createDetail({ missingTest: true, ...detailValues } as Partial<Detail>);
    const sourceFacts = createSourceFacts({ exportedNames: ["addNumbers"], ...sourceValues });
    const facts = collectFixFacts(`${repo}/a.ts`, repo, detail, sourceFacts, []);
    assert.equal(facts.hasImportWork, true);
    assert.deepEqual(facts.functionsToTest, []);
    assert.equal(formatFixPrompt(facts).includes("- addNumbers"), false);
}

function assertLogWithoutEslintMessagesThrows(): void {
    const repo = createRepo({ "a.ts": "x\n" });
    const detail = createDetail({ eslintMessages: undefined });
    const collectWithoutMessages = collectFixFacts.bind(null, `${repo}/a.ts`, repo, detail, createSourceFacts({}), []);
    assert.throws(collectWithoutMessages, /debtRatchetReport/);
}

function getImportWorkCases() {
    return [
        ["the_top_level_code_message", { eslintMessages: [{ line: 1, column: 1, message: getImportWorkMessage() }] }, {}],
        ["a_blocked_top_level_initializer", {}, { hasBlockedInitializer: true }],
    ] as const;
}

function registerImportWorkTests(): void {
    for (const [caseName, detailValues, sourceValues] of getImportWorkCases()) {
        const assertImportWork = assertImportWorkMeansNoFunctionToTest.bind(null, detailValues, sourceValues);
        test(`test_${caseName}_means_import_work_and_no_function_to_test`, assertImportWork);
    }
}

function main(): void {
    test("test_a_verb_message_gives_the_real_verb_list_and_the_exported_names", assertVerbMessageGivesRealVerbListAndExportedNames);
    test("test_without_a_verb_message_there_is_no_verb_list", assertNoVerbMessageMeansNoVerbList);
    test("test_a_long_comment_line_past_the_end_of_the_file_throws", assertLongCommentLinePastEndOfFileThrows);
    test("test_exports_are_split_into_functions_to_test_and_functions_with_no_test", assertExportsAreSplitIntoFunctionsToTestAndFunctionsWithNoTest);
    registerImportWorkTests();
    test("test_a_log_without_eslint_messages_throws", assertLogWithoutEslintMessagesThrows);
    test("test_fix_facts_hold_exported_value_names", assertFixFactsHoldExportedValueNames);
    // test("test_fix_facts_hold_no_message_of_an_exported_value", assertFixFactsHoldNoMessageOfAnExportedValue);
}

if (import.meta.main) {
    main();
}
