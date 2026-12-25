// test-helpers Repos for the work type arguments of writeDebtPrompts.ts.
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { createRepoWithFiles } from "./debtCommandsTestHelpers.ts";
import { writePromptTextsOfRepo } from "./writeDebtPromptsTestHelpers.ts";

function buildLongFunction(): string {
    const bodyLines: string[] = [];
    for (let index = 0; index < 20; index++)
        bodyLines.push(`    total += ${index};`);
    return ["export function getLong(): number {", "    let total = 0;", ...bodyLines, "    return total;", "}", ""].join("\n");
}

export function buildMixedRepoFiles(): Record<string, string> {
    const testFile = "import { test } from \"node:test\";\n\ntest(\"a\", () => {});\n";
    return {
        "a.ts": `export function alpha(): number {\n    return 1;\n}\n\n${buildLongFunction()}`,
        "a.test.ts": testFile,
        "aTestHelpers.ts": "// test-helpers\nexport function getOne(): number {\n    return 1;\n}\n",
    };
}

export function buildLongFileRepoFiles(): Record<string, string> {
    const functions: string[] = [];
    for (let index = 0; index < 60; index++)
        functions.push(`export function getValue${index}(): number {\n    return ${index};\n}`);
    return { ...buildMixedRepoFiles(), "a.ts": `${functions.join("\n")}\n${buildLongFunction()}` };
}

export function readCheckOutput(repoFiles: Record<string, string>, programArguments: string[]): string {
    const repo = createRepoWithFiles(repoFiles);
    const script = join(import.meta.dirname, "..", "skills", "clear-debt-ratchet", "checkDebt.ts");
    return spawnSync("bun", [script, ...programArguments], { cwd: repo, encoding: "utf8" }).stdout;
}

export function readPromptOfSource(repoFiles: Record<string, string>, extraArguments: string[]): string {
    const promptTexts = writePromptTextsOfRepo(repoFiles, extraArguments);
    for (const promptText of Object.values(promptTexts)) {
        const isOfSource = promptText.startsWith("Fix the style debt of one file: <repo>/a.ts\n");
        if (isOfSource)
            return promptText;
    }
    throw new Error(`no prompt for a.ts in ${Object.keys(promptTexts).join(", ")}`);
}
