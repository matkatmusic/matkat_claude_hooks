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

export function listCommandLines(prompt: string): string[] {
    const lines = prompt.split("\n");
    const commandLines: string[] = [];
    for (const line of lines) {
        const isCommand = line.includes("checkDebt.ts");
        if (isCommand)
            commandLines.push(line);
    }
    return commandLines;
}

export function listSentencesOfDebtCheck(prompt: string, checkCommand: string): string {
    const parts = prompt.split("## Debt check");
    let sentences = parts[1].replace(checkCommand, "");
    // The full check names the paths too, and it is a command, not a sentence.
    for (const commandLine of listCommandLines(sentences))
        sentences = sentences.replace(commandLine, "");
    return sentences;
}
