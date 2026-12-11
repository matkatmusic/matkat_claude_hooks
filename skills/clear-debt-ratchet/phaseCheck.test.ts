// A phase command checks the earlier phases with a scan that changes no file.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { DebtPhase, listTestFormFiles } from "./debtPhases.ts";
import { readDebtPaths, type DebtLog } from "./orderDebtFixes.ts";
import { createEmptyLapState, removeLapState, writeLapState } from "./lapState.ts";
import { findPhaseEndLine } from "./phaseCheck.ts";
import { parseCommandText } from "./skillBodyCommandText.ts";
import { buildSkillBody } from "./skillBodyEmitter.ts";
import { writeLoopWorkflowCopy } from "./writeLoopWorkflow.ts";
import { createFolder, getMaxFileLines } from "./skillBodyTestHelper.ts";

// The test file has a top-level const (test file form debt) and a line that eslint --fix would change.
function createFormRepo(): { repo: string; testText: string } {
    const repo = createFolder();
    // the wrapped comment is a line that the comment reflow would join
    const testText = "import { test } from \"node:test\";\n\n// this comment is wrapped over\n// two lines of the file\nlet one = 1\ntest(\"one\", () => { one++; });\n";
    writeFileSync(`${repo}/a.test.ts`, testText);
    return { repo, testText };
}

function assertTheLineNamesTheEarlierPhaseAndNoFileChanges(): void {
    const { repo, testText } = createFormRepo();
    const endLine = findPhaseEndLine(repo, DebtPhase.Rest)!;
    rmSync(readDebtPaths(repo).logPath);
    assert.match(endLine, /^run \/clear-debt-ratchet tests first to clear \d+ lines of test file form debt$/);
    assert.equal(readFileSync(`${repo}/a.test.ts`, "utf8"), testText);
}

function assertTheBodyOfABlockedCommandHoldsOnlyTheLine(): void {
    const { repo } = createFormRepo();
    const { logPath } = readDebtPaths(repo);
    const body = buildSkillBody("split 2", repo, logPath, getMaxFileLines());
    rmSync(logPath);
    assert.match(body, /Tell the user this line and do nothing else:\n\nrun \/clear-debt-ratchet tests first/);
    assert.ok(!body.includes("scriptPath"), body);
}

function assertAPhaseWithNoDebtHasNothingToDo(): void {
    const repo = createFolder();
    const endLine = findPhaseEndLine(repo, DebtPhase.Split);
    rmSync(readDebtPaths(repo).logPath);
    assert.equal(endLine, "nothing to do: the split phase has no debt");
}

// The split phase tried a.ts and gave up, then the run ended. A later command does not wait for it.
function assertAGivenUpFileDoesNotBlockALaterPhaseCommand(): void {
    const repo = createFolder();
    writeFileSync(`${repo}/a.ts`, `export function getOne(): number {\n${"    // x\n\n".repeat(80)}    return 1;\n}\n`);
    assert.match(findPhaseEndLine(repo, DebtPhase.Names)!, /^run \/clear-debt-ratchet split first/);
    writeLapState(repo, { ...createEmptyLapState(), triedSplitFiles: [`${repo}/a.ts`] });
    removeLapState(repo);
    const endLine = findPhaseEndLine(repo, DebtPhase.Names);
    // a split command gives the file a new try
    const splitEndLine = findPhaseEndLine(repo, DebtPhase.Split);
    rmSync(readDebtPaths(repo).logPath);
    assert.deepEqual([endLine, splitEndLine], ["nothing to do: the names phase has no debt", undefined]);
}

function assertTheWordAndTheNumbersReachTheLoop(): void {
    assert.deepEqual(parseCommandText("rest 6 3"), { onlyPhase: DebtPhase.Rest, maxHelpers: 6, filesPerAgent: 3 });
    const repo = createFolder();
    const copy = readFileSync(writeLoopWorkflowCopy(6, 3, repo, DebtPhase.Rest), "utf8");
    assert.ok(copy.includes("const onlyPhase = \"rest\"\n"), copy);
}

test("test_a_given_up_file_does_not_block_a_later_phase_command", { timeout: 120000 }, assertAGivenUpFileDoesNotBlockALaterPhaseCommand);
test("test_the_word_and_the_numbers_reach_the_loop", assertTheWordAndTheNumbersReachTheLoop);

// The real debt check must put a named test function in the tests phase.
function assertARealNamedTestFunctionIsInTheTestsPhase(): void {
    const repo = createFolder();
    writeFileSync(`${repo}/a.test.ts`, "import { test } from \"node:test\";\nimport { assertOne } from \"./b.ts\";\n\ntest(\"one\", assertOne);\n");
    findPhaseEndLine(repo, DebtPhase.Split);
    const { logPath } = readDebtPaths(repo);
    const log: DebtLog = JSON.parse(readFileSync(logPath, "utf8"));
    rmSync(logPath);
    assert.deepEqual(listTestFormFiles(log), [`${repo}/a.test.ts`]);
}

test("test_a_real_named_test_function_is_in_the_tests_phase", { timeout: 60000 }, assertARealNamedTestFunctionIsInTheTestsPhase);
test("test_the_line_names_the_earlier_phase_and_no_file_changes", { timeout: 60000 }, assertTheLineNamesTheEarlierPhaseAndNoFileChanges);
test("test_the_body_of_a_blocked_command_holds_only_the_line", { timeout: 60000 }, assertTheBodyOfABlockedCommandHoldsOnlyTheLine);
test("test_a_phase_with_no_debt_has_nothing_to_do", { timeout: 60000 }, assertAPhaseWithNoDebtHasNothingToDo);
