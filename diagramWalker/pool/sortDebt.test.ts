import { expect, test } from "bun:test";
import { buildMinimalSourceText, createRepoWithFiles, executeDebtCommand } from "../debtCommandsTestHelpers.ts";
import { addAttentionLines } from "./attentionList.ts";
import { sortDebtIntoQueues } from "./sortDebt.ts";
import { buildEmptyQueues, buildLogOfFile, buildTwinLog, createStartedRepo, readQueues } from "./sortDebtTestHelpers.ts";
import { getPoolFolder, readJobs, readLines } from "./workFiles.ts";

// test("test_sortDebt_writes_all_7_queues_for_an_empty_log", () => {
test("test_sortDebt_writes_the_queue_of_each_work_type_for_an_empty_log", () => {
    // Sort a log with no debt.
    const repoFolder = createStartedRepo();
    sortDebtIntoQueues(repoFolder, { files: {}, total: 0, details: {} }, 10);
    // Each queue is there and empty. The job list has no job.
    expect(readQueues(repoFolder)).toEqual(buildEmptyQueues());
    expect(readJobs(repoFolder)).toEqual([]);
});

test("test_sortDebt_sends_the_exception_list_lines_to_needsAttention_and_no_queue", () => {
    const repoFolder = createStartedRepo();
    const exceptionsPath = "/repo/.claude_hooks/debt-ratchet/twinExceptions.json";
    const messages = ["Stale twinExceptions.json entry: first", "Stale twinExceptions.json entry: second"];
    sortDebtIntoQueues(repoFolder, buildLogOfFile(exceptionsPath, messages, 5, false), 10);
    expect(readQueues(repoFolder)).toEqual(buildEmptyQueues());
    expect(readLines(`${getPoolFolder(repoFolder)}/needsAttention.txt`)).toContain(`${exceptionsPath}\tother\t${messages[0]}; ${messages[1]}`);
});

test("test_sortDebt_stops_adding_twin_files_at_150_lines", () => {
    const repoFolder = createStartedRepo();
    sortDebtIntoQueues(repoFolder, buildTwinLog(101), 10);
    const queued = readQueues(repoFolder).sameFunctionName;
    // two lines of each file, and a job takes all lines of its file
    expect(queued.length).toBe(150);
    expect(queued.join("\n")).not.toContain("/f075.ts");
});

test("test_sortDebt_puts_each_line_in_the_queue_of_its_type", () => {
    // One file has debt of each type and is over the line limit.
    const repoFolder = createStartedRepo();
    const messages = ['The filename "a.ts" is bad', "Function names need a verb", "Function 'x' has too many lines (60). Maximum allowed is 50.", 'test name "x" is bad', "No global variables"];
    sortDebtIntoQueues(repoFolder, buildLogOfFile("/a.ts", messages, 20, true), 10);
    expect(readQueues(repoFolder)).toEqual({
        ...buildEmptyQueues(),
        fileName: [`/a.ts: ${messages[0]}`],
        longFile: ["/a.ts: 20 lines, the limit is 10"],
        functionName: [`/a.ts: ${messages[1]}`],
        longFunction: [`/a.ts: ${messages[2]}`],
        // testName: [`/a.ts: ${messages[3]}`],
        // missingTest: ["/a.ts: missing test"],
        // other: [`/a.ts: ${messages[4]}`],
        testDebt: ["/a.ts: missing test", `/a.ts: ${messages[3]}`],
        topLevelFileDebt: [`/a.ts: ${messages[4]}`],
    });
});

test("test_sortDebt_fills_only_the_fileName_queue_for_a_file_name_log", () => {
    // A file name log of a file that is also over the line limit.
    const repoFolder = createStartedRepo();
    const log = buildLogOfFile("/a.ts", ['The filename "a.ts" is bad'], 20, false);
    sortDebtIntoQueues(repoFolder, { ...log, isFileNameLayer: true }, 10);
    expect(readQueues(repoFolder)).toEqual({ ...buildEmptyQueues(), fileName: ['/a.ts: The filename "a.ts" is bad'] });
});

test("test_sortDebt_leaves_out_a_file_and_type_on_the_needs_attention_list", () => {
    // The missing test of a.ts is on the list. Its other debt is not.
    const repoFolder = createStartedRepo();
    addAttentionLines(repoFolder, ["/a.ts: missing test"], "reason");
    sortDebtIntoQueues(repoFolder, buildLogOfFile("/a.ts", ["No global variables"], 5, true), 10);
    // expect(readQueues(repoFolder)).toEqual({ ...buildEmptyQueues(), other: ["/a.ts: No global variables"] });
    expect(readQueues(repoFolder)).toEqual({ ...buildEmptyQueues(), topLevelFileDebt: ["/a.ts: No global variables"] });
});

test("test_sortDebt_leaves_out_a_long_file_on_the_list_after_its_line_count_changed", () => {
    // List the file at 400 lines, then sort it at 20 lines.
    const repoFolder = createStartedRepo();
    addAttentionLines(repoFolder, ["/a.ts: 400 lines, the limit is 10"], "reason");
    sortDebtIntoQueues(repoFolder, buildLogOfFile("/a.ts", [], 20, false), 10);
    expect(readQueues(repoFolder)).toEqual(buildEmptyQueues());
});

test("test_sortDebt_keeps_two_equal_lines", () => {
    // Two equal messages on different source lines give two equal debt lines.
    const repoFolder = createStartedRepo();
    sortDebtIntoQueues(repoFolder, buildLogOfFile("/a.ts", ["No global variables", "No global variables"], 5, false), 10);
    // expect(readQueues(repoFolder).other).toEqual(["/a.ts: No global variables", "/a.ts: No global variables"]);
    expect(readQueues(repoFolder).topLevelFileDebt).toEqual(["/a.ts: No global variables", "/a.ts: No global variables"]);
});

test("test_sortDebt_prints_the_count_of_each_non_empty_queue", () => {
    // A real repo with one source file that has no test.
    const repo = createRepoWithFiles({ "getValue.ts": buildMinimalSourceText() });
    executeDebtCommand("findDebtLog.ts", [repo]);
    executeDebtCommand("pool/attentionList.ts", ["start", repo]);
    // expect(executeDebtCommand("pool/sortDebt.ts", [repo]).stdout).toBe("missingTest 1\n");
    expect(executeDebtCommand("pool/sortDebt.ts", [repo]).stdout).toBe("testDebt 1\n");
});
