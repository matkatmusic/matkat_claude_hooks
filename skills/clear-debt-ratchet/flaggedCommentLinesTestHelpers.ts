// test-helpers
import { listOverCapLines } from "../../comment-length-limiter/reflowReport.ts";
import { applyReflowToSource } from "../../comment-length-limiter/reflowSource.ts";

// The line numbers that the debt report lists: the report joins the file first, then checks it.
export function listFlaggedCommentLines(source: string): number[] {
    const joined = applyReflowToSource(source, "a.ts").text;
    const { runs } = applyReflowToSource(joined, "a.ts");
    return listOverCapLines({ path: "a.ts", runs }).lines;
}

export function createWords(count: number): string {
    const words = Array(count).fill("word");
    return words.join(" ");
}
