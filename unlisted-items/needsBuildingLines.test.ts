import { test } from "node:test";
import { strict as assert } from "node:assert";
import { findNeedsBuildingLines as needsBuildingLines } from "./needsBuildingLines.ts";

function assertFindsNeedsBuildingLine() {
    const lines = needsBuildingLines("Still needs building: the merge script");
    assert.deepEqual(lines, ["Still needs building: the merge script"]);
}

test("finds a needs-building line", assertFindsNeedsBuildingLine);

function assertIgnoresPhrasesInsideQuotesOrBackticks() {
    assert.deepEqual(needsBuildingLines('The phrase "next step:" is a trigger word.'), []);
    assert.deepEqual(needsBuildingLines("The phrase `next step:` is a trigger word."), []);
    assert.deepEqual(needsBuildingLines("The phrase “next step:” is a trigger word."), []);
    assert.deepEqual(needsBuildingLines('He said "hello". Next step: the parser'), ["He said \"hello\". Next step: the parser"]);
}

test("ignores phrases inside quotes or backticks", assertIgnoresPhrasesInsideQuotesOrBackticks);

function assertIgnoresPhraseInsideQuoteThatSpansLines() {
    assert.deepEqual(needsBuildingLines("```\nnext step: example\n```\nDone."), []);
}

test("ignores a phrase inside a quote that spans lines", assertIgnoresPhraseInsideQuoteThatSpansLines);
