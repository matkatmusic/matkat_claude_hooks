import { isBodyCode } from "./commentText.ts";
import { ResultCodeRegistry } from "./resultCodes.ts";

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

export type BlockKind = ReturnType<typeof getBlockKinds>[number];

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

function isAnyBodyCode(bodies: string[]): boolean {
    for (const body of bodies) {
        const isCodeBody = body !== "" && isBodyCode(body) === ResultCodeRegistry.BODY_LOOKS_LIKE_CODE;
        if (isCodeBody)
            return true;
    }
    return false;
}

function isBlockUnsafeToReflow(bodies: string[], kind: BlockKind): boolean {
    const hasCodeBody = isAnyBodyCode(bodies);
    if (hasCodeBody)
        return true;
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

export function findReflowableBlock(lines: string[], start: number) {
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
