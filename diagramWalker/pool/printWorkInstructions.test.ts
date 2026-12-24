import { test } from "node:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
// import { buildSplitJobLines } from "../../skills/clear-debt-ratchet/buildSplitJobLines.ts";
import { buildWalkerSplitJobLines } from "../../skills/clear-debt-ratchet/buildSplitJobLines.ts";
import { formatProgramCheckSection } from "../../skills/clear-debt-ratchet/formatCheckSection.ts";
import { readDebtPaths } from "../../skills/clear-debt-ratchet/orderDebtFixes.ts";
import { WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { buildNameFields, findPromptPath } from "./printWorkInstructions.ts";
import { buildJobOfType, createPoolRepo,printInstructions, readFolderTexts, writeDebtPromptsOfRepo, writeJobOfType, writePromptFile, writeRefusedPicks } from "./printWorkInstructionsTestHelpers.ts";

test("test_buildNameFields_gives_the_facts_and_the_verbs_of_a_functionName_job", () => {
    const poolRepo = createPoolRepo({ "a.ts": "export function value_of(): number {\n    return 1;\n}\n" });
    const fields = buildNameFields(poolRepo.repo, buildJobOfType(poolRepo, WorkType.FunctionName));
    assert.ok(fields.nameFacts.includes(`${poolRepo.filePath}:1 value_of`), fields.nameFacts);
    assert.match(fields.functionVerbs, /\bget, read\b/);
});

test("test_buildNameFields_gives_the_real_path_of_the_name_check_program", () => {
    const poolRepo = createPoolRepo({ "a.ts": "export function value_of(): number {\n    return 1;\n}\n" });
    const fields = buildNameFields(poolRepo.repo, buildJobOfType(poolRepo, WorkType.FunctionName));
    assert.match(fields.checkNameProgram, /skills\/clear-debt-ratchet\/validateProposedName\.ts$/);
    assert.ok(existsSync(fields.checkNameProgram), fields.checkNameProgram);
});

test("test_buildNameFields_gives_no_field_for_a_job_of_another_type", () => {
    const poolRepo = createPoolRepo({ "a.ts": "export function value_of(): number {\n    return 1;\n}\n" });
    assert.deepEqual(buildNameFields(poolRepo.repo, buildJobOfType(poolRepo, WorkType.Other)), {});
});

test("test_printWorkInstructions_gives_the_debt_check_words_for_a_long_typescript_or_python_file", () => {
    for (const fileName of ["a.ts", "a.test.ts", "a.py", "test_a.py"]) {
        const poolRepo = createPoolRepo({ [fileName]: "\n" });
        poolRepo.filePath = `${poolRepo.repo}/${fileName}`;
        writeJobOfType(poolRepo, WorkType.LongFile);
        const run = printInstructions(poolRepo);
        assert.equal(run.status, 0, run.stderr);
        assert.ok(run.stdout.includes(formatProgramCheckSection(poolRepo.filePath).join("\n")), run.stdout);
        assert.doesNotMatch(run.stdout, /Test run:|Run only the test files/);
        assert.match(run.stdout, /leave the file unchanged/);
    }
});

test("test_findPromptPath_finds_the_prompt_of_a_file", () => {
    // A repo with one debt file has the prompt files of writeDebtPrompts.ts.
    const poolRepo = createPoolRepo({ "a.ts": "export function get_user_name(): number {\n    return 1;\n}\n" });
    writeDebtPromptsOfRepo(poolRepo);
    // The prompt of that file is found.
    assert.match(String(findPromptPath(poolRepo.repo, poolRepo.filePath)),/\/prompts\/\d+-a\.ts\.md$/);
});

test("test_findPromptPath_gives_nothing_for_a_file_with_no_prompt", () => {
    // The only prompt is for a different file. A file-name log writes no prompt for a long file.
    const poolRepo = createPoolRepo();
    writePromptFile(poolRepo, "1-b.ts.md", `${poolRepo.repo}/b.ts`);
    assert.equal(findPromptPath(poolRepo.repo, poolRepo.filePath), undefined);
});

test("test_printWorkInstructions_names_no_prompt_file_when_the_file_has_none", () => {
    // A fileName job whose file has no prompt file.
    const poolRepo = createPoolRepo();
    writePromptFile(poolRepo, "1-b.ts.md", `${poolRepo.repo}/b.ts`);
    writeJobOfType(poolRepo, WorkType.FileName);
    const run = printInstructions(poolRepo);
    assert.equal(run.status, 0, run.stderr);
    // No placeholder and no prompt folder path is left.
    assert.doesNotMatch(run.stdout, /\{promptFile\}|\/prompts\//);
});

test("test_findPromptPath_throws_for_a_file_with_two_prompts", () => {
    // Two prompts name the same file.
    const poolRepo = createPoolRepo();
    writePromptFile(poolRepo, "1-a.ts.md", poolRepo.filePath);
    writePromptFile(poolRepo, "2-a.ts.md", poolRepo.filePath);
    assert.throws(findPromptPath.bind(null, poolRepo.repo, poolRepo.filePath), /a\.ts/);
});

test("test_printWorkInstructions_fills_every_placeholder_of_each_of_the_7_files", () => {
    // const poolRepo = createPoolRepo();
    // A functionName job reads its file.
    const poolRepo = createPoolRepo({ "a.ts": "export const one = 1;\n" });
    const promptPath = writePromptFile(poolRepo, "1-a.ts.md", poolRepo.filePath);
    // assert.equal(Object.values(WorkType).length, 7);
    // assert.equal(Object.values(WorkType).length, 13);
    // assert.equal(Object.values(WorkType).length, 14);
    assert.equal(Object.values(WorkType).length, 15);
    for (const workType of Object.values(WorkType)) {
        // The job of the walk has this work type.
        writeJobOfType(poolRepo, workType);
        const run = printInstructions(poolRepo);
        assert.equal(run.status, 0, run.stderr);
        // No placeholder stays, and the repo and the debt lines are in the text.
        // assert.doesNotMatch(run.stdout, /\{(repoFolder|filePath|workLines|promptFile|splitInstructions)\}/);
        assert.doesNotMatch(run.stdout, /\{(repoFolder|filePath|workLines|promptFile|splitInstructions|refusedLines)\}/);
        assert.ok(run.stdout.includes(poolRepo.repo));
        // A functionName job gets the facts of its functions in place of the debt lines.
        const hasDebtLines = run.stdout.includes(`${poolRepo.filePath}: first debt\n${poolRepo.filePath}: second debt`);
        // assert.equal(hasDebtLines, workType !== WorkType.FunctionName, workType);
        assert.equal(hasDebtLines, ![WorkType.SameFunctionName, WorkType.FunctionName].includes(workType), workType);
        // // Each work type but the long file names the prompt file.
        // assert.equal(run.stdout.includes(promptPath), workType !== WorkType.LongFile, workType);
        // These types have their own full instructions, so they name no prompt file.
        // assert.equal(run.stdout.includes(promptPath), ![WorkType.LongFile, WorkType.FileNameByHand, WorkType.FailingTest, WorkType.FunctionName].includes(workType), workType);
        assert.equal(run.stdout.includes(promptPath), ![WorkType.LongFile, WorkType.FileNameByHand, WorkType.FailingTest, WorkType.SameFunctionName, WorkType.FunctionName, WorkType.RenameLeftover].includes(workType), workType);
    }
});

test("test_printWorkInstructions_gives_a_functionName_job_the_facts_and_no_prompt_file", () => {
    const poolRepo = createPoolRepo({ "a.ts": "export function value_of(): number {\n    return 1;\n}\n" });
    const promptPath = writePromptFile(poolRepo, "1-a.ts.md", poolRepo.filePath);
    writeJobOfType(poolRepo, WorkType.FunctionName);
    const run = printInstructions(poolRepo);
    assert.equal(run.status, 0, run.stderr);
    assert.ok(run.stdout.includes(`${poolRepo.filePath}:1 value_of`), run.stdout);
    assert.ok(!run.stdout.includes(promptPath), run.stdout);
    assert.doesNotMatch(run.stdout, /\{(nameFacts|functionVerbs)\}/);
});

test("test_printWorkInstructions_gives_a_functionName_job_the_command_that_checks_a_name", () => {
    const poolRepo = createPoolRepo({ "a.ts": "export function value_of(): number {\n    return 1;\n}\n" });
    writeJobOfType(poolRepo, WorkType.FunctionName);
    const run = printInstructions(poolRepo);
    assert.equal(run.status, 0, run.stderr);
    const checkNameProgram = join(import.meta.dirname, "../../skills/clear-debt-ratchet/validateProposedName.ts");
    // assert.ok(run.stdout.includes(`run bun ${checkNameProgram} ${poolRepo.repo} <file> <oldName> <newName> .`), run.stdout);
    assert.ok(run.stdout.includes(`run bun ${checkNameProgram} ${poolRepo.repo} <file> <oldName> <newName> <line>.`), run.stdout);
    assert.doesNotMatch(run.stdout, /\{checkNameProgram\}/);
});

test("test_printWorkInstructions_gives_split_words_for_a_long_file", () => {
    // A long file has no prompt file: the prompts folder does not exist.
    const poolRepo = createPoolRepo();
    writeJobOfType(poolRepo, WorkType.LongFile);
    const run = printInstructions(poolRepo);
    assert.equal(run.status, 0, run.stderr);
    const { maxFileLines } = readDebtPaths(poolRepo.repo);
    // assert.ok(run.stdout.includes(buildSplitJobLines(poolRepo.filePath, String(maxFileLines)).join("\n")));
    assert.ok(run.stdout.includes(buildWalkerSplitJobLines(poolRepo.filePath, String(maxFileLines)).join("\n")));
});

test("test_printWorkInstructions_adds_the_refused_picks_to_a_name_job", () => {
    // The program refused a pick of the file of the job.
    // const poolRepo = createPoolRepo();
    const poolRepo = createPoolRepo({ "a.ts": "export const one = 1;\n" });
    writeRefusedPicks(poolRepo, { [poolRepo.filePath]: ["get_a -> getA: the name is taken"] });
    writeJobOfType(poolRepo, WorkType.FunctionName);
    const run = printInstructions(poolRepo);
    assert.equal(run.status, 0, run.stderr);
    assert.ok(run.stdout.includes("get_a -> getA: the name is taken"));
});

test("test_printWorkInstructions_adds_no_refused_picks_to_a_job_of_another_type", () => {
    // The file of the job has a refusal, but the job picks no name.
    const poolRepo = createPoolRepo();
    writeRefusedPicks(poolRepo, { [poolRepo.filePath]: ["get_a -> getA: the name is taken"] });
    writeJobOfType(poolRepo, WorkType.Other);
    const run = printInstructions(poolRepo);
    assert.equal(run.status, 0, run.stderr);
    assert.doesNotMatch(run.stdout, /get_a -> getA/);
});

test("test_printWorkInstructions_gives_the_refused_picks_to_a_rename_by_hand", () => {
    const poolRepo = createPoolRepo();
    writeRefusedPicks(poolRepo, { [poolRepo.filePath]: ["importer: the file exists"] });
    writeJobOfType(poolRepo, WorkType.FileNameByHand);
    const run = printInstructions(poolRepo);
    assert.equal(run.status, 0, run.stderr);
    assert.ok(run.stdout.includes("importer: the file exists"));
});

test("test_printWorkInstructions_writes_no_file", () => {
    // A pool repo has a prompt file and a job.
    const poolRepo = createPoolRepo();
    writePromptFile(poolRepo, "1-a.ts.md", poolRepo.filePath);
    writeJobOfType(poolRepo, WorkType.Other);
    const textsBefore = readFolderTexts(poolRepo.repo);
    // The program prints the instructions.
    assert.equal(printInstructions(poolRepo).status, 0);
    // Each file of the repo keeps its name and text, and there is no new file.
    assert.deepEqual(readFolderTexts(poolRepo.repo), textsBefore);
});

test("test_printWorkInstructions_throws_for_an_unknown_work_type", () => {
    const poolRepo = createPoolRepo();
    // The job has a work type that has no prompt file.
    writeJobOfType(poolRepo, "mystery" as WorkType);
    const run = printInstructions(poolRepo);
    assert.notEqual(run.status, 0);
    // The read of the prompt file of that type fails.
    assert.match(run.stderr, /ENOENT[\s\S]*mystery\.md/);
});
