// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildFixWorkflow } from "./writeFixWorkflow.ts";
import { createFilledWorkflow, createValues, executeWorkflow } from "./fixWorkflowTestHelper.ts";
import { getGroupsOfThree, getSevenFiles, listPromptPaths, listPromptPathsByAgent } from "./clearDebtFixFiles.workflowTestHelpers.ts";
// async function assertPromptQuotesReadFilePath(): Promise<void> {
//     // Setup: one file whose path holds a space.
//     const run = await executeWorkflow(createValues(["/a b.ts"], 1));
//     // Verification: the one-line prompt holds the skill call and the quoted path.
//     assert.ok(run.prompts[0].includes(`/read-file "/a b.ts.prompt.md"`));
//     assert.equal(run.prompts[0].includes("\n"), false);
// }
// test("each agent prompt gives the read-file skill its prompt path in double quotes", assertPromptQuotesReadFilePath);
test("the prompt gives the read instruction one time and lists each of 3 paths one time, in order", async () => {
    // Setup: 3 files for one agent.  Action: run the workflow.
    const run = await executeWorkflow(createValues(["/a b.ts", "/c.ts", "/d.ts"], 1, 3));
    // // Verification: the read instruction is there one time.
    // assert.equal(run.prompts[0].split("/read-file <path>").length - 1, 1);
    // // Verification: the plugin prefix note is there one time.
    // assert.equal(run.prompts[0].split("taskTools:read-file").length - 1, 1);
    // The agent type has no Skill tool: the prompt asks for Read with offset and limit, and for no skill.
    assert.equal(run.prompts[0].includes("read-file"), false);
    assert.ok(run.prompts[0].includes("offset"));
    assert.deepEqual(run.agentTypes, ["matkat-hooks:code-fixer"]);
    // Verification: the list after "Paths:" holds each prompt path one time, in order.
    assert.deepEqual(run.prompts[0].split("\nPaths:\n")[1]?.split("\n"), ["/a b.ts.prompt.md", "/c.ts.prompt.md", "/d.ts.prompt.md"]);
});
// The workflow reads no "left for you" line now.
// test("the result holds the left for you lines of the helpers", async () => {
//     // Setup: the helper of one file writes one such line.  Action: run the workflow.
//     const run = await executeWorkflow(createValues(["/a.ts"], 1), [], { "/a.ts": "done\nleft for you: /a.ts: reason" });
//     assert.deepEqual(run.result.leftForYouLines, ["left for you: /a.ts: reason"]);
// });
test("test_the_last_fix_group_gets_the_scan_lines", async () => {
    const answer = { scanResult: "ran", programError: "" };
    const run = await executeWorkflow(createValues(["/a1.ts", "/a2.ts", "/a3.ts"], 3), [], { "/a3.ts": answer }, { scanLines: ["scan-line-x"], scanSchema: {} });
    assert.equal(run.prompts.join("\n").split("scan-line-x").length - 1, 1);
    assert.ok(run.prompts.at(-1)!.includes("scan-line-x"));
    assert.equal(run.result.fixedFileCount, 3);
    assert.equal((run.result as unknown as { scanResult: string }).scanResult, "ran");
});

