// test-helpers
// Runs the same function name rule on a new repo.
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { createRepo } from "../skills/prune-tests/tempRepoTestHelpers.ts";
import { addSameFunctionNameDebts } from "./debtSameFunctionName.ts";
import { createFileDebt } from "./debtRatchetSameNameTestHelpers.ts";

function listEntries(repoRoot: string, names: string[]): string[] {
    const files: string[] = [];
    const debts = [];
    for (const name of names) {
        files.push(`${repoRoot}/${name}`);
        debts.push(createFileDebt(`${repoRoot}/${name}`));
    }
    addSameFunctionNameDebts(files, debts);
    const entries: string[] = [];
    for (let i = 0; i < names.length; i++) {
        for (const message of debts[i].eslintMessages!)
            entries.push(`${names[i]}:${message.line}: ${message.message}`);
    }
    return entries;
}

export function listSameNameEntries(files: Record<string, string>): string[] {
    return listEntries(createRepo(files), Object.keys(files));
}

// The inner folder is a repo of its own, as a submodule is.
export function listEntriesOfRepoWithInnerRepo(files: Record<string, string>, innerName: string, innerText: string): string[] {
    const repoRoot = createRepo(files);
    mkdirSync(dirname(`${repoRoot}/${innerName}`), { recursive: true });
    writeFileSync(`${repoRoot}/${innerName}`, innerText);
    spawnSync("git", ["init", "-q"], { cwd: dirname(`${repoRoot}/${innerName}`) });
    return listEntries(repoRoot, [...Object.keys(files), innerName]);
}

export function buildSameNameEntry(place: string, name: string, other: string): string {
    return `${place}: Two functions have the name \`${name}\`. The other is at ${other}. Give this function a name that no other function has.`;
}

// a.ts, b.ts and c.ts each define getValue on line 1; the text is the exceptions file
export function createTwinRepo(fileNames: string[], exceptionsText: string): string {
    // const files: Record<string, string> = { ".claude/twinExceptions.json": exceptionsText };
    const files: Record<string, string> = { ".claude_hooks/debt-ratchet/twinExceptions.json": exceptionsText };
    for (const fileName of fileNames)
        files[fileName] = buildFunctionText("getValue");
    return createRepo(files);
}

export function formatException(locations: { file: string; line: number }[]): string {
    return JSON.stringify([{ functionName: "getValue", locations }]);
}

export function listTwinEntries(fileNames: string[], exceptionsText: string): string[] {
    return listEntries(createTwinRepo(fileNames, exceptionsText), fileNames);
}

export function buildFunctionText(name: string): string {
    return `export function ${name}(): number {\n    return 1;\n}\n`;
}
