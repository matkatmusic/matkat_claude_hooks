// test-helpers
import { strict as assert } from "node:assert";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { listPromptGroups } from "./listPromptGroups.ts";

export function assertListPromptGroupsThrows(helperCount: number | string, repoFolder: string, promptFilePaths: string[]): void {
    assert.throws(listPromptGroups.bind(null, helperCount, repoFolder, promptFilePaths), Error, `helperCount ${JSON.stringify(helperCount)} did not throw`);
}

export function createPromptFolder(): string {
    return mkdtempSync(`${tmpdir()}/prompt-groups-`);
}

// editedPaths undefined: the file has no marker line. An empty list: the marker has no line under it.
export function writeFakePrompt(folder: string, name: string, editedPaths: string[] | undefined, extraBlockLines: string[] = []): string {
    const promptPath = `${folder}/${name}.md`;
    const lines = ["Fix the style debt of one file: x", ""];
    if (editedPaths !== undefined) {
        lines.push("Edit only these files:");
        for (const editedPath of editedPaths)
            lines.push(`- ${editedPath}`);
        lines.push(...extraBlockLines);
    }
    lines.push("", "## Other section", "- not/a/listed/file.ts");
    writeFileSync(promptPath, lines.join("\n"));
    return promptPath;
}

export function writeFakePrompts(folder: string, editedPathLists: string[][]): string[] {
    const promptPaths: string[] = [];
    for (const [index, editedPaths] of editedPathLists.entries())
        promptPaths.push(writeFakePrompt(folder, `prompt${index + 1}`, editedPaths));
    return promptPaths;
}

export function parsePromptGroupText(groupText: string): string[][] {
    const groups: string[][] = [];
    if (groupText === "")
        return groups;
    for (const groupBlock of groupText.split("\n\n")) {
        const promptPaths: string[] = [];
        for (const line of groupBlock.split("\n").slice(1))
            promptPaths.push(line.slice("- ".length));
        groups.push(promptPaths);
    }
    return groups;
}

export function listPromptCountsOfGroups(groupText: string): number[] {
    const counts: number[] = [];
    for (const promptPaths of parsePromptGroupText(groupText))
        counts.push(promptPaths.length);
    return counts;
}
