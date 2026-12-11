// test-helpers

// Splits a small repo and reads one file.
import { buildSplitTexts } from "./moveToNewFile.ts";
import { createSplitRepo } from "./splitTestHelper.ts";

export function buildSplitText(files: Record<string, string>, cutLine: number, fileName: string): string {
    const repo = createSplitRepo(files);
    const texts = buildSplitTexts(repo, `${repo}/a.ts`, cutLine, `${repo}/aPart2.ts`)!;
    return texts.get(`${repo}/${fileName}`)!;
}

export function listImportLines(files: Record<string, string>, cutLine: number, fileName: string): string[] {
    const importLines: string[] = [];
    for (const line of buildSplitText(files, cutLine, fileName).split("\n")) {
        const isImportLine = /^(import|export \{|export type \{)/.test(line);
        if (isImportLine)
            importLines.push(line);
    }
    return importLines;
}
