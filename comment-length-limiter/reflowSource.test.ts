// applyReflowToSource joins wrapped `//` runs. Run: node --test "*.test.ts"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readWordLimit, type Reflow } from "./commentText.ts";
import { applyReflowToSource } from "./reflowSource.ts";

// The limit is a user setting, so each long comment below is built from it.
function buildWordsAtLimit(): string {
    const words: string[] = [];
    const wordLimit = readWordLimit();
    for (let n = 0; n < wordLimit; n += 1)
        words.push(`word${n}`);
    return words.join(" ");
}

function getWrappedText(): string {
    return [
        "// Nothing to say unless one of those files still has unstaged work. A porcelain",
        "// line's second column is the worktree status: space means staged-and-clean,",
        '// anything else (including "??") means the user still has staging to do.',
        "// Paths outside a git repo throw and count as clean — nothing to stage there.",
    ].join("\n");
}

function getJoinedText(): string {
    return "// Nothing to say unless one of those files still has unstaged work. A porcelain" +
  " line's second column is the worktree status: space means staged-and-clean," +
  ' anything else (including "??") means the user still has staging to do.' +
  "  Paths outside a git repo throw and count as clean — nothing to stage there.";
}

function listRunRanges(runs: Reflow[]): number[][] {
    const ranges: number[][] = [];
    for (const run of runs)
        ranges.push([run.start, run.end, run.line]);
    return ranges;
}

function assertWrappedProseCollapsesToOneLine(): void {
    const { text, runs } = applyReflowToSource(getWrappedText());
    assert.equal(text, getJoinedText());
    assert.deepEqual(runs, [{ start: 1, end: 4, line: 1, words: 51, joined: true, capped: true }]);
}
test("wrapped prose collapses to one line, two spaces after a sentence", assertWrappedProseCollapsesToOneLine);

function buildCodeBetweenRunsSource(): string {
    return [
        "const a = 1;",
        "  // a short wrapped",
        "  // comment here",
        "const b = 2;",
        "// second run that",
        "// also wraps",
    ].join("\n");
}

function assertCodeAndIndentationSurviveWithShiftedRuns(): void {
    const { text, runs } = applyReflowToSource(buildCodeBetweenRunsSource());
    assert.equal(
        text,
        ["const a = 1;", "  // a short wrapped comment here", "const b = 2;", "// second run that also wraps"].join("\n"),
    );
    assert.deepEqual(listRunRanges(runs), [[2, 3, 2], [5, 6, 4]]);
}
test("surrounding code and indentation survive, runs report shifted line numbers", assertCodeAndIndentationSurviveWithShiftedRuns);

function assertBareSlashesAreAbsorbed(): void {
    const source = ["// alone", "//", "// also alone"].join("\n");
    assert.equal(applyReflowToSource(source).text, "// alone also alone");
}
test("a bare // is absorbed, so sentences split across it rejoin", assertBareSlashesAreAbsorbed);

function assertLongPonytailNoteIsNotReported(): void {
    const flat = `// ponytail: ${buildWordsAtLimit()}`;
    const { text, runs } = applyReflowToSource([flat, "const x = 1;"].join("\n"));
    assert.equal(text, [flat, "const x = 1;"].join("\n"));
    assert.deepEqual(runs, []);
}
test("a long single-line ponytail: note is not reported at all", assertLongPonytailNoteIsNotReported);

function buildDividerSource(): string {
    return [
        "  // trailing prose of the",
        "  // previous section",
        "  // ---- task #251: content-driven ruler spacing ----------",
        "  // Any two CONSECUTIVE nodes of one widget are forced",
        "  // at least ROW_PX apart.",
    ].join("\n");
}

function assertDividerIsPassedThroughAndEndsTheRunAbove(): void {
    const { text, runs } = applyReflowToSource(buildDividerSource());
    assert.deepEqual(text.split("\n"), [
        "  // trailing prose of the previous section",
        "  // ---- task #251: content-driven ruler spacing ----------",
        "  // Any two CONSECUTIVE nodes of one widget are forced at least ROW_PX apart.",
    ]);
    assert.deepEqual(listRunRanges(runs), [[1, 2, 1], [4, 5, 3]]);
}
test("a ---- divider ---- is passed through and ends the run above it", assertDividerIsPassedThroughAndEndsTheRunAbove);

function assertSingleLineCommentsAndDirectivesAreUntouched(): void {
    const source = ["// eslint-disable-next-line no-console", "// because reasons", "", "// lone comment"].join("\n");
    assert.deepEqual(applyReflowToSource(source), { text: source, runs: [] });
}
test("single-line comments, blank lines, and directives are untouched", assertSingleLineCommentsAndDirectivesAreUntouched);

// weak test (4): same as "mermaid %% lines are never joined"

function assertMermaidLinesAreNeverJoined(): void {
    const source =
        "%% Q_ABOUT --> Q_CHOICE_ABOUT_WORK --> Q_ABOUT_WORK_SCORE\n%% Q_ABOUT --> Q_CHOICE_ABOUT_CHECK --> Q_ABOUT_CHECK_SCORE\n%% old layer notes go here\n%% more notes on the same layer\n";
    assert.deepEqual(applyReflowToSource(source), { text: source, runs: [] });
}
test("mermaid %% lines are never joined", assertMermaidLinesAreNeverJoined);

function assertMermaidRunDoesNotAbsorbSlashRun(): void {
    const source = ["%% mermaid note", "// code note"].join("\n");
    assert.equal(applyReflowToSource(source).text, source);
}
test("a %% run does not absorb an adjacent // run", assertMermaidRunDoesNotAbsorbSlashRun);

// weak test (4): same as "a JSDoc-style block is left alone" in comment-length-limiter/reflowBlockComments.test.ts

function assertTripleSlashRunIsLeftAsWritten(): void {
    const source = ["/// first line of a long doc comment that wraps", "/// second line"].join("\n");
    assert.deepEqual(applyReflowToSource(source), { text: source, runs: [] });
}
test("a /// run is left exactly as written", assertTripleSlashRunIsLeftAsWritten);
