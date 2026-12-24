import { test } from "node:test";
import { strict as assert } from "node:assert";
import { unlinkSync } from "node:fs";
import { join } from "node:path";
import { WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { executeDebtCommand } from "../debtCommandsTestHelpers.ts";
import { executeJobCheck } from "./checkJobTestHelpers.ts";
import { addRenameLeftovers } from "./releaseWork.ts";
import { buildLeftoverLine, createEmptyPoolRepo, createLeftoverJobRepo, executeJobTextWalk, getLeftoverText, readAttention, readLeftoverQueue } from "./renameLeftoverTestHelpers.ts";
import { sortDebtIntoQueues } from "./sortDebt.ts";
import { popNextWork } from "./takeWork.ts";
import { getQueuePath, writeLines } from "./workFiles.ts";

test("test_a_leftover_line_is_queued_one_time_and_keeps_the_earlier_lines", () => {
    const repo = createEmptyPoolRepo();
    const first = buildLeftoverLine(join(repo, "a.py"), 1, "one");
    const second = buildLeftoverLine(join(repo, "a.py"), 2, "two");
    addRenameLeftovers(repo, [first]);
    addRenameLeftovers(repo, [first, second]);
    assert.deepEqual(readLeftoverQueue(repo), [first, second]);
});

test("test_a_leftover_without_a_line_goes_to_the_attention_list_and_not_to_the_queue", () => {
    const repo = createEmptyPoolRepo();
    addRenameLeftovers(repo, [`${join(repo, "a.py")}: does not parse. The rename did not read it.`]);
    assert.deepEqual(readLeftoverQueue(repo), []);
    assert.match(readAttention(repo).join("\n"), /a\.py\trenameLeftover\tdoes not parse/);
});

test("test_a_later_debt_sort_keeps_the_leftover_queue", () => {
    const repo = createEmptyPoolRepo();
    const line = buildLeftoverLine(join(repo, "a.py"), 1, "one");
    addRenameLeftovers(repo, [line]);
    sortDebtIntoQueues(repo, { files: {}, total: 0, details: {}, exportedFunctionsToRename: [] }, 300);
    assert.deepEqual(readLeftoverQueue(repo), [line]);
});

test("test_the_start_of_a_walk_empties_the_leftover_queue", () => {
    const repo = createEmptyPoolRepo();
    writeLines(getQueuePath(repo, WorkType.RenameLeftover), [buildLeftoverLine(join(repo, "a.py"), 1, "old run")]);
    executeDebtCommand("pool/attentionList.ts", ["start", repo]);
    assert.deepEqual(readLeftoverQueue(repo), []);
});

test("test_a_leftover_job_holds_only_its_file", () => {
    const repo = createEmptyPoolRepo();
    addRenameLeftovers(repo, [buildLeftoverLine(join(repo, "a.py"), 1, "one")]);
    const job = popNextWork(repo, "walk1", "chat1", WorkType.RenameLeftover);
    assert.deepEqual(job?.heldPaths, [join(repo, "a.py")]);
});

test("test_the_walker_gives_the_agent_the_line_with_its_braces_unchanged", () => {
    const repo = createLeftoverJobRepo("a.py", "x = 1\n", getLeftoverText());
    const printed = executeJobTextWalk(repo);
    assert.ok(printed.includes("A program renamed a function. These lines still have the old name."), printed);
    assert.ok(printed.includes(`Line 1: ${getLeftoverText()}`), printed);
});

test("test_the_check_fails_while_the_line_stays_and_shows_braces_unchanged", () => {
    const repo = createLeftoverJobRepo("a.py", `x = 1\n  ${getLeftoverText()}\n`, getLeftoverText());
    const run = executeJobCheck(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(run.stdout.trim(), `a.py: the old name \`get_x\` is still in this line: ${getLeftoverText()}`);
});

test("test_the_check_passes_when_the_line_changed", () => {
    const repo = createLeftoverJobRepo("a.py", "name = 'getX'\n", "name = 'get_x'");
    assert.equal(executeJobCheck(repo).stdout, "");
});

test("test_the_check_passes_when_the_file_is_gone", () => {
    const repo = createLeftoverJobRepo("a.py", "name = 'get_x'\n", "name = 'get_x'");
    unlinkSync(join(repo, "a.py"));
    assert.equal(executeJobCheck(repo).stdout, "");
});

test("test_the_check_reads_a_leftover_line_of_a_toml_file", () => {
    const repo = createLeftoverJobRepo("pyproject.toml", "run = \"a:get_x\"\n", "run = \"a:get_x\"");
    assert.match(executeJobCheck(repo).stdout, /still in this line/);
});
