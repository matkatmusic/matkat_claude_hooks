// test-helpers
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { type BlockReason, listSourceFacts, loadSourceProgram, type SourceFacts } from "./sourceFacts.ts";

// Writes a.ts and the other files into a new folder, and traces a.ts.
export function loadFactsOfSource(source: string, otherFiles: Record<string, string> = {}): SourceFacts {
    const folder = realpathSync(mkdtempSync(`${tmpdir()}/source facts-`));
    for (const [name, text] of Object.entries({ ...otherFiles, "a.ts": source }))
        writeFileSync(`${folder}/${name}`, text);
    return listSourceFacts(loadSourceProgram([`${folder}/a.ts`]), `${folder}/a.ts`);
}

// The reason of the export named run, or undefined when it can start in a test.
export function findRunReason(body: string, before: string = "", otherFiles: Record<string, string> = {}): BlockReason | undefined {
    const facts = loadFactsOfSource(`${before}\nexport function run() {\n${body}\n}\n`, otherFiles);
    for (const entry of facts.untestable) {
        const isRunEntry = entry.functionName === "run";
        if (isRunEntry)
            return entry.reason;
    }
    return undefined;
}

export function getChildImportText(): string {
    return `import { execFileSync, execSync, spawn, spawnSync } from "node:child_process";\n`;
}
