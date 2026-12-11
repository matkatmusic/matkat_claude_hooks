// test-helpers
import { spawnSync } from "node:child_process";
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { collectFixFacts, type FixFacts } from "./buildFixPrompt.ts";
import { collectSourceFacts } from "./writePromptFiles.ts";

export function createRepo(): string {
    const repo = realpathSync(mkdtempSync(`${tmpdir()}/export names-`));
    spawnSync("git", ["init", "-q"], { cwd: repo });
    return repo;
}

// The facts of a real a.ts whose debt flags one name, with no rename entry in the log.
export function collectFactsOfFlaggedSource(source: string, flaggedName: string): FixFacts {
    const repo = createRepo();
    writeFileSync(`${repo}/a.ts`, source);
    const nameStart = source.search(new RegExp(`\\b${flaggedName}\\b`));
    const lines = source.slice(0, nameStart).split("\n");
    const line = lines.length;
    const column = lines[line - 1].length + 1;
    const eslintMessages = [{ line, column, message: "Function names need a verb from FUNCTION_VERBS." }];
    const detail = { eslintLines: [line], eslintMessages, longCommentLines: [], lineCount: lines.length, missingTest: false };
    const log = { files: {}, total: 1, fileDebtCounts: {}, details: { "a.ts": detail } };
    const sourceFacts = collectSourceFacts(repo, log, ["a.ts"]).get(`${repo}/a.ts`);
    return collectFixFacts(`${repo}/a.ts`, repo, detail, sourceFacts, []);
}
