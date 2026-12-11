// test-helpers
import { spawnSync } from "node:child_process";
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { collectFixFacts, type FixFacts } from "./buildFixPrompt.ts";

// The facts of a file that exports LIMIT and NAME, with one debt message on each given line.
export function collectFactsOfValues(debtLines: number[]): FixFacts {
    const repo = realpathSync(mkdtempSync(`${tmpdir()}/value facts-`));
    spawnSync("git", ["init", "-q"], { cwd: repo });
    writeFileSync(`${repo}/a.ts`, "export const LIMIT = 1;\nexport const NAME = 2;\n");
    const eslintMessages = [];
    for (const line of debtLines)
        eslintMessages.push({ line, column: 1, message: "No global variables: move the value into a function." });
    const detail = { eslintLines: debtLines, eslintMessages, longCommentLines: [], lineCount: 2, missingTest: false };
    const exportedValues = [{ name: "LIMIT", firstLine: 1, lastLine: 1 }, { name: "NAME", firstLine: 2, lastLine: 2 }];
    const sourceFacts = { exportedNames: [], untestable: [], hasBlockedInitializer: false, exportedValues };
    return collectFixFacts(`${repo}/a.ts`, repo, detail, sourceFacts, []);
}
