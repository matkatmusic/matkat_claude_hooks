// test-helpers
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { createDetail, createRepo, type Detail } from "./buildFixPromptTestHelpers.ts";
import { writePromptFiles } from "./writePromptFiles.ts";

export interface MissingTestRun {
    repo: string;
    promptTexts: string[];
}

export function getDebtMessages(): { line: number; column: number; message: string }[] {
    return [{ line: 1, column: 1, message: "debt" }];
}

// A package whose test script runs claude plugin test: a new test file there ends in .spec.ts.
export function getPluginTestPackage(): Record<string, string> {
    return { "package.json": '{"scripts":{"test":"claude plugin test ."}}' };
}

function getSourceText(sourceFile: string): string {
    const isPython = sourceFile.endsWith(".py");
    return isPython ? "def getA():\n    return 1\n" : "export function getA() { return 1; }\n";
}

// The debt log says missingTest is true for the source file. The other files are in the repo only.
export function writePromptsOfMissingTest(otherFiles: Record<string, string>, sourceFile: string, asksForPicks = false, detailValues: Partial<Detail> = {}): MissingTestRun {
    const repo = createRepo({ [sourceFile]: getSourceText(sourceFile), ...otherFiles });
    const detail = createDetail({ missingTest: true, ...detailValues });
    const log = { files: { [sourceFile]: 1 }, total: 1, details: { [sourceFile]: detail } };
    const jobs = writePromptFiles(repo, log, [sourceFile], {}, undefined, [], asksForPicks);
    const promptTexts: string[] = [];
    for (const [, promptPath] of jobs)
        promptTexts.push(readFileSync(promptPath, "utf8"));
    return { repo, promptTexts };
}

// One prompt file exists, it names the exact test path, and the list of files it allows holds that path.
export function assertPromptNamesNewTest(run: MissingTestRun, expectedTestFile: string): void {
    assert.equal(run.promptTexts.length, 1);
    const expectedTestPath = `${run.repo}/${expectedTestFile}`;
    const prompt = run.promptTexts[0];
    assert.ok(prompt.includes("## New test file"));
    assert.ok(prompt.includes(expectedTestPath));
    assert.ok(prompt.split("\n").includes(`- ${expectedTestPath}`));
}

export function assertPromptHasNoNewTestSection(run: MissingTestRun): void {
    for (const prompt of run.promptTexts)
        assert.equal(prompt.includes("## New test file"), false);
}
