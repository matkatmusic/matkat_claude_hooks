import { isJoinBlockedBetween, joinBodies, readWordLimit, type Reflow } from "./commentText.ts";
import { findReflowableBlock, type BlockKind } from "./reflowBlockFinder.ts";

interface BlockParagraph { bodies: string[]; start: number; end: number; startsAfterBlank: boolean }
interface PlacedParagraph { paragraph: BlockParagraph; line: number }

function appendToParagraph(paragraph: BlockParagraph, body: string, line: number): void {
    paragraph.bodies.push(body);
    paragraph.end = line;
}

// A paragraph is one output line. startsAfterBlank marks where an empty line goes.
function listParagraphs(bodies: string[], start: number, isIndented: boolean): BlockParagraph[] {
    const paragraphs: BlockParagraph[] = [];
    for (let n = 0; n < bodies.length; n += 1) {
        const body = bodies[n];
        if (body === "")
            continue;
        const last = paragraphs.at(-1);
        const startsAfterBlank = n === 0 || bodies[n - 1] === "";
        // const continuesParagraph = last && bodies[n - 1] !== "";
        const isFirstOrAfterBlank = !last || startsAfterBlank;
        if (isFirstOrAfterBlank) {
            paragraphs.push({ bodies: [body], start: start + n + 1, end: start + n + 1, startsAfterBlank: true });
            continue;
        }
        const isJoinBlocked = isIndented || isJoinBlockedBetween(bodies[n - 1], body);
        if (isJoinBlocked)
            paragraphs.push({ bodies: [body], start: start + n + 1, end: start + n + 1, startsAfterBlank: false });
        else
            appendToParagraph(last, body, start + n + 1);
    }
    return paragraphs;
}

// Delimiters get their own lines; body sits two spaces in from the opener.
function buildOutputLines(paragraphs: BlockParagraph[], indent: string, kind: BlockKind, outLen: number) {
    const out: string[] = [`${indent}${kind.openTag}`];
    const placed: PlacedParagraph[] = [];
    for (const paragraph of paragraphs) {
        // if (out.length > 1)
        const isAfterFirstLine = out.length > 1;
        if (isAfterFirstLine && paragraph.startsAfterBlank)
            out.push("");
        out.push(`${indent}  ${joinBodies(paragraph.bodies)}`);
        placed.push({ paragraph, line: outLen + out.length });
    }
    out.push(`${indent}${kind.closeTag}`);
    return { out, placed };
}

function isBlockRewritten(out: string[], raw: string[]): boolean {
    let changed = out.length !== raw.length;
    for (let n = 0; n < out.length; n += 1) {
        if (out[n] !== raw[n])
            changed = true;
    }
    return changed;
}

function listBlockRuns(placed: PlacedParagraph[], changed: boolean): Reflow[] {
    const runs: Reflow[] = [];
    const wordLimit = readWordLimit();
    for (const { paragraph, line } of placed) {
        const words = joinBodies(paragraph.bodies).split(/\s+/).length;
        const isUnderCap = !changed && words < wordLimit;
        if (isUnderCap)
            continue;
        runs.push({ start: paragraph.start, end: paragraph.end, line, words, joined: changed, capped: true });
    }
    return runs;
}

// Block prose: continuation lines carry no marker, so the block is taken whole.
export function buildReflowBlock(lines: string[], start: number, outLen: number) {
    const block = findReflowableBlock(lines, start);
    if (!block)
        return null;
    // const paragraphs = listParagraphs(block.bodies, start);
    const isIndented = block.indent !== "";
    const paragraphs = listParagraphs(block.bodies, start, isIndented);
    if (paragraphs.length === 0)
        return null;
    const { out, placed } = buildOutputLines(paragraphs, block.indent, block.kind, outLen);
    const isChanged = isBlockRewritten(out, block.raw);
    const runs = listBlockRuns(placed, isChanged);
    return { end: block.end, out, runs };
}
