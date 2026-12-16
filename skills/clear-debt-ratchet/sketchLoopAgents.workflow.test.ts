// The sketch loop joins programs into one agent, and an agent of a box runs the next scan.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createProgramFailure, executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";
import { SketchBlock } from "./sketchBlock.ts";
import { assertAgentTypes, createExitLap, createFixRecord, createRecordAnswer, createSketchLap, createStopRecord, executeFixLap, executeTestPhase } from "./sketchLoop.workflowTestHelpers.ts";

test("test_one_agent_runs_the_three_start_programs", async () => {
    // a run that goes to the exit box at the first scan
    // const run = await executeLoopWorkflow({ "program:startSketchLap": [createStopLap()] });
    const run = await executeLoopWorkflow({ "program:startSketchLap": [createExitLap()] });
    // one agent runs the clear, the baseline and the first scan
    assert.equal(run.calls[0], "program:start");
    assert.ok(run.promptsByLabel["program:start"].includes("removeProgramAnswers.ts"));
    assert.deepEqual(run.programs.slice(0, 2), ["recordTypeBaseline", "startSketchLap"]);
    // assert.equal(run.calls[1], "program:end");
    assert.equal(run.calls[1], "test-run");
});

test("test_a_split_with_no_left_file_starts_no_scan_agent", async () => {
    // a split box, then the exit box
    const lap = createSketchLap(SketchBlock.B_SPLIT_FILES, { splitFiles: ["/repo/a.ts"], maxFileLines: 150 });
    const run = await executeFixLap(lap, { "program:splitLongFiles": [{ leftFiles: [], needsAgent: false }] });
    assert.equal(run.calls.includes("program:startSketchLap"), false);
    assert.equal(run.programs.join(" ").split("startSketchLap").length - 1, 2);
});

test("test_one_agent_runs_the_code_check_the_suite_and_the_record", async () => {
    const run = await executeTestPhase([createRecordAnswer(SketchBlock.B_STOP_SAME_FULL_SUITE_FAILS)]);
    assert.equal(run.calls.join(" ").split("test-run").length - 1, 1);
    assert.equal(run.calls.includes("program:checkCodeChange"), false);
    assert.equal(run.calls.includes("program:recordFailingTests"), false);
    const checkPlace = run.programs.indexOf("checkCodeChange");
    assert.deepEqual(run.programs.slice(checkPlace, checkPlace + 2), ["checkCodeChange", "recordFailingTests"]);
});

// Turned off: the full suite always runs and is always recorded.
// test("test_a_complete_code_check_records_no_test_run", async () => {
//     const run = await executeTestPhase([], { "program:checkCodeChange": [createCodeChange(SketchBlock.B_RUN_IS_COMPLETE)], "test-run": [createTestAnswer("complete")] });
//     assert.equal(run.report.stopBlock, SketchBlock.B_RUN_IS_COMPLETE);
//     assert.equal(run.programs.includes("recordFailingTests"), false);
// });

test("test_one_agent_reruns_and_records", async () => {
    const run = await executeTestPhase([createFixRecord(), createStopRecord()]);
    assert.ok(run.calls.includes("test-rerun"), run.calls.join(" "));
    assert.equal(run.calls.includes("program:recordFailingTests"), false);
    assert.ok(run.promptsByLabel["test-rerun"].includes(".testRun.json"));
});

test("test_the_record_command_of_each_test_agent_runs_in_the_repo_folder", async () => {
    // The agent shell can start in another folder: the answer file goes to the answers folder of the folder where the command runs.
    const run = await executeTestPhase([createFixRecord(), createStopRecord()]);
    // A separate cd call does not carry over in a helper agent, and a hook blocks cd with &&: bun --cwd sets the folder in one command.
    const recordCommand = /bun --cwd='\/repo' "\/skill\/runProgramOnce\.ts" \d+ "\/skill\/recordFailingTests\.ts"/;
    assert.match(run.promptsByLabel["test-run"], recordCommand);
    assert.match(run.promptsByLabel["test-rerun"], recordCommand);
});

test("test_the_test_agents_and_program_agents_use_their_agent_types", async () => {
    assertAgentTypes(await executeTestPhase([createFixRecord(), createStopRecord()]));
});

test("test_each_box_agent_uses_the_code_fixer_type", async () => {
    const split = createSketchLap(SketchBlock.B_SPLIT_FILES, { splitFiles: ["/repo/a.ts"], maxFileLines: 150 });
    assertAgentTypes(await executeFixLap(split, { "program:splitLongFiles": [{ leftFiles: ["/repo/a.ts"] }] }));
    const rename = createSketchLap(SketchBlock.B_RENAME_FUNCTIONS, { renames: [{ path: "/repo/a.ts", functionName: "thing" }] });
    // assertAgentTypes(await executeFixLap(rename, { "name:thing": [{ newName: "getThing" }], "rename-run": [{ failedRenames: [], leftLines: [] }] }));
    // assertAgentTypes(await executeFixLap(rename, { "name-picks": [{ picks: [{ path: "/repo/a.ts", functionName: "thing", newName: "getThing" }] }], "rename-run": [{ failedRenames: [], leftLines: [] }] }));
    assertAgentTypes(await executeFixLap(rename, { "names:/repo/a.ts": [{ names: [{ path: "/repo/a.ts", functionName: "thing", newName: "getThing" }] }], "rename-run": [{ failedRenames: [], leftLines: [] }] }));
    const files = createSketchLap(SketchBlock.B_RENAME_FILES, { fileNameRename: true });
    const group = { newPaths: ["/repo/c.ts"], listedPaths: ["/repo/a_b.ts"] };
    const picks = { picks: [{ path: "/repo/a_b.ts", newStem: "c" }] };
    assertAgentTypes(await executeFixLap(files, { "program:renameDebtFiles": [{ nameGroups: [group], leftoverLines: ["leftover: /repo/a.ts: x"] }], "file-names:/repo/a_b.ts": [picks], "program:applyFileNamePicks": [{ leftoverLines: [] }] }));
});

test("test_one_agent_writes_the_report_and_closes_tmux", async () => {
    // const run = await executeLoopWorkflow({ "program:startSketchLap": [createStopLap()] });
    const run = await executeLoopWorkflow({ "program:startSketchLap": [createExitLap()] });
    assert.equal(run.calls.at(-1), "program:end");
    assert.ok(run.promptsByLabel["program:end"].includes("writeRunReport.ts"));
    assert.ok(run.promptsByLabel["program:end"].includes("tmuxFolders.ts"));
});

test("test_a_dead_end_agent_still_closes_tmux", async () => {
    // const run = await executeLoopWorkflow({ "program:startSketchLap": [createStopLap()], "program:end": [null] });
    const run = await executeLoopWorkflow({ "program:startSketchLap": [createExitLap()], "program:end": [null] });
    assert.equal(run.calls.at(-1), "program:closeTmuxFolders");
    assert.equal(run.report.deadAgent, "program:end");
});

test("test_a_failed_start_ends_the_run_and_closes_tmux", async () => {
    const run = await executeLoopWorkflow({ "program:recordTypeBaseline": [createProgramFailure("boom")] });
    assert.deepEqual(run.report.failedProgram, { name: "program:start", error: "boom" });
    assert.equal(run.programs.includes("startSketchLap"), false);
    assert.deepEqual(run.calls, ["program:start", "program:closeTmuxFolders"]);
});
