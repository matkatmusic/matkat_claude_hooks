// One test per block comment from plans/layer2-mockup/index.html. Run: node --test "*.test.ts"
import { test } from "node:test";
import assert from "node:assert/strict";
import { applyReflowToSource } from "./reflowSource.ts";
import { countParagraphs, getKinds, getNonBlankLines, getWords, type Block, type BlockKind } from "./reflowBlockHelpers.ts";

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
