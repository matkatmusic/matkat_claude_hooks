// test-helpers
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { collectFixFacts, type FixFacts } from "./buildFixPrompt.ts";

export function createFolder(files: Record<string, string>): string {
    const folder = realpathSync(mkdtempSync(`${tmpdir()}/debt check-`));
    spawnSync("git", ["init", "-q"], { cwd: folder });
    for (const [name, text] of Object.entries(files))
        writeFileSync(`${folder}/${name}`, text);
    return folder;
}

export function collectFactsOfA(folder: string): FixFacts {
    const detail = { eslintLines: [], eslintMessages: [], longCommentLines: [], lineCount: 1, missingTest: false };
    return collectFixFacts(`${folder}/a.ts`, folder, detail, undefined, []);
}

// A helper can run the command from any folder, so the test starts it from an unrelated one.
export function executeCommand(command: string): SpawnSyncReturns<string> {
    return spawnSync("sh", ["-c", command], { cwd: createFolder({}), encoding: "utf8" });
}

export function listSentencesOfDebtCheck(prompt: string, checkCommand: string): string {
    return prompt.split("## Debt check")[1].replace(checkCommand, "");
}
