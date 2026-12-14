#!/usr/bin/env bun
// The stored runner reaches the end test command and each prompt that changes a Python test.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { executeRedThenGreen } from "./clearDebtLoopTestRepair.workflowTestHelpers.ts";
// import { createLap, createTestJob } from "./loopWorkflowTestHelper.ts";
import { createTestJob } from "./loopWorkflowTestHelper.ts";
import { SketchBlock } from "./sketchBlock.ts";
import { createCodeChange } from "./sketchLoop.workflowTestHelpers.ts";
import { addPythonTestFacts } from "./projectPythonTests.ts";
import { PythonRunner } from "./pythonTestCommands.ts";
import { writePythonRunners } from "./pythonRunners.ts";
import { addVirtualEnvironment, createRepo, readPromptOfPythonFile, readSplitPrompt, writeProjectFile } from "./pythonRunnersTestHelpers.ts";
import { createLapReport } from "./pythonTestCommandsTestHelpers.ts";
// import { mergeLapReport } from "./startLap.ts";
import { mergeLapReport } from "./checkCodeChange.ts";

test("test_the_end_test_command_keeps_the_runner_from_before_the_run", () => {
    const repo = createRepo({ "test_a.py": "" });
    addVirtualEnvironment(repo, true);
    writePythonRunners(repo, ["test_a.py"]);
    // a helper adds a pytest sign after the run started
    writeProjectFile(repo, "test_a.py", "import pytest\n");
    const report = createLapReport("done");
    addPythonTestFacts(report, [], repo, ["test_a.py"]);
    const lines = (report.testStepLines as string[]).join("\n");
    assert.ok(lines.includes("runPythonTests.py"), lines);
    assert.ok(!lines.includes("-m pytest"), lines);
});

// The run start names a missing pytest in missingTools now.
// test("test_a_missing_pytest_is_left_for_you_at_the_end", () => {
//     const repo = createRepo({ "pytest.ini": "[pytest]\n", "test_a.py": "" });
//     addVirtualEnvironment(repo, false);
//     const leftForYou: string[] = [];
//     addPythonTestFacts(createLapReport("done"), leftForYou, repo, ["test_a.py"]);
//     assert.equal(leftForYou.length, 1);
// });

test("test_a_lap_report_carries_the_runner_lines", () => {
    const repo = createRepo({ "a.py": "" });
    const lines = mergeLapReport({ action: "fix" }, [], repo, ["a.py"]).pythonRunnerLines as string[];
    assert.ok(lines.join("\n").includes(PythonRunner.Plain));
});

test("test_a_lap_report_with_no_python_file_carries_no_runner_line", () => {
    const report = mergeLapReport({ action: "fix" }, [], createRepo({ "a.ts": "" }), []);
    assert.equal(report.pythonRunnerLines, undefined);
});

test("test_the_fix_prompt_names_the_plain_runner", () => {
    const repo = createRepo({ "a.py": "def loadA():\n    return 1\n" });
    assert.ok(readPromptOfPythonFile(repo).includes(PythonRunner.Plain));
});

test("test_the_fix_prompt_names_pytest_for_a_pytest_project", () => {
    const repo = createRepo({ "a.py": "def loadA():\n    return 1\n", "pytest.ini": "[pytest]\n" });
    addVirtualEnvironment(repo, true);
    const prompt = readPromptOfPythonFile(repo);
    assert.ok(prompt.includes(PythonRunner.Pytest), prompt);
    assert.ok(!prompt.includes(PythonRunner.Plain), prompt);
});

test("test_the_split_prompt_of_a_python_file_holds_the_runner_lines", async () => {
    assert.ok((await readSplitPrompt("/a.py")).includes("RUNNER-LINE"));
});

test("test_the_test_repair_prompt_of_a_python_file_holds_the_runner_lines", async () => {
    const job = { ...createTestJob("a"), sourcePath: "/repo/test_a.py" };
    // const lap = createLap("done", { pythonRunnerLines: ["RUNNER-LINE"] });
    // const run = await executeRedThenGreen([[job]], { "program:startLap": [lap, lap] }, 2);
    const check = createCodeChange(SketchBlock.B_RUN_FULL_TEST_SUITE, { pythonRunnerLines: ["RUNNER-LINE"] });
    const run = await executeRedThenGreen([[job]], { "program:checkCodeChange": [check] }, 2);
    assert.ok(run.promptsByLabel["test-repair:/repo/test_a.py"].includes("RUNNER-LINE"));
});

test("test_the_split_prompt_of_a_typescript_file_holds_no_runner_line", async () => {
    assert.ok(!(await readSplitPrompt("/a.ts")).includes("RUNNER-LINE"));
});
