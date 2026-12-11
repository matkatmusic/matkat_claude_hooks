// test-helpers
import { spawnSync } from "node:child_process";
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { collectFixFacts, type FixFacts } from "./buildFixPrompt.ts";
import { formatFixPrompt } from "./formatFixPromptPart2.ts";

// The facts of a.ts, which has one verb message, with the given rename entries.
export function collectFactsOfA(repo: string, entries: { path: string; functionName: string }[]): FixFacts {
    writeFileSync(`${repo}/a.ts`, "x\n");
    const eslintMessages = [{ line: 1, column: 1, message: "Function names need a verb from FUNCTION_VERBS." }];
    const detail = { eslintLines: [1], eslintMessages, longCommentLines: [], lineCount: 1, missingTest: false };
    const sourceFacts = { exportedNames: ["thing", "getKept"], untestable: [], hasBlockedInitializer: false, exportedValues: [] };
    return collectFixFacts(`${repo}/a.ts`, repo, detail, sourceFacts, entries);
}

export function createRepo(): string {
    const repo = realpathSync(mkdtempSync(`${tmpdir()}/rename facts-`));
    spawnSync("git", ["init", "-q"], { cwd: repo });
    return repo;
}

// The lines of the file list of a prompt: all that comes before the first section.
export function listAllowedFileLines(facts: FixFacts): string[] {
    return formatFixPrompt(facts).split("\n## ")[0].split("\n- ").slice(1);
}
