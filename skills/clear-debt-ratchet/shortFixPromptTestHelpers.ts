// test-helpers
import { strict as assert } from "node:assert";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { collectFixFacts, type FixFacts } from "./buildFixPrompt.ts";
import { createDetail, createRepo, createSourceFacts, type Detail } from "./buildFixPromptTestHelpers.ts";
import { listTestFileMessages } from "./debtPhases.ts";
import { getPromptsFolder } from "./fixWorkflowFolder.ts";
import { getStopRuleLines } from "./formatCheckSection.ts";
import { formatFixPrompt } from "./formatFixPromptPart2.ts";
import type { DebtLog } from "./orderDebtFixes.ts";
import { createFormRepo } from "./startLapPhasesTestHelpers.ts";

export function getOtherMessage(): string {
    return "Use a for loop: other-rule-message";
}

export function getVerbMessage(): string {
    return "Function names need a verb from FUNCTION_VERBS in the eslint.config.js of the debt-ratchet folder.";
}

// The first form message is for .ts files, the last one for .py files.
export function createMixedDetail(sourcePath: string): Detail {
    const formMessage = listTestFileMessages()[sourcePath.endsWith(".py") ? 2 : 0];
    const eslintMessages = [{ line: 1, column: 1, message: formMessage }, { line: 2, column: 1, message: getOtherMessage() }];
    return createDetail({ eslintMessages, longCommentLines: [2], missingTest: true });
}

export function listSectionTitles(prompt: string): string[] {
    const titles: string[] = [];
    for (const line of prompt.split("\n")) {
        const isTitle = line.startsWith("## ");
        if (isTitle)
            titles.push(line);
    }
    return titles;
}

export function collectRestFacts(repo: string, path: string, detail: Detail, exportedNames: string[] = []): FixFacts {
    return collectFixFacts(`${repo}/${path}`, repo, detail, createSourceFacts({ exportedNames }), []);
}

export function createRepeatedDetail(messageCount: number): Detail {
    const eslintMessages: { line: number; column: number; message: string }[] = [];
    for (let index = 0; index < messageCount; index++)
        eslintMessages.push({ line: 1, column: 1, message: `rule-message-${index}` });
    return createDetail({ eslintMessages });
}

// b.test.ts has one form message and one message of a later phase.
export function createMixedFormRepo(): { repo: string; log: DebtLog } {
    const { repo, log } = createFormRepo();
    log.details["b.test.ts"].eslintMessages!.push({ line: 1, column: 1, message: getOtherMessage() });
    writeFileSync(`${repo}/log.json`, JSON.stringify(log));
    return { repo, log };
}

export function readFirstPrompt(repo: string): string {
    const promptsFolder = getPromptsFolder(repo);
    return readFileSync(`${promptsFolder}/${readdirSync(promptsFolder)[0]}`, "utf8");
}

// The prompt runs the command again and again until the stop rule.
export function assertPromptHoldsLoop(prompt: string, checkCommand: string): void {
    assert.ok(prompt.includes(checkCommand));
    assert.ok(prompt.includes(getStopRuleLines(checkCommand).join("\n")));
    assert.ok(prompt.includes(`${checkCommand} --all`));
    assert.equal(prompt.includes("## eslint messages"), false);
}

export function assertPromptSizeIsSteady(path: string): void {
    const repo = createRepo({ [path]: "x\n" });
    const oneMessagePrompt = formatFixPrompt(collectRestFacts(repo, path, createRepeatedDetail(1)));
    const manyMessagesPrompt = formatFixPrompt(collectRestFacts(repo, path, createRepeatedDetail(200)));
    assert.equal(manyMessagesPrompt.length, oneMessagePrompt.length);
}
