// The report of rewritten and over-cap comment lines. Run: node --test "*.test.ts"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readWordLimit, type Reflow } from "./commentText.ts";
import { formatReflows, isRewriteNeeded, listOverCapLines } from "./reflowReport.ts";
import { applyReflowToSource } from "./reflowSource.ts";
import { ResultCodeRegistry } from "./resultCodes.ts";
import { buildPonytailSource, buildWordsAtLimit } from "./reflowReportTestHelpers.ts";

test("a ponytail: note is joined like prose", () => {
    const { text } = applyReflowToSource(buildPonytailSource());
    const wordsAtLimit = buildWordsAtLimit();
    assert.deepEqual(text.split("\n"), [
    // "// Consent gate for the two impure stages (script re-execution and git shell-outs).",
        `// ${wordsAtLimit} Consent gate for the two impure stages (script re-execution and git shell-outs). Defaults ON so the CLI and tests behave exactly as before;`,
        "// ponytail: process-wide switch, not per-call threading — builds are synchronous, thread an options object through if that changes.",
        "let allowed = true;",
    ]);
});

test("a ponytail: note is never flagged for truncation", () => {
    const { runs } = applyReflowToSource(buildPonytailSource());
    assert.deepEqual([runs[0].line, runs[0].joined, runs[0].capped], [1, true, true]);
    assert.deepEqual([runs[1].line, runs[1].joined, runs[1].capped], [2, true, false]);
    assert.equal(runs.length, 2);
});

test("a ponytail: note report lists only the capped line to shorten", () => {
    const { runs } = applyReflowToSource(buildPonytailSource());
    const payload = JSON.parse(formatReflows([{ path: "/tmp/a.ts", runs }]));
    assert.deepEqual(payload.rewritten, [{ file: "/tmp/a.ts", lines: [1, 2] }]);
    assert.deepEqual(payload.files, [
        { path: "/tmp/a.ts", lines: [1], show: "nl -ba '/tmp/a.ts' | sed -n '1p'" },
    ]);
});

test("an already-flat comment over the cap is reported but not rewritten", () => {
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
});

test("test_listOverCapLines_returns_line_of_comment_at_the_word_limit", () => {
    const flat = `// ${buildWordsAtLimit()}`;
    const { runs } = applyReflowToSource([flat, "const x = 1;"].join("\n"));
    assert.deepEqual(listOverCapLines({ path: "/tmp/a.ts", runs }), { path: "/tmp/a.ts", lines: [1] });
});

test("describeReflows reports every rewritten line plus the over-cap ones", () => {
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
});

test("all-short reflows report the rewrite but carry no instruction", () => {
    const runs = applyReflowToSource(["// a wrapped", "// short note"].join("\n")).runs;
    const payload = JSON.parse(formatReflows([{ path: "/tmp/a.ts", runs }]));
    assert.deepEqual(payload.rewritten, [{ file: "/tmp/a.ts", lines: [1] }]);
    assert.equal(payload.instruction, undefined);
    assert.equal(payload.files, undefined);
    assert.equal(isRewriteNeeded([{ path: "/tmp/a.ts", runs }]), ResultCodeRegistry.REWRITE_NOT_NEEDED);
});

test("the show command lists every over-cap line in order", () => {
    const limit = readWordLimit();
    const runs: Reflow[] = [];
    for (const line of [12, 40, 7])
        runs.push({ start: line, end: line + 1, line, words: limit, joined: true, capped: true });
    const [file] = JSON.parse(formatReflows([{ path: "/a b/c.ts", runs }])).files;
    assert.equal(file.show, "nl -ba '/a b/c.ts' | sed -n '12p;40p;7p'");
});
