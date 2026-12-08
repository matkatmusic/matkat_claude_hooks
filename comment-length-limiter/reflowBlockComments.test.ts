// One test per block comment from plans/layer2-mockup/index.html. Run: node --test "*.test.ts"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { applyReflowToSource } from "./reflowSource.ts";

interface Block { startLine: number; endLine: number; source: string }
interface BlockKind { label: string; blocks: Block[]; open: string; close: string; markers: RegExp }

function loadBlocks(name: string): Block[] {
    return JSON.parse(readFileSync(join(import.meta.dirname, "fixtures", name), "utf8"));
}

function getKinds(): BlockKind[] {
    return [
        { label: "css", blocks: loadBlocks("css-comment-blocks.json"), open: "/*", close: "*/", markers: /\/\*+|\*\//g },
        { label: "html", blocks: loadBlocks("html-comment-blocks.json"), open: "<!--", close: "-->", markers: /<!--|-->/g },
    ];
}

function isFirstBodyBlank(bodies: string[]): boolean {
    const hasBodies = bodies.length > 0;
    const firstIsBlank = bodies[0] === "";
    return hasBodies && firstIsBlank;
}

function isLastBodyBlank(bodies: string[]): boolean {
    const hasBodies = bodies.length > 0;
    const lastIsBlank = bodies.at(-1) === "";
    return hasBodies && lastIsBlank;
}

// Blank separators between paragraphs, ignoring blanks left behind by delimiter-only lines.
function countParagraphs(text: string, markers: RegExp): number {
    const bodies: string[] = [];
    for (const line of text.split("\n")) {
        const strippedLine = line.replace(markers, "");
        bodies.push(strippedLine.trim());
    }
    while (isFirstBodyBlank(bodies))
        bodies.shift();
    while (isLastBodyBlank(bodies))
        bodies.pop();
    let blankCount = 0;
    for (const body of bodies) {
        const isBlank = body === "";
        if (isBlank)
            blankCount++;
    }
    return blankCount;
}

function getWords(text: string, markers: RegExp): string[] {
    const withoutMarkers = text.replace(markers, " ");
    const pieces = withoutMarkers.split(/\s+/);
    const words: string[] = [];
    for (const piece of pieces) {
        const isWord = piece !== "";
        if (isWord)
            words.push(piece);
    }
    return words;
}

function getNonBlankLines(lines: string[]): string[] {
    const nonBlankLines: string[] = [];
    for (const line of lines) {
        const isNonBlank = line.trim() !== "";
        if (isNonBlank)
            nonBlankLines.push(line);
    }
    return nonBlankLines;
}

function registerBlockTests(kind: BlockKind, block: Block): void {
    const { label, open, close, markers } = kind;
    const { startLine, endLine, source } = block;
    const span = endLine > startLine ? `${startLine}-${endLine}` : `${startLine}`;
    const name = `${label} block @${span}`;

    function assertMarkupKeepsExactBytes(): void {
        assert.deepEqual(applyReflowToSource(source), { text: source, runs: [] });
    }

    function assertEveryWordSurvivesInOrder(): void {
        assert.deepEqual(getWords(applyReflowToSource(source).text, markers), getWords(source, markers));
    }

    function assertMarkersStayIntactAndBalanced(): void {
        const { text } = applyReflowToSource(source);
        assert.equal(text.split(open).length - 1, 1);
        assert.equal(text.split(close).length - 1, 1);
    }

    function assertParagraphBreaksArePreserved(): void {
        assert.equal(countParagraphs(applyReflowToSource(source).text, markers), countParagraphs(source, markers));
    }

    function assertDelimitersGetOwnLinesBodyIndentedTwo(): void {
        const lines = applyReflowToSource(source).text.split("\n");
        const indent = source.match(/^\s*/)![0];
        assert.equal(lines.at(0), `${indent}${open}`);
        assert.equal(lines.at(-1), `${indent}${close}`);
        const innerLines = getNonBlankLines(lines.slice(1, -1));
        for (const line of innerLines) {
            assert.equal(line.match(/^\s*/)![0], `${indent}  `);
        }
    }

    function assertEachParagraphCollapsesToOneLine(): void {
        const reflowedLines = applyReflowToSource(source).text.split("\n");
        const bodyLines = getNonBlankLines(reflowedLines);
        assert.equal(bodyLines.length, countParagraphs(source, markers) + 3);
    }

    function assertReflowingTwiceChangesNothing(): void {
        const once = applyReflowToSource(source).text;
        assert.equal(applyReflowToSource(once).text, once);
    }

    function assertNothingIsJoinedOnSecondPass(): void {
        const once = applyReflowToSource(source).text;
        const joinedRuns = [];
        for (const run of applyReflowToSource(once).runs) {
            if (run.joined)
                joinedRuns.push(run);
        }
        assert.deepEqual(joinedRuns, []);
    }

    // A block whose first body character opens a tag is commented-out markup, not prose.
    const trimmedSource = source.trimStart();
    const afterOpen = trimmedSource.slice(open.length);
    const bodyStart = afterOpen.trimStart();
    const tagStart = /^</;
    const isMarkup = tagStart.test(bodyStart);
    if (isMarkup) {
        test(`${name}: commented-out markup keeps its exact bytes`, assertMarkupKeepsExactBytes);
        return;
    }

    test(`${name}: every word survives, in order`, assertEveryWordSurvivesInOrder);
    test(`${name}: markers stay intact and balanced`, assertMarkersStayIntactAndBalanced);
    test(`${name}: paragraph breaks are preserved`, assertParagraphBreaksArePreserved);
    test(`${name}: delimiters get their own lines, body indented two`, assertDelimitersGetOwnLinesBodyIndentedTwo);
    test(`${name}: each paragraph collapses to one line`, assertEachParagraphCollapsesToOneLine);
    test(`${name}: reflowing twice changes nothing`, assertReflowingTwiceChangesNothing);
    test(`${name}: nothing is reported as joined on a second pass`, assertNothingIsJoinedOnSecondPass);
}

function assertCommentedOutCssIsLeftAlone(): void {
    const source = ["  /* .bubble {", "       color: red;", "     } */"].join("\n");
    assert.deepEqual(applyReflowToSource(source), { text: source, runs: [] });
}

function assertJsdocBlockIsLeftAlone(): void {
    const source = ["/**", " * Does a thing that wraps", " * across two lines.", " */"].join("\n");
    assert.deepEqual(applyReflowToSource(source), { text: source, runs: [] });
}

function assertCommentedOutMarkupInHtmlCommentIsLeftAlone(): void {
    const source = ['  <!-- <div class="x">', "         <span>hi</span>", "       </div> -->"].join("\n");
    assert.deepEqual(applyReflowToSource(source), { text: source, runs: [] });
}

function main(): void {
    for (const kind of getKinds()) {
        for (const block of kind.blocks) {
            registerBlockTests(kind, block);
        }
    }
    test("commented-out CSS inside a block is left alone", assertCommentedOutCssIsLeftAlone);
    test("a JSDoc-style block is left alone", assertJsdocBlockIsLeftAlone);
    test("commented-out markup inside an HTML comment is left alone", assertCommentedOutMarkupInHtmlCommentIsLeftAlone);
}

if (import.meta.main) {
    main();
}

// weak test (4): same as "html block @602: commented-out markup keeps its exact bytes"
