// A program runs one time for each call number, and its answer goes into a script file.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
// import { createFakeRepo, executeOnce, executeSecondCall, getAnswerPath, readAnswer } from "./runProgramOnceTestHelpers.ts";
import { createFakeRepo, executeOnce, getAnswerPath, readAnswer } from "./runProgramOnceTestHelpers.ts";

test("test_second_run_of_the_same_call_number_does_not_run_the_program", () => {
    // a program that counts its runs
    const repo = createFakeRepo(`console.log("{}");`);
    // two runs with the same call number
    executeOnce(repo);
    const second = executeOnce(repo);
    // the second run exits with code 0 and the program ran one time
    assert.equal(second.status, 0, second.stderr);
    const runCount = readFileSync(`${repo}/counter.txt`, "utf8").length / 2;
    assert.equal(runCount, 1);
});

test("test_two_runs_of_the_same_call_give_the_same_answer_file", () => {
    // a program whose answer changes on each run
    // const repo = createFakeRepo(`console.log(JSON.stringify({ time: performance.timeOrigin }));`);
    const repo = createFakeRepo("console.log(JSON.stringify({ time: performance.timeOrigin }));");
    // the answer file after the first run
    executeOnce(repo);
    const firstText = readFileSync(getAnswerPath(repo), "utf8");
    // the second run leaves the file as it was
    executeOnce(repo);
    assert.equal(readFileSync(getAnswerPath(repo), "utf8"), firstText);
});

// test("test_remove_program_answers_removes_the_old_answer_and_the_left_for_you_file", () => {
test("test_remove_program_answers_removes_the_old_answer", () => {
    // an answer file of an earlier launch
    // const repo = createFakeRepo(`console.log(JSON.stringify({ leftForYou: ["left for you: old"] }));`);
    const repo = createFakeRepo(`console.log("{}");`);
    executeOnce(repo);
    const run = spawnSync("bun", [`${import.meta.dirname}/removeProgramAnswers.ts`], { cwd: repo, encoding: "utf8" });
    // the answer file is gone
    assert.equal(run.status, 0, run.stderr);
    assert.equal(existsSync(getAnswerPath(repo)), false);
    // assert.equal(existsSync(`${repo}/.claude_hooks/clear-debt-ratchet/leftForYou.txt`), false);
});

test("test_loading_remove_program_answers_removes_nothing", () => {
    // an answer file, then the load check of the loop imports the program
    const repo = createFakeRepo(`console.log("{}");`);
    executeOnce(repo);
    const load = spawnSync("bun", [`${import.meta.dirname}/loadOneFile.ts`, `${import.meta.dirname}/removeProgramAnswers.ts`], { cwd: repo, encoding: "utf8" });
    // the answer file stays
    assert.equal(load.status, 0, load.stderr);
    assert.equal(existsSync(getAnswerPath(repo)), true);
});

test("test_failed_program_writes_no_answer_file_and_keeps_its_exit_code", () => {
    // a program that prints a reason and exits with code 3
    const repo = createFakeRepo(`console.error("the reason");\nprocess.exit(3);`);
    const run = executeOnce(repo);
    // the exit code stays, the reason is printed, no file is written
    assert.equal(run.status, 3, run.stderr);
    assert.ok(run.stdout.includes("the reason"), run.stdout);
    assert.equal(existsSync(getAnswerPath(repo)), false);
});

test("test_program_arguments_reach_the_program_unchanged", () => {
    // a program that answers with its arguments
    // const repo = createFakeRepo(`console.log(JSON.stringify({ received: process.argv.slice(2) }));`);
    const repo = createFakeRepo("console.log(JSON.stringify({ received: process.argv.slice(2) }));");
    const sent = ["two words", `[{"name":"it's \\"red\\" $HOME"}]`];
    executeOnce(repo, ...sent);
    assert.deepEqual(readAnswer(repo).received, sent);
});

