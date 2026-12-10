// Commented-out code is told apart from prose. Run: node --test "*.test.ts"
import { test } from "node:test";
import assert from "node:assert/strict";
import { applyReflowToSource } from "./reflowSource.ts";

function getCommentedCode(): string {
    return [
        "// process.stdout.write(JSON.stringify({",
        "//   hookSpecificOutput: {",
        '//     hookEventName: "Stop",',
        "//     additionalContext: `read ${instructionsPath}`,",
        "//   },",
        "// }));",
    ].join("\n");
}

function assertCommentedCodeStaysAsWritten(): void {
    const commentedCode = getCommentedCode();
    const { text, runs } = applyReflowToSource(commentedCode);
    assert.equal(text, commentedCode);
    assert.deepEqual(runs, []);
}
test("commented-out code is left exactly as written", assertCommentedCodeStaysAsWritten);

function assertHyphenatedKeywordWordIsProse(): void {
    const source = [
        "// Sole import: the counters module (itself",
        "// import-free), which tallies replay requests here",
        "// for those, this file and the real page already agree",
        "// class-based and type-safe callers are unaffected",
    ].join("\n");
    const { runs } = applyReflowToSource(source);
    const runSummaries: (number | boolean)[][] = [];
    for (const run of runs)
        runSummaries.push([run.start, run.end, run.joined]);
    assert.deepEqual(runSummaries, [[1, 4, true]]);
}
test("a hyphenated word starting with a keyword is prose, not code", assertHyphenatedKeywordWordIsProse);

function assertKeywordLinesAreDetectedAsCode(): void {
    for (const body of ["const x = 1;", "return;", "try {", "catch (e) {", "function(a)", "for (i = 0;"]) {
        const { runs } = applyReflowToSource([`// ${body}`, "// second line of the run"].join("\n"));
        assert.deepEqual(runs, [], `expected code: ${body}`);
    }
}
test("real keyword lines are still detected as code", assertKeywordLinesAreDetectedAsCode);

function assertProseEndingInSemicolonIsNotCode(): void {
    const source = ["// Defaults ON so the CLI and tests behave exactly as before;", "// the viewer boots it OFF."].join("\n");
    const { runs } = applyReflowToSource(source);
    const joinedFlags: boolean[] = [];
    for (const run of runs)
        joinedFlags.push(run.joined);
    assert.deepEqual(joinedFlags, [true]);
}
test("prose ending in a semicolon or paren is not mistaken for code", assertProseEndingInSemicolonIsNotCode);

function assertDeclarationsWithoutSemicolonStaySplit(): void {
    const source = [
        "function f() {",
        '  // const collectedPath = `${dir}/${word.split("--")[0]}.json`',
        '  // const collectedPath = await findEntryPath(word.split("--")[0])',
        "}",
    ].join("\n");
    assert.deepEqual(applyReflowToSource(source), { text: source, runs: [] });
}
test("commented-out declarations with no trailing semicolon stay on separate lines", assertDeclarationsWithoutSemicolonStaySplit);

function assertKeywordLinesWithoutSemicolonStaySplit(): void {
    const codeLines = [
        "// await fetchEntries(word)",
        "// return collectedPath",
        '// import { readFileSync } from "node:fs"',
        "// export const MAX_LINES = 150",
    ];
    for (const codeLine of codeLines) {
        const source = [codeLine, "// next line"].join("\n");
        assert.deepEqual(applyReflowToSource(source), { text: source, runs: [] });
    }
}
test("commented-out await, return, import and export lines with no semicolon stay split", assertKeywordLinesWithoutSemicolonStaySplit);

function assertProseStartingWithKeywordStillJoins(): void {
    const returnProse = applyReflowToSource(
        ["// return early when the list is empty, so the caller", "// sees no change."].join("\n"),
    );
    assert.equal(returnProse.text, "// return early when the list is empty, so the caller sees no change.");
    const importProse = applyReflowToSource(
        ["// import the settings first and then", "// read the file."].join("\n"),
    );
    assert.equal(importProse.text, "// import the settings first and then read the file.");
}
test("prose that starts with return or import still joins", assertProseStartingWithKeywordStillJoins);
