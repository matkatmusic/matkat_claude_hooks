// A program of the loop runs one time for each call number, and its answer goes into a script file.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createFolder } from "./skillBodyTestHelper.ts";

// The fake program adds one line to counter.txt on each run, so a test can count the runs.
function createFakeRepo(programBody: string): string {
    const repo = createFolder();
    writeFileSync(`${repo}/fake.ts`, `import { appendFileSync } from "node:fs";\nappendFileSync("counter.txt", "x\\n");\n${programBody}\n`);
    return repo;
}

function executeOnce(repo: string, ...programArguments: string[]): SpawnSyncReturns<string> {
    return spawnSync("bun", [`${import.meta.dirname}/runProgramOnce.ts`, "1", `${repo}/fake.ts`, ...programArguments], { cwd: repo, encoding: "utf8" });
}

function getAnswerPath(repo: string): string {
    return `${repo}/.claude_hooks/clear-debt-ratchet/answers/1.workflow.js`;
}

function countRuns(repo: string): number {
    return readFileSync(`${repo}/counter.txt`, "utf8").length / 2;
}

// Runs the answer file the way the workflow tool does: the meta line is a constant, then the body returns.
function readAnswer(repo: string): Record<string, unknown> {
    const script = readFileSync(getAnswerPath(repo), "utf8").replace("export const meta", "const meta");
    return new Function(script)();
}

function assertSecondRunDoesNotRunTheProgram(): void {
    // a program that counts its runs
    const repo = createFakeRepo(`console.log("{}");`);
    // two runs with the same call number
    executeOnce(repo);
    const second = executeOnce(repo);
    // the second run exits with code 0 and the program ran one time
    assert.equal(second.status, 0, second.stderr);
    assert.equal(countRuns(repo), 1);
}
test("test_second_run_of_the_same_call_number_does_not_run_the_program", assertSecondRunDoesNotRunTheProgram);

function assertTwoRunsGiveTheSameAnswerFile(): void {
    // a program whose answer changes on each run
    const repo = createFakeRepo(`console.log(JSON.stringify({ time: performance.timeOrigin }));`);
    // the answer file after the first run
    executeOnce(repo);
    const firstText = readFileSync(getAnswerPath(repo), "utf8");
    // the second run leaves the file as it was
    executeOnce(repo);
    assert.equal(readFileSync(getAnswerPath(repo), "utf8"), firstText);
}
test("test_two_runs_of_the_same_call_give_the_same_answer_file", assertTwoRunsGiveTheSameAnswerFile);

function assertRemoveProgramAnswersRemovesTheOldAnswer(): void {
    // an answer file and a left for you file of an earlier launch
    const repo = createFakeRepo(`console.log(JSON.stringify({ leftForYou: ["left for you: old"] }));`);
    executeOnce(repo);
    const run = spawnSync("bun", [`${import.meta.dirname}/removeProgramAnswers.ts`], { cwd: repo, encoding: "utf8" });
    // both are gone
    assert.equal(run.status, 0, run.stderr);
    assert.equal(existsSync(getAnswerPath(repo)), false);
    assert.equal(existsSync(`${repo}/.claude_hooks/clear-debt-ratchet/leftForYou.txt`), false);
}
test("test_remove_program_answers_removes_the_old_answer_and_the_left_for_you_file", assertRemoveProgramAnswersRemovesTheOldAnswer);

function assertLoadingRemoveProgramAnswersRemovesNothing(): void {
    // an answer file, then the load check of the loop imports the program
    const repo = createFakeRepo(`console.log("{}");`);
    executeOnce(repo);
    const load = spawnSync("bun", [`${import.meta.dirname}/loadOneFile.ts`, `${import.meta.dirname}/removeProgramAnswers.ts`], { cwd: repo, encoding: "utf8" });
    // the answer file stays
    assert.equal(load.status, 0, load.stderr);
    assert.equal(existsSync(getAnswerPath(repo)), true);
}
test("test_loading_remove_program_answers_removes_nothing", assertLoadingRemoveProgramAnswersRemovesNothing);