test("test_the_answer_file_gives_back_each_character", () => {
    // text that can break a script file, and words that the workflow tool refuses only as code
    const value = "` ${x} \" \\\u{2028}\u{2029} ​ é 😀 Date.now() Math.random() new Date()";
    const repo = createFakeRepo(`console.log(${JSON.stringify(JSON.stringify({ value }))});`);
    executeOnce(repo);
    // the file is plain ASCII, keeps the words of the strings, and gives the text back
    const script = readFileSync(getAnswerPath(repo), "utf8");
    assert.ok(/^[\x20-\x7e\n]*$/.test(script), script);
    // assert.equal(/Date|Math/.test(script), false, script);
    assert.ok(script.includes("Date.now() Math.random() new Date()"), script);
    assert.equal(readAnswer(repo).value, value);
});

test("test_warnings_on_stderr_are_not_a_failure", () => {
    const repo = createFakeRepo(`console.error("a warning");\nconsole.log("{}");`);
    const run = executeOnce(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(existsSync(getAnswerPath(repo)), true);
});

/* Turned off: the loop writes no "left for you" file.
test("test_left_for_you_lines_go_to_the_file_and_the_answer_holds_the_count", () => {
    // a program with two lines for the user
    const repo = createFakeRepo(`console.log(JSON.stringify({ leftForYou: ["left for you: one", "left for you: two"] }));`);
    executeOnce(repo);
    // the lines are in the file, the answer holds the count and not the lines
    assert.equal(readFileSync(`${repo}/.claude_hooks/clear-debt-ratchet/leftForYou.txt`, "utf8"), "left for you: one\nleft for you: two\n");
    assert.deepEqual(readAnswer(repo), { leftForYouCount: 2 });
});

test("test_the_same_line_of_two_laps_is_in_the_file_one_time", () => {
    // two calls give the same line, and one gives it two times
    const repo = createFakeRepo(`console.log(JSON.stringify({ leftForYou: ["left for you: one", "left for you: one"] }));`);
    executeOnce(repo);
    executeSecondCall(repo);
    assert.equal(readFileSync(`${repo}/.claude_hooks/clear-debt-ratchet/leftForYou.txt`, "utf8"), "left for you: one\n");
});

test("test_a_call_with_no_line_writes_no_text", () => {
    // no heading and no empty line
    // const repo = createFakeRepo(`console.log(JSON.stringify({ leftForYou: [] }));`);
    const repo = createFakeRepo("console.log(JSON.stringify({ leftForYou: [] }));");
    executeOnce(repo);
    assert.equal(readFileSync(`${repo}/.claude_hooks/clear-debt-ratchet/leftForYou.txt`, "utf8"), "");
});

test("test_a_line_that_leaves_nothing_is_not_written", () => {
    const lines = ["left for you: none", "left for you: None", "left for you: none.", "left for you:   nothing  ", "left for you: none of the tests ran"];
    const repo = createFakeRepo(`console.log(JSON.stringify({ leftForYou: ${JSON.stringify(lines)} }));`);
    executeOnce(repo);
    assert.equal(readFileSync(`${repo}/.claude_hooks/clear-debt-ratchet/leftForYou.txt`, "utf8"), "left for you: none of the tests ran\n");
    assert.deepEqual(readAnswer(repo), { leftForYouCount: 1 });
});

*/

test("test_files_with_debt_become_a_count_and_the_debt_log_path", () => {
    // a program with a list of two files with debt
    const repo = createFakeRepo(`console.log(JSON.stringify({ filesWithDebt: [{ filePath: "/a.ts", count: 1 }, { filePath: "/b.ts", count: 2 }] }));`);
    executeOnce(repo);
    // the answer holds the count and the path of the debt log
    const answer = readAnswer(repo);
    assert.equal(answer.filesWithDebtCount, 2);
    assert.equal(answer.filesWithDebt, undefined);
    assert.ok(String(answer.debtLogPath).endsWith(".json"), String(answer.debtLogPath));
});
