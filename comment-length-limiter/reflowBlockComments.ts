import { isBodyCode, joinBodies, readWordLimit, type Reflow } from "./commentText.ts";
import { BODY_LOOKS_LIKE_CODE } from "./resultCodes.ts";

// `skipIf` guards JSDoc, whose `*`-prefixed continuation lines are a layout the tool must not touch.
function getBlockKinds() {
    return [
        {
            open: /^(\s*)\/\*(?!\*)/, openTag: "/*", closeTag: "*/",
            stripOpen: /^\s*\/\*+/, stripClose: /\*\/\s*$/, skipIf: /^\*/,
        },
        {
            open: /^(\s*)<!--/, openTag: "<!--", closeTag: "-->",
            stripOpen: /^\s*<!--/, stripClose: /-->\s*$/, skipIf: undefined,
        },
    ];
}

type BlockKind = ReturnType<typeof getBlockKinds>[number];
interface BlockParagraph { bodies: string[]; start: number; end: number }
interface PlacedParagraph { paragraph: BlockParagraph; line: number }

function findBlockKind(line: string): BlockKind | undefined {
    for (const candidate of getBlockKinds()) {
        const opensBlock = candidate.open.test(line);
        if (opensBlock)
            return candidate;
    }
    return undefined;
}

function findClosingLineIndex(lines: string[], start: number, closeTag: string): number {
    for (let end = start; end < lines.length; end += 1) {
        const foundClose = lines[end].includes(closeTag);
        if (foundClose)
            return end;
    }
    return -1;
}

// `stripClose` needs the tag at the line end; text after it would be pulled into the comment.
function isTextAfterClose(line: string, closeTag: string): boolean {
    const closeIndex = line.indexOf(closeTag);
    return line.slice(closeIndex + closeTag.length).trim() !== "";
}

function findBlockExtent(lines: string[], start: number) {
    const kind = findBlockKind(lines[start]);
    if (!kind)
        return null;
    const end = findClosingLineIndex(lines, start, kind.closeTag);
    if (end === -1)
        return null;
    const hasTextAfterClose = isTextAfterClose(lines[end], kind.closeTag);
    if (hasTextAfterClose)
        return null;
    const indent = lines[start].match(kind.open)![1];
    return { kind, indent, end };
}

function listBlockBodies(raw: string[], kind: BlockKind): string[] {
    const bodies: string[] = [];
    for (let n = 0; n < raw.length; n += 1) {
        const stripped = (n === 0 ? raw[n].replace(kind.stripOpen, "") : raw[n]);
        bodies.push((n === raw.length - 1 ? stripped.replace(kind.stripClose, "") : stripped).trim());
    }
    return bodies;
}

function isBlockUnsafeToReflow(bodies: string[], kind: BlockKind): boolean {
    for (const body of bodies) {
        const isCodeBody = body !== "" && isBodyCode(body) === BODY_LOOKS_LIKE_CODE;
        if (isCodeBody)
            return true;
    }
    const skipPattern = kind.skipIf;
    if (skipPattern) {
        for (const body of bodies) {
            const isSkipped = skipPattern.test(body);
            if (isSkipped)
                return true;
        }
    }
    return false;
}

function findReflowableBlock(lines: string[], start: number) {
    const extent = findBlockExtent(lines, start);
    if (!extent)
        return null;
    const raw = lines.slice(start, extent.end + 1);
    const bodies = listBlockBodies(raw, extent.kind);
    const isUnsafe = isBlockUnsafeToReflow(bodies, extent.kind);
    if (isUnsafe)
        return null;
    return { ...extent, raw, bodies };
}

function listParagraphs(bodies: string[], start: number): BlockParagraph[] {
    const paragraphs: BlockParagraph[] = [];
    for (let n = 0; n < bodies.length; n += 1) {
        const body = bodies[n];
        if (body === "")
            continue;
        const last = paragraphs.at(-1);
        const continuesParagraph = last && bodies[n - 1] !== "";
        if (continuesParagraph) {
            last.bodies.push(body);
            last.end = start + n + 1;
        }
        else
            paragraphs.push({ bodies: [body], start: start + n + 1, end: start + n + 1 });
    }
    return paragraphs;
}

// Delimiters get their own lines; body sits two spaces in from the opener.
function buildOutputLines(paragraphs: BlockParagraph[], indent: string, kind: BlockKind, outLen: number) {
    const out: string[] = [`${indent}${kind.openTag}`];
    const placed: PlacedParagraph[] = [];
    for (const paragraph of paragraphs) {
        if (out.length > 1)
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
    const paragraphs = listParagraphs(block.bodies, start);
    if (paragraphs.length === 0)
        return null;
    const { out, placed } = buildOutputLines(paragraphs, block.indent, block.kind, outLen);
    const isChanged = isBlockRewritten(out, block.raw);
    const runs = listBlockRuns(placed, isChanged);
    return { end: block.end, out, runs };
}
