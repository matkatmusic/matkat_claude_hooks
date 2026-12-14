/* Out of use: S_TURN_OFF_OLD. The sketch gives each long file a split in each lap.
// Which long files get a split lap, and which ones the loop gave up on.
import type { LapState } from "./lapState.ts";

// User decision: a split helper never cuts a page or a style sheet, because readers see the change.
export function isNeverSplitFile(filePath: string): boolean {
    const isHtml = filePath.endsWith(".html");
    if (isHtml)
        return true;
    return filePath.endsWith(".css");
}

export function listUntriedSplitFiles(splitFiles: string[], state: LapState): string[] {
    const untriedSplitFiles: string[] = [];
    for (const splitFile of splitFiles) {
        const isNeverSplit = isNeverSplitFile(splitFile);
        if (isNeverSplit)
            continue;
        const isTried = state.triedSplitFiles.includes(splitFile);
        if (!isTried)
            untriedSplitFiles.push(splitFile);
    }
    return untriedSplitFiles;
}

// Long files that get no more split lap and have no "left for you" line yet.
export function listUnreportedSkippedFiles(splitFiles: string[], state: LapState): string[] {
    const skippedFiles: string[] = [];
    for (const splitFile of splitFiles) {
        const isTried = state.triedSplitFiles.includes(splitFile);
        const isSkipped = isTried || isNeverSplitFile(splitFile);
        if (!isSkipped)
            continue;
        const isReported = state.reportedSplitFiles.includes(splitFile);
        if (!isReported)
            skippedFiles.push(splitFile);
    }
    return skippedFiles;
}
*/
