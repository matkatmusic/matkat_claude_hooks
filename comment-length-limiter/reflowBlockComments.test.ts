// One test per block comment from plans/layer2-mockup/index.html. Run: node --test "*.test.ts"
import { test } from "node:test";
import assert from "node:assert/strict";
import { applyReflowToSource } from "./reflowSource.ts";
import { countParagraphs, getKinds, getNonBlankLines, getWords, type Block, type BlockKind } from "./reflowBlockHelpers.ts";

function assertMarkupKeepsExactBytes(source: string): void {
    assert.deepEqual(applyReflowToSource(source), { text: source, runs: [] });
}

function assertEveryWordSurvivesInOrder(source: string, markers: RegExp): void {
    assert.deepEqual(getWords(applyReflowToSource(source).text, markers), getWords(source, markers));
}

function assertMarkersStayIntactAndBalanced(source: string, kind: BlockKind): void {
    const { text } = applyReflowToSource(source);
    assert.equal(text.split(kind.open).length - 1, 1);
    assert.equal(text.split(kind.close).length - 1, 1);
}

function assertParagraphBreaksArePreserved(source: string, markers: RegExp): void {
    assert.equal(countParagraphs(applyReflowToSource(source).text, markers), countParagraphs(source, markers));
}

function assertDelimitersGetOwnLinesBodyIndentedTwo(source: string, kind: BlockKind): void {
    const lines = applyReflowToSource(source).text.split("\n");
    const indent = source.match(/^\s*/)![0];
    assert.equal(lines.at(0), `${indent}${kind.open}`);
    assert.equal(lines.at(-1), `${indent}${kind.close}`);
    const innerLines = getNonBlankLines(lines.slice(1, -1));
    for (const line of innerLines) {
        assert.equal(line.match(/^\s*/)![0], `${indent}  `);
    }
}

function assertEachParagraphCollapsesToOneLine(source: string, markers: RegExp): void {
    const reflowedLines = applyReflowToSource(source).text.split("\n");
    const bodyLines = getNonBlankLines(reflowedLines);
    assert.equal(bodyLines.length, countParagraphs(source, markers) + 3);
}

function assertReflowingTwiceChangesNothing(source: string): void {
    const once = applyReflowToSource(source).text;
    assert.equal(applyReflowToSource(once).text, once);
}

function assertNothingIsJoinedOnSecondPass(source: string): void {
    const once = applyReflowToSource(source).text;
    const joinedRuns = [];
    for (const run of applyReflowToSource(once).runs) {
        if (run.joined)
            joinedRuns.push(run);
    }
    assert.deepEqual(joinedRuns, []);
}

// A block whose first body character opens a tag is commented-out markup, not prose.
function isCommentedOutMarkup(source: string, open: string): boolean {
    const afterOpen = source.trimStart().slice(open.length);
    const bodyStart = afterOpen.trimStart();
    const tagStart = /^</;
    return tagStart.test(bodyStart);
}

function getBlockTestName(kind: BlockKind, block: Block): string {
    const { startLine, endLine } = block;
    const span = endLine > startLine ? `${startLine}-${endLine}` : `${startLine}`;
    return `${kind.label} block @${span}`;
}

function registerProseTests(name: string, kind: BlockKind, source: string): void {
    const { markers } = kind;
    test(`${name}: every word survives, in order`, assertEveryWordSurvivesInOrder.bind(null, source, markers));
    test(`${name}: markers stay intact and balanced`, assertMarkersStayIntactAndBalanced.bind(null, source, kind));
    test(`${name}: paragraph breaks are preserved`, assertParagraphBreaksArePreserved.bind(null, source, markers));
    test(`${name}: delimiters get their own lines, body indented two`, assertDelimitersGetOwnLinesBodyIndentedTwo.bind(null, source, kind));
    test(`${name}: each paragraph collapses to one line`, assertEachParagraphCollapsesToOneLine.bind(null, source, markers));
    test(`${name}: reflowing twice changes nothing`, assertReflowingTwiceChangesNothing.bind(null, source));
    test(`${name}: nothing is reported as joined on a second pass`, assertNothingIsJoinedOnSecondPass.bind(null, source));
}

function registerBlockTests(kind: BlockKind, block: Block): void {
    const { source } = block;
    const name = getBlockTestName(kind, block);
    const isMarkup = isCommentedOutMarkup(source, kind.open);
    if (isMarkup) {
        test(`${name}: commented-out markup keeps its exact bytes`, assertMarkupKeepsExactBytes.bind(null, source));
        return;
    }
    registerProseTests(name, kind, source);
}

function main(): void {
    for (const kind of getKinds()) {
        for (const block of kind.blocks) {
            registerBlockTests(kind, block);
        }
    }
}

if (import.meta.main) {
    main();
}

// weak test (4): same as "html block @602: commented-out markup keeps its exact bytes"
