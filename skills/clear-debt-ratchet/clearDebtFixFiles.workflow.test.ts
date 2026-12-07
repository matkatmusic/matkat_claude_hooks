#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildFixWorkflow, type FixWorkflowValues } from "./writeFixWorkflow.ts";
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
// interface FixReport {
//     exportedFunctionsToRename: string[];
//     notes: string;
// }
// interface WorkflowArgs {
//     logPath: string;
//     fixFiles: string[];
//     maxHelpers: number;
//     eslintProgramPath: string;
//     eslintConfigPath: string;
// }
interface WorkflowResult {
    // reports: { path: string; report: FixReport | null }[];
    // exportedFunctionsToRename: string[];
    filesWithoutReport: string[];
    fixedFileCount: number;
}
interface WorkflowRun {
    result: WorkflowResult;
    startedPaths: string[];
    prompts: string[];
    maxInFlight: number;
}
// function makeArgs(fixFiles: string[], maxHelpers: number): WorkflowArgs {
//     return { logPath: "/log.json", fixFiles, maxHelpers, eslintProgramPath: "/eslint", eslintConfigPath: "/eslint.config.js" };
// }
// function makeValues(fixFiles: string[], maxHelpers: number): FixWorkflowValues {
//     return { logPath: "/log.json", fixFiles, maxHelpers, eslintProgramPath: "/eslint", eslintConfigPath: "/eslint.config.js" };
// }
// function makeValues(fixFiles: string[], maxHelpers: number): FixWorkflowValues {
function makeValues(fixFiles: string[], maxHelpers: number, filesPerAgent = 1): FixWorkflowValues {
    const fixJobs: [string, string][] = [];
    for (const path of fixFiles)
        fixJobs.push([path, `${path}.prompt.md`]);
    // return { fixJobs, maxHelpers };
    return { fixJobs, maxHelpers, filesPerAgent };
}
function makeFilledWorkflow(values: FixWorkflowValues): string {
    const template = readFileSync(join(import.meta.dirname, "clearDebtFixFiles.workflow.js"), "utf8");
    return buildFixWorkflow(template, values);
}
// async function runWorkflow(args: WorkflowArgs, reportsByPath: Record<string, FixReport | null>): Promise<WorkflowRun> {
//     const workflowText = readFileSync(join(import.meta.dirname, "clearDebtFixFiles.workflow.js"), "utf8");
async function runWorkflow(values: FixWorkflowValues, pathsWithoutReport: string[] = []): Promise<WorkflowRun> {
    const workflowBody = makeFilledWorkflow(values).replace("export const meta", "const meta");
    const startedPaths: string[] = [];
    let inFlight = 0;
    let maxInFlight = 0;
    const prompts: string[] = [];
    async function agent(prompt: string, options: { label: string }): Promise<string | null> {
        const path = options.label.slice("fix:".length);
        startedPaths.push(path);
        prompts.push(prompt);
        inFlight = inFlight + 1;
        maxInFlight = Math.max(maxInFlight, inFlight);
        await new Promise((resolve) => setTimeout(resolve, 5));
        inFlight = inFlight - 1;
        // return reportsByPath[path];
        const hasNoReport = pathsWithoutReport.includes(path);
        if (hasNoReport)
            return null;
        return "done";
    }
    async function parallel(thunks: (() => Promise<unknown>)[]): Promise<unknown[]> {
        const promises: Promise<unknown>[] = [];
        for (const thunk of thunks)
            promises.push(thunk());
        return Promise.all(promises);
    }
    // The filled copy gets no args.
    const workflowFunction = new AsyncFunction("agent", "parallel", "phase", "log", workflowBody);
    const result = await workflowFunction(agent, parallel, () => {}, () => {});
    return { result, startedPaths, prompts, maxInFlight };
}
test("each agent prompt gives the read-file skill its prompt path in double quotes", async () => {
    // Setup: one file whose path holds a space.
    const run = await runWorkflow(makeValues(["/a b.ts"], 1));
    // Verification: the one-line prompt holds the skill call and the quoted path.
    assert.ok(run.prompts[0].includes(`/read-file "/a b.ts.prompt.md"`));
    assert.equal(run.prompts[0].includes("\n"), false);
});
// function makeReport(exportedFunctionsToRename: string[]): FixReport {
//     return { exportedFunctionsToRename, notes: "done" };
// }
const SEVEN_FILES = ["/a1.ts", "/a2.ts", "/a3.ts", "/a4.ts", "/a5.ts", "/a6.ts", "/a7.ts"];
// function makeReportsForFiles(files: string[]): Record<string, FixReport | null> {
//     const reportsByPath: Record<string, FixReport | null> = {};
//     for (const file of files)
//         reportsByPath[file] = makeReport([]);
//     return reportsByPath;
// }
test("one agent runs for each file in fixFiles", async () => {
    // Setup: 7 files and 3 helpers.
    // Action: run the workflow.
    const run = await runWorkflow(makeValues(SEVEN_FILES, 3));
    // Verification: each file got exactly one agent.
    assert.deepEqual([...run.startedPaths].sort(), SEVEN_FILES);
});
test("no more agents run at the same time than maxHelpers, and the pool is used", async () => {
    // Setup: 7 files and 3 helpers.
    // Action: run the workflow.
    const run = await runWorkflow(makeValues(SEVEN_FILES, 3));
    // Verification: 3 agents ran at the same time, never more.
    assert.equal(run.maxInFlight, 3);
});
test("with fewer files than maxHelpers, only one agent per file runs", async () => {
    // Setup: 2 files and 5 helpers.
    // Action: run the workflow.
    const twoFiles = ["/b1.ts", "/b2.ts"];
    const run = await runWorkflow(makeValues(twoFiles, 5));
    // Verification: 2 agents ran, each for its own file.
    assert.equal(run.startedPaths.length, 2);
    assert.equal(run.maxInFlight, 2);
});
// Obsolete: the workflow returns no reports and no rename list. They are too large, and the debt log holds the renames.
// test("the result lists each file with its report", async () => {
//     // Setup: 3 files, each with its own report.
//     const files = ["/c1.ts", "/c2.ts", "/c3.ts"];
//     const reportsByPath: Record<string, FixReport | null> = { "/c1.ts": makeReport([]), "/c2.ts": makeReport(["getX"]), "/c3.ts": makeReport([]) };
//     // Action: run the workflow.
//     const run = await runWorkflow(makeArgs(files, 2), reportsByPath);
//     // Verification: the result holds one entry for each file with the report of that file.
//     assert.equal(run.result.reports.length, 3);
//     for (const entry of run.result.reports)
//         assert.deepEqual(entry.report, reportsByPath[entry.path]);
// });
// test("the result lists every exported function that needs a new name", async () => {
//     // Setup: 2 files whose reports list 2 and 1 exported functions.
//     const files = ["/d1.ts", "/d2.ts"];
//     const reportsByPath: Record<string, FixReport | null> = { "/d1.ts": makeReport(["foo", "bar"]), "/d2.ts": makeReport(["baz"]) };
//     // Action: run the workflow.
//     const run = await runWorkflow(makeArgs(files, 2), reportsByPath);
//     // Verification: the 3 names are in the result.
//     assert.deepEqual([...run.result.exportedFunctionsToRename].sort(), ["bar", "baz", "foo"]);
// });
test("the result holds only the number of fixed files and the files without a report", async () => {
    // Setup: 3 files whose agents all end.
    // Action: run the workflow.
    const run = await runWorkflow(makeValues(["/c1.ts", "/c2.ts", "/c3.ts"], 2));
    // Verification: the result holds a count and an empty list, and nothing else.
    assert.deepEqual(run.result, { filesWithoutReport: [], fixedFileCount: 3 });
});
test("a file whose agent gave no report is listed in filesWithoutReport", async () => {
    // Setup: 2 files; the agent of the second file gives no report.
    // Action: run the workflow.
    const run = await runWorkflow(makeValues(["/e1.ts", "/e2.ts"], 2), ["/e2.ts"]);
    // Verification: only the second file is listed, and it does not count as fixed.
    assert.deepEqual(run.result, { filesWithoutReport: ["/e2.ts"], fixedFileCount: 1 });
});
// The prompt files that each agent message names, in the order of the message.
function listPromptPathsByAgent(prompts: string[]): string[][] {
    const groups: string[][] = [];
    for (const prompt of prompts) {
        const group: string[] = [];
        for (const match of prompt.matchAll(/\/read-file "([^"]+)"/g))
            group.push(match[1]);
        groups.push(group);
    }
    return groups;
}
function listPromptPaths(files: string[]): string[] {
    const promptPaths: string[] = [];
    for (const file of files)
        promptPaths.push(`${file}.prompt.md`);
    return promptPaths;
}
const GROUPS_OF_THREE = [["/a1.ts", "/a2.ts", "/a3.ts"], ["/a4.ts", "/a5.ts", "/a6.ts"], ["/a7.ts"]];
test("with 3 files per agent, groups follow the fix list order and the last group is smaller", async () => {
    // Action: 7 files, 3 helpers, 3 files per agent.
    const run = await runWorkflow(makeValues(SEVEN_FILES, 3, 3));
    // Verification: no file is lost, no file is there twice.
    const expected = [listPromptPaths(GROUPS_OF_THREE[0]), listPromptPaths(GROUPS_OF_THREE[1]), listPromptPaths(GROUPS_OF_THREE[2])];
    assert.deepEqual(listPromptPathsByAgent(run.prompts), expected);
    assert.equal(run.result.fixedFileCount, 7);
});
test("workers that run at the same time never take the same file", async () => {
    // Action: 7 files, 3 helpers, 2 files per agent.
    const run = await runWorkflow(makeValues(SEVEN_FILES, 3, 2));
    // Verification: 4 agents, at most 3 at once, each prompt file one time.
    assert.equal(run.prompts.length, 4);
    assert.equal(run.maxInFlight, 3);
    assert.deepEqual(listPromptPathsByAgent(run.prompts).flat(), listPromptPaths(SEVEN_FILES));
});
test("with more files per agent than files, one agent gets all files", async () => {
    const run = await runWorkflow(makeValues(["/b1.ts", "/b2.ts"], 4, 9));
    assert.deepEqual(listPromptPathsByAgent(run.prompts), [listPromptPaths(["/b1.ts", "/b2.ts"])]);
});
test("with more helpers than groups, no agent starts with zero files", async () => {
    const run = await runWorkflow(makeValues(["/b1.ts", "/b2.ts", "/b3.ts", "/b4.ts"], 5, 2));
    assert.equal(run.prompts.length, 2);
    assert.deepEqual(listPromptPathsByAgent(run.prompts).flat().length, 4);
});
test("every file of a group whose agent gave no report is listed in filesWithoutReport", async () => {
    // Setup: the agent of the second group gives no report.
    const run = await runWorkflow(makeValues(SEVEN_FILES, 1, 3), ["/a4.ts"]);
    assert.deepEqual(run.result, { filesWithoutReport: GROUPS_OF_THREE[1], fixedFileCount: 4 });
});
test("an empty fixFiles list starts no agent", async () => {
    // Setup: no files.
    // Action: run the workflow.
    const run = await runWorkflow(makeValues([], 4));
    // Verification: no agent ran and the result lists nothing.
    assert.equal(run.startedPaths.length, 0);
    // assert.deepEqual(run.result.reports, []);
    assert.deepEqual(run.result, { filesWithoutReport: [], fixedFileCount: 0 });
});
test("a path with quotes, backslashes, dollar signs and backticks reaches its agent unchanged", async () => {
    // Setup: paths with characters that can break a filled copy.
    const files = [`/a"b'.ts`, "/c\\d.ts", "/$&$1${e}.ts", "/f`g.ts", "/__MAX_HELPERS__.ts"];
    // Action: run the workflow.
    const run = await runWorkflow(makeValues(files, 1));
    // Verification: the agents got the exact paths.
    assert.deepEqual(run.startedPaths, files);
});
test("the filled copy starts with the meta statement", () => {
    // The Workflow tool refuses a script whose first statement is not meta.
    assert.ok(makeFilledWorkflow(makeValues([], 1)).startsWith("export const meta = {"));
});
test("a placeholder that has no value throws", () => {
    assert.throws(() => buildFixWorkflow("const other = __OTHER_VALUE__", makeValues([], 1)), /__OTHER_VALUE__/);
});
// Old lines, from when the workflow got its values as args.
//     const workflowBody = workflowText.replace("export const meta", "const meta");
//     async function agent(prompt: string, options: { label: string }): Promise<FixReport | null> {
//     const workflowFunction = new AsyncFunction("args", "agent", "parallel", "phase", "log", workflowBody);
//     const result = await workflowFunction(args, agent, parallel, () => {}, () => {});
//     const run = await runWorkflow(makeArgs(SEVEN_FILES, 3), makeReportsForFiles(SEVEN_FILES));
//     const run = await runWorkflow(makeArgs(twoFiles, 5), makeReportsForFiles(twoFiles));
// test("a file whose agent gave no report is listed in filesWithoutReport", async () => {
//     const files = ["/e1.ts", "/e2.ts"];
//     const reportsByPath: Record<string, FixReport | null> = { "/e1.ts": makeReport([]), "/e2.ts": null };
//     const run = await runWorkflow(makeArgs(files, 2), reportsByPath);
//     // Verification: only the second file is listed.
//     assert.deepEqual(run.result.filesWithoutReport, ["/e2.ts"]);
// });
//     const run = await runWorkflow(makeArgs([], 4), {});
