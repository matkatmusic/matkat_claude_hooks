import { test } from "node:test";
import { strict as assert } from "node:assert";
import { isListed } from "./listedMatch.ts";
import { getLastAssistantText } from "./unlistedItems.ts";
import { findNeedsBuildingLines as needsBuildingLines } from "./needsBuildingLines.ts";
import { getMinWordLength, getMinSharedWords, createAssistantLine } from "./listedMatchTestHelpers.ts";

test("blocks when no task subject overlaps", () => {
    const transcript = createAssistantLine("Still needs building: the merge script");
    const lines = needsBuildingLines(getLastAssistantText(transcript));
    assert.equal(lines.length, 1);
    assert.equal(isListed(lines[0], ["Fix the login page"], getMinWordLength(), getMinSharedWords()), false);
});

test("allows when a task subject shares two long words", () => {
    const transcript = createAssistantLine("Still needs building: the merge script");
    const lines = needsBuildingLines(getLastAssistantText(transcript));
    assert.equal(isListed(lines[0], ["Write the merge script"], getMinWordLength(), getMinSharedWords()), true);
});

test("allows a reworded task that has the same word stems", () => {
    const lines = needsBuildingLines("Still needs building: merging scripts");
    assert.equal(isListed(lines[0], ["Write the merge script"], getMinWordLength(), getMinSharedWords()), true);
});

test("blocks when an unrelated task shares two words but most of the line is missing", () => {
    const lines = needsBuildingLines("Still needs building: the merge script runner with retry logging and metrics");
    assert.equal(isListed(lines[0], ["Write the merge script"], getMinWordLength(), getMinSharedWords()), false);
});