test("one agent runs for each file in fixFiles", async () => {
    // Setup: 7 files and 3 helpers.  Action: run the workflow.
    const run = await executeWorkflow(createValues(getSevenFiles(), 3));
    // Verification: each file got exactly one agent.
    assert.deepEqual([...run.startedPaths].sort(), getSevenFiles());
});
test("no more agents run at the same time than maxHelpers, and the pool is used", async () => {
    // Setup: 7 files and 3 helpers.  Action: run the workflow.
    const run = await executeWorkflow(createValues(getSevenFiles(), 3));
    // Verification: 3 agents ran at the same time, never more.
    assert.equal(run.maxInFlight, 3);
});
test("with fewer files than maxHelpers, only one agent per file runs", async () => {
    // Setup: 2 files and 5 helpers.  Action: run the workflow.
    const twoFiles = ["/b1.ts", "/b2.ts"];
    const run = await executeWorkflow(createValues(twoFiles, 5));
    // Verification: 2 agents ran, each for its own file.
    assert.equal(run.startedPaths.length, 2);
    assert.equal(run.maxInFlight, 2);
});
// The workflow returns no reports.
test("the result holds only the number of fixed files and the files without a report", async () => {
    // Setup: 3 files whose agents all end.  Action: run the workflow.
    const run = await executeWorkflow(createValues(["/c1.ts", "/c2.ts", "/c3.ts"], 2));
    // Verification: the result holds a count and one empty list, and nothing else.
    // assert.deepEqual(run.result, { filesWithoutReport: [], fixedFileCount: 3, leftForYouLines: [] });
    assert.deepEqual(run.result, { filesWithoutReport: [], fixedFileCount: 3 });
});
test("a file whose agent gave no report is listed in filesWithoutReport", async () => {
    // Setup: 2 files; the agent of the second file gives no report.  Action: run the workflow.
    const run = await executeWorkflow(createValues(["/e1.ts", "/e2.ts"], 2), ["/e2.ts"]);
    // Verification: only the second file is listed, and it does not count as fixed.
    // assert.deepEqual(run.result, { filesWithoutReport: ["/e2.ts"], fixedFileCount: 1, leftForYouLines: [] });
    assert.deepEqual(run.result, { filesWithoutReport: ["/e2.ts"], fixedFileCount: 1 });
});
test("with 3 files per agent, groups follow the fix list order and the last group is smaller", async () => {
    // Action: 7 files, 3 helpers, 3 files per agent.
    const run = await executeWorkflow(createValues(getSevenFiles(), 3, 3));
    // Verification: no file is lost, no file is there twice.
    const groupsOfThree = getGroupsOfThree();
    const expected = [listPromptPaths(groupsOfThree[0]), listPromptPaths(groupsOfThree[1]), listPromptPaths(groupsOfThree[2])];
    assert.deepEqual(listPromptPathsByAgent(run.prompts), expected);
    assert.equal(run.result.fixedFileCount, 7);
});
test("workers that run at the same time never take the same file", async () => {
    // Action: 7 files, 3 helpers, 2 files per agent.
    const run = await executeWorkflow(createValues(getSevenFiles(), 3, 2));
    // Verification: 4 agents, at most 3 at once, each prompt file one time.
    assert.equal(run.prompts.length, 4);
    assert.equal(run.maxInFlight, 3);
    assert.deepEqual(listPromptPathsByAgent(run.prompts).flat(), listPromptPaths(getSevenFiles()));
});
test("with more files per agent than files, one agent gets all files", async () => {
    const run = await executeWorkflow(createValues(["/b1.ts", "/b2.ts"], 4, 9));
    assert.deepEqual(listPromptPathsByAgent(run.prompts), [listPromptPaths(["/b1.ts", "/b2.ts"])]);
});
test("with more helpers than groups, no agent starts with zero files", async () => {
    const run = await executeWorkflow(createValues(["/b1.ts", "/b2.ts", "/b3.ts", "/b4.ts"], 5, 2));
    assert.equal(run.prompts.length, 2);
    assert.deepEqual(listPromptPathsByAgent(run.prompts).flat().length, 4);
});
test("every file of a group whose agent gave no report is listed in filesWithoutReport", async () => {
    // Setup: the agent of the second group gives no report.
    const run = await executeWorkflow(createValues(getSevenFiles(), 1, 3), ["/a4.ts"]);
    // assert.deepEqual(run.result, { filesWithoutReport: getGroupsOfThree()[1], fixedFileCount: 4, leftForYouLines: [] });
    assert.deepEqual(run.result, { filesWithoutReport: getGroupsOfThree()[1], fixedFileCount: 4 });
});
test("an empty fixFiles list starts no agent", async () => {
    // Setup: no files.  Action: run the workflow.
    const run = await executeWorkflow(createValues([], 4));
    // Verification: no agent ran and the result lists nothing.
    assert.equal(run.startedPaths.length, 0);
    // assert.deepEqual(run.result, { filesWithoutReport: [], fixedFileCount: 0, leftForYouLines: [] });
    assert.deepEqual(run.result, { filesWithoutReport: [], fixedFileCount: 0 });
});
test("a path with quotes, backslashes, dollar signs and backticks reaches its agent unchanged", async () => {
    // Setup: paths with characters that can break a filled copy.
    const files = [`/a"b'.ts`, "/c\\d.ts", "/$&$1${e}.ts", "/f`g.ts", "/__MAX_HELPERS__.ts"];
    // Action: run the workflow.
    const run = await executeWorkflow(createValues(files, 1));
    // Verification: the agents got the exact paths.
    assert.deepEqual(run.startedPaths, files);
});
test("the filled copy starts with the meta statement", () => {
    // The Workflow tool refuses a script whose first statement is not meta.
    assert.ok(createFilledWorkflow(createValues([], 1)).startsWith("export const meta = {"));
});
test("a placeholder that has no value throws", () => {
    function buildWithMissingPlaceholder(): string {
        return buildFixWorkflow("const other = __OTHER_VALUE__", createValues([], 1));
    }
    assert.throws(buildWithMissingPlaceholder, /__OTHER_VALUE__/);
});
