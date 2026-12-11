// test-helpers
import type { Reflow } from "./commentText.ts";

export function listRunRanges(runs: Reflow[]): number[][] {
    const ranges: number[][] = [];
    for (const run of runs)
        ranges.push([run.start, run.end, run.line]);
    return ranges;
}