function assertFailedProgramWritesNoAnswerFile(): void {
    // a program that prints a reason and exits with code 3
    const repo = createFakeRepo(`console.error("the reason");\nprocess.exit(3);`);
    const run = executeOnce(repo);
    // the exit code stays, the reason is printed, no file is written
    assert.equal(run.status, 3, run.stderr);
    assert.ok(run.stdout.includes("the reason"), run.stdout);
    assert.equal(existsSync(getAnswerPath(repo)), false);
}
test("test_failed_program_writes_no_answer_file_and_keeps_its_exit_code", assertFailedProgramWritesNoAnswerFile);

function assertArgumentsReachTheProgramUnchanged(): void {
    // a program that answers with its arguments
    const repo = createFakeRepo(`console.log(JSON.stringify({ received: process.argv.slice(2) }));`);
    const sent = ["two words", `[{"name":"it's \\"red\\" $HOME"}]`];
    executeOnce(repo, ...sent);
    assert.deepEqual(readAnswer(repo).received, sent);
}
test("test_program_arguments_reach_the_program_unchanged", assertArgumentsReachTheProgramUnchanged);

function assertAnswerFileGivesBackEachCharacter(): void {
    // text that can break a script file, and words that the workflow tool refuses only as code
    const value = "` ${x} \" \\     ​ é 😀 Date.now() Math.random() new Date()";
    const repo = createFakeRepo(`console.log(${JSON.stringify(JSON.stringify({ value }))});`);
    executeOnce(repo);
    // the file is plain ASCII, keeps the words of the strings, and gives the text back
    const script = readFileSync(getAnswerPath(repo), "utf8");
    assert.ok(/^[\x20-\x7e\n]*$/.test(script), script);
    // assert.equal(/Date|Math/.test(script), false, script);
    assert.ok(script.includes("Date.now() Math.random() new Date()"), script);
    assert.equal(readAnswer(repo).value, value);
}
test("test_the_answer_file_gives_back_each_character", assertAnswerFileGivesBackEachCharacter);

function assertWarningsOnStderrAreNotAFailure(): void {
    const repo = createFakeRepo(`console.error("a warning");\nconsole.log("{}");`);
    const run = executeOnce(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(existsSync(getAnswerPath(repo)), true);
}
test("test_warnings_on_stderr_are_not_a_failure", assertWarningsOnStderrAreNotAFailure);

function assertLeftForYouLinesGoToTheFile(): void {
    // a program with two lines for the user
    const repo = createFakeRepo(`console.log(JSON.stringify({ leftForYou: ["left for you: one", "left for you: two"] }));`);
    executeOnce(repo);
    // the lines are in the file, the answer holds the count and not the lines
    assert.equal(readFileSync(`${repo}/.claude_hooks/clear-debt-ratchet/leftForYou.txt`, "utf8"), "left for you: one\nleft for you: two\n");
    assert.deepEqual(readAnswer(repo), { leftForYouCount: 2 });
}
test("test_left_for_you_lines_go_to_the_file_and_the_answer_holds_the_count", assertLeftForYouLinesGoToTheFile);

function assertFilesWithDebtBecomeACount(): void {
    // a program with a list of two files with debt
    const repo = createFakeRepo(`console.log(JSON.stringify({ filesWithDebt: [{ filePath: "/a.ts", count: 1 }, { filePath: "/b.ts", count: 2 }] }));`);
    executeOnce(repo);
    // the answer holds the count and the path of the debt log
    const answer = readAnswer(repo);
    assert.equal(answer.filesWithDebtCount, 2);
    assert.equal(answer.filesWithDebt, undefined);
    assert.ok(String(answer.debtLogPath).endsWith(".json"), String(answer.debtLogPath));
}
test("test_files_with_debt_become_a_count_and_the_debt_log_path", assertFilesWithDebtBecomeACount);
