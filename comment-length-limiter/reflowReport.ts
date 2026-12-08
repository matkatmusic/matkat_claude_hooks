import { readWordLimit, type Reflow } from "./commentText.ts";
import { ResultCodeRegistry } from "./resultCodes.ts";

export interface FileReflow { path: string; runs: Reflow[] }

function buildShowCommand(path: string, lines: number[]): string {
    const printRanges: string[] = [];
    for (const line of lines)
        printRanges.push(`${line}p`);
    return `nl -ba '${path}' | sed -n '${printRanges.join(";")}'`;
}

export function listOverCapLines({ path, runs }: FileReflow) {
    const lines: number[] = [];
    const wordLimit = readWordLimit();
    for (const run of runs) {
        const isOverCap = run.capped && run.words >= wordLimit;
        if (isOverCap)
            lines.push(run.line);
    }
    return { path, lines };
}

export function isRewriteNeeded(files: FileReflow[]): number {
    for (const file of files) {
        const hasOverCapLines = listOverCapLines(file).lines.length > 0;
        if (hasOverCapLines)
            return ResultCodeRegistry.REWRITE_NEEDED;
    }
    return ResultCodeRegistry.REWRITE_NOT_NEEDED;
}

interface OverCapFile { path: string; lines: number[] }

function listOverCapFiles(files: FileReflow[]): OverCapFile[] {
    const overCap: OverCapFile[] = [];
    for (const file of files) {
        const overCapFile = listOverCapLines(file);
        if (overCapFile.lines.length > 0)
            overCap.push(overCapFile);
    }
    return overCap;
}

function listRewrittenFiles(files: FileReflow[]): { file: string; lines: number[] }[] {
    const rewritten: { file: string; lines: number[] }[] = [];
    for (const { path, runs } of files) {
        const joinedLines: number[] = [];
        for (const run of runs) {
            if (run.joined)
                joinedLines.push(run.line);
        }
        if (joinedLines.length > 0)
            rewritten.push({ file: path, lines: joinedLines });
    }
    return rewritten;
}

function listShownFiles(overCap: OverCapFile[]): { path: string; lines: number[]; show: string }[] {
    const shownFiles: { path: string; lines: number[]; show: string }[] = [];
    for (const { path, lines } of overCap)
        shownFiles.push({ path, lines, show: buildShowCommand(path, lines) });
    return shownFiles;
}

// A JSON string, so the receiving agent parses instead of reasoning about prose.
export function formatReflows(files: FileReflow[], overCapInput?: OverCapFile[], maxRewrites?: string): string {
    const overCap = overCapInput ?? listOverCapFiles(files);
    const rewritten = listRewrittenFiles(files);
    const shownFiles = listShownFiles(overCap);
    return JSON.stringify({
        ...(rewritten.length > 0 && {
            information: "the following lines were rewritten by a hook after your edit",
            rewritten,
        }),
        ...(overCap.length > 0 && {
            instruction: `Spawn one sonnet-5 subagent per file to rewrite up to ${maxRewrites} of the comments below to under ${readWordLimit()} words, keeping each on one line. Return to your primary task after finishing the comment rewrites.  The hook will track when any flagged comments pass the word-length restriction and stop blocking you.`,
            files: shownFiles,
        }),
    });
}
