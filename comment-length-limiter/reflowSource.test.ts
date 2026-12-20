// applyReflowToSource joins wrapped `//` runs. Run: node --test "*.test.ts"
import { test } from "node:test";
import assert from "node:assert/strict";
import { applyReflowToSource } from "./reflowSource.ts";
import { buildWordsAtLimit } from "./reflowReportTestHelpers.ts";
import { listRunRanges } from "./reflowSourceTestHelpers.ts";

test("wrapped prose collapses to one line up to each sentence end", () => {
    const { text, runs } = applyReflowToSource([
        "// Nothing to say unless one of those files still has unstaged work. A porcelain",
        "// line's second column is the worktree status: space means staged-and-clean,",
        '// anything else (including "??") means the user still has staging to do.',
        "// Paths outside a git repo throw and count as clean — nothing to stage there.",
    ].join("\n"));
    // assert.equal(text, "// Nothing to say unless one of those files still has unstaged work. A porcelain" +
    //   " line's second column is the worktree status: space means staged-and-clean," +
    //   ' anything else (including "??") means the user still has staging to do.' +
    //   "  Paths outside a git repo throw and count as clean — nothing to stage there.");
    // assert.deepEqual(runs, [{ start: 1, end: 4, line: 1, words: 51, joined: true, capped: true }]);
    assert.equal(text, "// Nothing to say unless one of those files still has unstaged work. A porcelain" +
  " line's second column is the worktree status: space means staged-and-clean," +
  ' anything else (including "??") means the user still has staging to do.' +
  "\n// Paths outside a git repo throw and count as clean — nothing to stage there.");
    assert.deepEqual(runs, [{ start: 1, end: 3, line: 1, words: 36, joined: true, capped: true }]);
});

test("surrounding code survives, an indented comment stays, runs report shifted line numbers", () => {
    const { text, runs } = applyReflowToSource([
        "const a = 1;",
        "  // a short wrapped",
        "  // comment here",
        "const b = 2;",
        "// second run that",
        "// also wraps",
    ].join("\n"));
    // assert.equal(
    //     text,
    //     ["const a = 1;", "  // a short wrapped comment here", "const b = 2;", "// second run that also wraps"].join("\n"),
    // );
    // assert.deepEqual(listRunRanges(runs), [[2, 3, 2], [5, 6, 4]]);
    assert.equal(
        text,
        ["const a = 1;", "  // a short wrapped", "  // comment here", "const b = 2;", "// second run that also wraps"].join("\n"),
    );
    assert.deepEqual(listRunRanges(runs), [[5, 6, 5]]);
});

// test("a bare // is absorbed, so sentences split across it rejoin", () => {
test("a bare // ends the run, so paragraphs do not merge", () => {
    const source = ["// alone", "//", "// also alone"].join("\n");
    // assert.equal(applyReflowToSource(source).text, "// alone also alone");
    assert.equal(applyReflowToSource(source).text, source);
});

test("a long single-line ponytail: note is not reported at all", () => {
    const flat = `// ponytail: ${buildWordsAtLimit()}`;
    const { text, runs } = applyReflowToSource([flat, "const x = 1;"].join("\n"));
    assert.equal(text, [flat, "const x = 1;"].join("\n"));
    assert.deepEqual(runs, []);
});

// The lines were indented by two spaces before: an indented comment is not joined now, so the lines start at column 0.
test("a ---- divider ---- is passed through and ends the run above it", () => {
    const { text, runs } = applyReflowToSource([
        "// trailing prose of the",
        "// previous section",
        "// ---- task #251: content-driven ruler spacing ----------",
        "// Any two CONSECUTIVE nodes of one widget are forced",
        "// at least ROW_PX apart.",
    ].join("\n"));
    assert.deepEqual(text.split("\n"), [
        "// trailing prose of the previous section",
        "// ---- task #251: content-driven ruler spacing ----------",
        "// Any two CONSECUTIVE nodes of one widget are forced at least ROW_PX apart.",
    ]);
    assert.deepEqual(listRunRanges(runs), [[1, 2, 1], [4, 5, 3]]);
});

test("single-line comments, blank lines, and directives are untouched", () => {
    const source = ["// eslint-disable-next-line no-console", "// because reasons", "", "// lone comment"].join("\n");
    assert.deepEqual(applyReflowToSource(source), { text: source, runs: [] });
});

// weak test (4): same as "mermaid %% lines are never joined"

test("mermaid %% lines are never joined", () => {
    const source =
        "%% Q_ABOUT --> Q_CHOICE_ABOUT_WORK --> Q_ABOUT_WORK_SCORE\n%% Q_ABOUT --> Q_CHOICE_ABOUT_CHECK --> Q_ABOUT_CHECK_SCORE\n%% old layer notes go here\n%% more notes on the same layer\n";
    assert.deepEqual(applyReflowToSource(source), { text: source, runs: [] });
});

test("a %% run does not absorb an adjacent // run", () => {
    const source = ["%% mermaid note", "// code note"].join("\n");
    assert.equal(applyReflowToSource(source).text, source);
});

// weak test (4): same as "a JSDoc-style block is left alone" in comment-length-limiter/reflowBlockFinder.test.ts

test("a /// run is left exactly as written", () => {
    const source = ["/// first line of a long doc comment that wraps", "/// second line"].join("\n");
    assert.deepEqual(applyReflowToSource(source), { text: source, runs: [] });
});
