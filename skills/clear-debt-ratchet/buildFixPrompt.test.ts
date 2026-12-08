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
import { readWordLimit } from "../../comment-length-limiter/commentText.ts";
import { listOverCapLines } from "../../comment-length-limiter/reflowReport.ts";
import { applyReflowToSource } from "../../comment-length-limiter/reflowSource.ts";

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
    return { exportedNames: [], untestable: [], hasBlockedInitializer: false, ...values };
}

function assertVerbMessageGivesRealVerbListAndExportedNames(): void {
    const repo = createRepo({ "a.ts": "x\n" });
    const detail = createDetail({ eslintMessages: [{ line: 1, column: 1, message: getVerbMessage() }] });
    const facts = collectFixFacts(`${repo}/a.ts`, repo, detail, createSourceFacts({ exportedNames: ["oldName"] }));
    assert.ok(facts.verbs.includes("compute"));
    assert.deepEqual(facts.exportedNames, ["oldName"]);
    const prompt = formatFixPrompt(facts);
    assert.ok(prompt.includes(facts.verbs.join(", ")));
    assert.ok(prompt.includes("oldName"));
}

function assertNoVerbMessageMeansNoVerbList(): void {
    const repo = createRepo({ "a.ts": "x\n" });
    const facts = collectFixFacts(`${repo}/a.ts`, repo, createDetail({}), createSourceFacts({ exportedNames: ["oldName"] }));
    assert.deepEqual(facts.verbs, []);
    assert.deepEqual(facts.exportedNames, []);
}

// The line numbers that the debt report lists: the report joins the file first, then checks it.
function listFlaggedCommentLines(source: string): number[] {
    const joined = applyReflowToSource(source, "a.ts").text;
    const { runs } = applyReflowToSource(joined, "a.ts");
    return listOverCapLines({ path: "a.ts", runs }).lines;
}

function createWords(count: number): string {
    const words = Array(count).fill("word");
    return words.join(" ");
}

function assertLongCommentCutToOneLineUnderLimitIsNotFlagged(): void {
    // a comment of as many words as the limit is flagged
    assert.deepEqual(listFlaggedCommentLines(`// ${createWords(readWordLimit())}\n`), [1]);
    // the same comment cut to one word less on one line is not flagged
    assert.deepEqual(listFlaggedCommentLines(`// ${createWords(readWordLimit() - 1)}\n`), []);
}

function assertLongCommentSplitIntoTwoNeighborLinesIsFlaggedAgain(): void {
    // each line is short, but the join makes one line over the limit
    const halfLine = `// ${createWords(Math.ceil(readWordLimit() / 2))}\n`;
    assert.deepEqual(listFlaggedCommentLines(`${halfLine}${halfLine}`), [1]);
    // an empty comment line between them does not stop the join
    assert.deepEqual(listFlaggedCommentLines(`${halfLine}//\n${halfLine}`), [1]);
}

function assertLongCommentLinePastEndOfFileThrows(): void {
    const repo = createRepo({ "a.ts": "x\n" });
    const collectPastEnd = collectFixFacts.bind(null, `${repo}/a.ts`, repo, createDetail({ longCommentLines: [9] }), createSourceFacts({}));
    assert.throws(collectPastEnd, /debtRatchetReport/);
}

function assertExportsAreSplitIntoFunctionsToTestAndFunctionsWithNoTest(): void {
    const repo = createRepo({ "a.ts": "x\n" });
    const untestable = [{ functionName: "startPane", reason: BlockReason.Blocked }];
    const sourceFacts = createSourceFacts({ exportedNames: ["addNumbers", "startPane"], untestable });
    const facts = collectFixFacts(`${repo}/a.ts`, repo, createDetail({ missingTest: true }), sourceFacts);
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
    const facts = collectFixFacts(`${repo}/a.ts`, repo, detail, sourceFacts);
    assert.equal(facts.hasImportWork, true);
    assert.deepEqual(facts.functionsToTest, []);
    assert.equal(formatFixPrompt(facts).includes("- addNumbers"), false);
}

function assertLogWithoutEslintMessagesThrows(): void {
    const repo = createRepo({ "a.ts": "x\n" });
    const detail = createDetail({ eslintMessages: undefined });
    const collectWithoutMessages = collectFixFacts.bind(null, `${repo}/a.ts`, repo, detail, createSourceFacts({}));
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
    test("test_a_long_comment_cut_to_one_line_under_the_limit_is_not_flagged", assertLongCommentCutToOneLineUnderLimitIsNotFlagged);
    test("test_a_long_comment_split_into_two_neighbor_lines_is_flagged_again", assertLongCommentSplitIntoTwoNeighborLinesIsFlaggedAgain);
    test("test_a_long_comment_line_past_the_end_of_the_file_throws", assertLongCommentLinePastEndOfFileThrows);
    test("test_exports_are_split_into_functions_to_test_and_functions_with_no_test", assertExportsAreSplitIntoFunctionsToTestAndFunctionsWithNoTest);
    registerImportWorkTests();
    test("test_a_log_without_eslint_messages_throws", assertLogWithoutEslintMessagesThrows);
}

if (import.meta.main) {
    main();
}
