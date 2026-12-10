import { test } from "node:test";
import { strict as assert } from "node:assert";
import { isListed } from "./listedMatch.ts";
import { getLastAssistantText } from "./unlistedItems.ts";
import { findNeedsBuildingLines as needsBuildingLines } from "./needsBuildingLines.ts";

function getMinWordLength(): number {
    return 5;
}

function getMinSharedWords(): number {
    return 2;
}

function createAssistantLine(text: string): string {
    return JSON.stringify({ type: "assistant", message: { content: [{ type: "text", text }] } });
}

function assertBlocksWhenNoTaskSubjectOverlaps(): void {
    const transcript = createAssistantLine("Still needs building: the merge script");
    const lines = needsBuildingLines(getLastAssistantText(transcript));
    assert.equal(lines.length, 1);
    assert.equal(isListed(lines[0], ["Fix the login page"], getMinWordLength(), getMinSharedWords()), false);
}
test("blocks when no task subject overlaps", assertBlocksWhenNoTaskSubjectOverlaps);

function assertAllowsWhenTaskSubjectSharesTwoLongWords(): void {
    const transcript = createAssistantLine("Still needs building: the merge script");
    const lines = needsBuildingLines(getLastAssistantText(transcript));
    assert.equal(isListed(lines[0], ["Write the merge script"], getMinWordLength(), getMinSharedWords()), true);
}
test("allows when a task subject shares two long words", assertAllowsWhenTaskSubjectSharesTwoLongWords);

function assertAllowsRewordedTaskWithSameWordStems(): void {
    const lines = needsBuildingLines("Still needs building: merging scripts");
    assert.equal(isListed(lines[0], ["Write the merge script"], getMinWordLength(), getMinSharedWords()), true);
}
test("allows a reworded task that has the same word stems", assertAllowsRewordedTaskWithSameWordStems);

function assertBlocksWhenUnrelatedTaskSharesTwoWordsButMostOfLineIsMissing(): void {
    const lines = needsBuildingLines("Still needs building: the merge script runner with retry logging and metrics");
    assert.equal(isListed(lines[0], ["Write the merge script"], getMinWordLength(), getMinSharedWords()), false);
}
test("blocks when an unrelated task shares two words but most of the line is missing", assertBlocksWhenUnrelatedTaskSharesTwoWordsButMostOfLineIsMissing);
