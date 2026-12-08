// The report of rewritten and over-cap comment lines. Run: node --test "*.test.ts"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readWordLimit, type Reflow } from "./commentText.ts";
import { formatReflows, isRewriteNeeded, listOverCapLines } from "./reflowReport.ts";
import { applyReflowToSource } from "./reflowSource.ts";
import { ResultCodeRegistry } from "./resultCodes.ts";

// The limit is a user setting, so each long comment below is built from it.
function buildWordsAtLimit(): string {
    const words: string[] = [];
    const wordLimit = readWordLimit();
    for (let n = 0; n < wordLimit; n += 1)
        words.push(`word${n}`);
    return words.join(" ");
}

function buildPonytailSource(): string {
    const wordsAtLimit = buildWordsAtLimit();
    return [
    // "// Consent gate for the two impure stages (script re-execution and git",
        `// ${wordsAtLimit} Consent gate for the two impure stages (script re-execution and git`,
        "// shell-outs). Defaults ON so the CLI and tests behave exactly as before;",
        "// ponytail: process-wide switch, not per-call threading — builds are",
        "// synchronous, thread an options object through if that changes.",
        "let allowed = true;",
    ].join("\n");
}

function listExpectedPonytailLines(): string[] {
    const wordsAtLimit = buildWordsAtLimit();
    return [
    // "// Consent gate for the two impure stages (script re-execution and git shell-outs).",
        `// ${wordsAtLimit} Consent gate for the two impure stages (script re-execution and git shell-outs). Defaults ON so the CLI and tests behave exactly as before;`,
        "// ponytail: process-wide switch, not per-call threading — builds are synchronous, thread an options object through if that changes.",
        "let allowed = true;",
    ];
}

function listRunFlags(runs: Reflow[]): (number | boolean)[][] {
    const flags: (number | boolean)[][] = [];
    for (const run of runs)
        flags.push([run.line, run.joined, run.capped]);
    return flags;
}

function assertPonytailNoteJoinsButIsNeverFlaggedForTruncation(): void {
    const { text, runs } = applyReflowToSource(buildPonytailSource());
    assert.deepEqual(text.split("\n"), listExpectedPonytailLines());
    assert.deepEqual(listRunFlags(runs), [[1, true, true], [2, true, false]]);

    const payload = JSON.parse(formatReflows([{ path: "/tmp/a.ts", runs }]));
    assert.deepEqual(payload.rewritten, [{ file: "/tmp/a.ts", lines: [1, 2] }]);
    assert.deepEqual(payload.files, [
        { path: "/tmp/a.ts", lines: [1], show: "nl -ba '/tmp/a.ts' | sed -n '1p'" },
    ]);
}
test("a ponytail: note is joined like prose but never flagged for truncation", assertPonytailNoteJoinsButIsNeverFlaggedForTruncation);

function assertFlatCommentOverCapIsReportedNotRewritten(): void {
    const flat = `// ${buildWordsAtLimit()}`;
    const { text, runs } = applyReflowToSource([flat, "const x = 1;"].join("\n"));
    assert.equal(text, [flat, "const x = 1;"].join("\n"));
    assert.deepEqual(runs, [{ start: 1, end: 1, line: 1, words: readWordLimit(), joined: false, capped: true }]);

    const payload = JSON.parse(formatReflows([{ path: "/tmp/a.ts", runs }]));
    assert.equal(payload.rewritten, undefined);
    assert.equal(payload.information, undefined);
    assert.deepEqual(payload.files, [
        { path: "/tmp/a.ts", lines: [1], show: "nl -ba '/tmp/a.ts' | sed -n '1p'" },
    ]);
}
test("an already-flat comment over the cap is reported but not rewritten", assertFlatCommentOverCapIsReportedNotRewritten);

function assertOverCapLinesReturnsLineOfCommentAtTheWordLimit(): void {
    const flat = `// ${buildWordsAtLimit()}`;
    const { runs } = applyReflowToSource([flat, "const x = 1;"].join("\n"));
    assert.deepEqual(listOverCapLines({ path: "/tmp/a.ts", runs }), { path: "/tmp/a.ts", lines: [1] });
}
test("test_listOverCapLines_returns_line_of_comment_at_the_word_limit", assertOverCapLinesReturnsLineOfCommentAtTheWordLimit);

function assertReflowsReportEveryRewrittenLinePlusOverCapOnes(): void {
    const limit = readWordLimit();
    const runs = [
    // { start: 1, end: 2, line: 1, words: 40, joined: true, capped: true },
        { start: 1, end: 2, line: 1, words: limit, joined: true, capped: true },
        { start: 9, end: 10, line: 8, words: limit - 1, joined: true, capped: true },
    ];
    const payload = JSON.parse(formatReflows([{ path: "/tmp/a.ts", runs }]));
    assert.equal(payload.information, "the following lines were rewritten by a hook after your edit");
    assert.deepEqual(payload.rewritten, [{ file: "/tmp/a.ts", lines: [1, 8] }]);
    assert.match(payload.instruction, new RegExp(`under ${limit} words`));
    assert.deepEqual(payload.files, [
        { path: "/tmp/a.ts", lines: [1], show: "nl -ba '/tmp/a.ts' | sed -n '1p'" },
    ]);
}
test("describeReflows reports every rewritten line plus the over-cap ones", assertReflowsReportEveryRewrittenLinePlusOverCapOnes);

function assertAllShortReflowsCarryNoInstruction(): void {
    const runs = applyReflowToSource(["// a wrapped", "// short note"].join("\n")).runs;
    const payload = JSON.parse(formatReflows([{ path: "/tmp/a.ts", runs }]));
    assert.deepEqual(payload.rewritten, [{ file: "/tmp/a.ts", lines: [1] }]);
    assert.equal(payload.instruction, undefined);
    assert.equal(payload.files, undefined);
    assert.equal(isRewriteNeeded([{ path: "/tmp/a.ts", runs }]), ResultCodeRegistry.REWRITE_NOT_NEEDED);
}
test("all-short reflows report the rewrite but carry no instruction", assertAllShortReflowsCarryNoInstruction);

function assertShowCommandListsEveryOverCapLineInOrder(): void {
    const limit = readWordLimit();
    const runs: Reflow[] = [];
    for (const line of [12, 40, 7])
        runs.push({ start: line, end: line + 1, line, words: limit, joined: true, capped: true });
    const [file] = JSON.parse(formatReflows([{ path: "/a b/c.ts", runs }])).files;
    assert.equal(file.show, "nl -ba '/a b/c.ts' | sed -n '12p;40p;7p'");
}
test("the show command lists every over-cap line in order", assertShowCommandListsEveryOverCapLineInOrder);
