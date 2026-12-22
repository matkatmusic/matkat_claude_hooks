// test-helpers Checks the place lists that the diagram verifier gives for each problem and warning.
import { strict as assert } from "node:assert";
import { buildDiagramText, type TestBlock } from "./walkDiagramTestHelpers.ts";
import { validateDiagramText } from "./verifyTestHelpers.ts";

export interface ExpectedPlace {
    blockId: string;
    part: "declaration" | "noteKeyword" | "arrow" | "classLine" | "propsKey";
    name: string | null;
}

// The two place lists are not in VerifyResult yet: this type holds the shape the build must give.
export interface PlacedVerifyResult {
    problems: string[];
    warnings: string[];
    problemPlaces: (ExpectedPlace | null)[];
    warningPlaces: (ExpectedPlace | null)[];
}

export function validatePlacedText(text: string): PlacedVerifyResult {
    return validateDiagramText(text) as unknown as PlacedVerifyResult;
}

export function validatePlacedBlocks(blocks: TestBlock[], edges: string[][]): PlacedVerifyResult {
    return validatePlacedText(buildDiagramText(blocks, edges));
}

function findLineIndex(lines: string[], expectedText: string): number {
    for (const [index, line] of lines.entries()) {
        if (line.includes(expectedText))
            return index;
    }
    assert.fail(`Expected a line with: ${expectedText}\nLines:\n${lines.join("\n")}`);
}

// The first problem line that holds the text must have the expected place at the same position.
export function assertProblemPlace(result: PlacedVerifyResult, problemText: string, expectedPlace: ExpectedPlace | null): void {
    const index = findLineIndex(result.problems, problemText);
    assert.deepEqual(result.problemPlaces[index], expectedPlace, `Place of problem: ${result.problems[index]}`);
}

export function assertWarningPlace(result: PlacedVerifyResult, warningText: string, expectedPlace: ExpectedPlace | null): void {
    const index = findLineIndex(result.warnings, warningText);
    assert.deepEqual(result.warningPlaces[index], expectedPlace, `Place of warning: ${result.warnings[index]}`);
}

export function assertPlaceListsMatchTextLists(result: PlacedVerifyResult): void {
    assert.equal(result.problemPlaces.length, result.problems.length);
    assert.equal(result.warningPlaces.length, result.warnings.length);
}
