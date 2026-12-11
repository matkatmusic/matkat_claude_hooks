// The loop reads each program answer from its answer file, not from the text of the runner.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createCheck, createLap, executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";

function createSplitAnswers(): Record<string, unknown[]> {
    const firstLap = createLap("split", { splitFiles: ["/a.ts"], maxFileLines: 150, leftForYouCount: 2 });
    const lastLap = createLap("done", { leftForYouCount: 3, filesWithDebtCount: 4, debtLogPath: "/logs/repo.json" });
    return { "program:startLap": [firstLap, lastLap], "program:splitLongFiles": [{ newFiles: [], leftFiles: ["/a.ts"] }], "program:checkLap": [createCheck()],"test-run": [{ hasPassed: true, failingTests: [] }], "program:checkLapLast": [createCheck()] };
}

async function assertLoopTakesTheAnswerFromTheFile(): Promise<void> {
    // the runner answers only with hasProgramFailed, and the lap data comes from workflow()
    const run = await executeLoopWorkflow(createSplitAnswers());
    // the runner is asked for the two failure fields only
    assert.deepEqual(Object.keys(run.optionsByLabel["program:startLap"].schema!.properties), ["hasProgramFailed", "programError"]);
    // the split file of the answer file got its agent
    assert.ok(run.calls.includes("split:/a.ts"), run.calls.join(" "));
}
test("test_loop_takes_the_answer_from_the_file", assertLoopTakesTheAnswerFromTheFile);

async function assertNewLaunchDoesNotTakeAnOldAnswer(): Promise<void> {
    // an answer file of an earlier launch exists for call 1
    const oldAnswers = { "/repo/.claude_hooks/clear-debt-ratchet/answers/1.workflow.js": createLap("limit", { total: 99 }) };
    const run = await executeLoopWorkflow({ "program:startLap": [createLap("limit")], "program:checkLapLast": [createCheck()] }, oldAnswers);
    // the report holds the total of the new answer, and the clear program is the first call
    assert.equal(run.report.total, 3);
    assert.equal(run.calls[0], "program:clearAnswers");
    assert.ok(run.promptsByLabel["program:clearAnswers"].includes(`bun "/skill/removeProgramAnswers.ts"`));
}
test("test_new_launch_does_not_take_an_old_answer", assertNewLaunchDoesNotTakeAnOldAnswer);

async function assertReportHoldsTheLeftForYouCountOfEveryLap(): Promise<void> {
    // two laps with 2 and 3 lines
    const run = await executeLoopWorkflow(createSplitAnswers());
    assert.equal(run.report.leftForYouCount, 5);
    assert.equal(run.report.leftForYouPath, "/repo/.claude_hooks/clear-debt-ratchet/leftForYou.txt");
}
test("test_report_holds_the_left_for_you_count_and_path", assertReportHoldsTheLeftForYouCountOfEveryLap);

async function assertReportHoldsTheFilesWithDebtCount(): Promise<void> {
    const run = await executeLoopWorkflow(createSplitAnswers());
    assert.equal(run.report.filesWithDebtCount, 4);
    assert.equal(run.report.debtLogPath, "/logs/repo.json");
}
test("test_report_holds_the_files_with_debt_count_and_the_debt_log_path", assertReportHoldsTheFilesWithDebtCount);
