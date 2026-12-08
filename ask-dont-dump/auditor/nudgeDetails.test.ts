import { expect, test } from 'bun:test';
import { addReadCalls, addReadResults, containsToolResult, findNudgeDetails, isNewFormatNudge, type ReadCall } from './nudgeDetails';

function getNudgeFilePath(): string {
    return '/work/p/.claude_hooks/ask-dont-dump/s1.json';
}

function getNudgeText(): string {
    return `ask-dont-dump flagged your last reply. Read ${getNudgeFilePath()} and do each item in its "do" list.`;
}

function getDetails() {
    return [{ did: 'Reported a bug', do: 'Fix it', proof: 'There is a crash.' }];
}

function buildReads(turnIndex: number, resultText?: string) {
    const reads: ReadCall[] = [];
    addReadCalls(reads, turnIndex, [{ type: 'tool_use', id: 'r1', name: 'Read', input: { file_path: getNudgeFilePath() } }]);
    if (resultText !== undefined)
        addReadResults(reads, [{ type: 'tool_result', tool_use_id: 'r1', content: resultText }]);
    return reads;
}

function addLineNumbers(jsonText: string): string {
    const lines = jsonText.split('\n');
    const numberedLines: string[] = [];
    for (const [index, text] of lines.entries()) {
        numberedLines.push(`     ${index + 1}→${text}`);
    }
    return numberedLines.join('\n');
}

function assertReadResultWithLineNumbersParsesIntoDetails() {
    const detailsJson = JSON.stringify(getDetails(), null, 2);
    const numbered = addLineNumbers(detailsJson);
    expect(findNudgeDetails(buildReads(3, numbered), getNudgeText(), 3, 5)).toEqual(getDetails());
}

function assertNudgePathWithSpacesFindsDetails() {
    const spacedPath = '/Users/x/Desktop/claude code src/RevEng/.claude_hooks/ask-dont-dump/a.json';
    const spacedNudgeText = `ask-dont-dump flagged your last reply. Read ${spacedPath} and do each item in its "do" list.`;
    const reads: ReadCall[] = [];
    addReadCalls(reads, 3, [{ type: 'tool_use', id: 'r1', name: 'Read', input: { file_path: spacedPath } }]);
    addReadResults(reads, [{ type: 'tool_result', tool_use_id: 'r1', content: JSON.stringify(getDetails()) }]);
    expect(findNudgeDetails(reads, spacedNudgeText, 3, 5)).toEqual(getDetails());
}

function findDetailsInOldShapeReadResult() {
    const oldShape = JSON.stringify({ did: [], do: [], phrases: [] }, null, 2);
    findNudgeDetails(buildReads(3, oldShape), getNudgeText(), 3, 5);
}

function assertOldShapeReadResultThrows() {
    expect(findDetailsInOldShapeReadResult).toThrow();
}

function assertReadOutsideNudgeWindowIsIgnored() {
    const reads = buildReads(7, JSON.stringify(getDetails()));
    expect(findNudgeDetails(reads, getNudgeText(), 3, 5)).toBeUndefined();
}

function assertReadWithNoResultGivesNoDetails() {
    expect(findNudgeDetails(buildReads(3), getNudgeText(), 3, 5)).toBeUndefined();
}

function assertOnlyReadToolCallsAreTracked() {
    const reads: ReadCall[] = [];
    addReadCalls(reads, 0, [{ type: 'tool_use', id: 'b1', name: 'Bash', input: {} }]);
    expect(reads).toHaveLength(0);
}

function assertNewNudgeFormatIsToldFromOldOne() {
    expect(isNewFormatNudge(getNudgeText())).toBe(true);
    expect(isNewFormatNudge('Your last message reported a bug.')).toBe(false);
}

function assertToolResultBlockIsToldFromPlainText() {
    expect(containsToolResult([{ type: 'tool_result' }])).toBe(true);
    expect(containsToolResult('hello')).toBe(false);
}

test('a Read result with line numbers parses into the details', assertReadResultWithLineNumbersParsesIntoDetails);
test('a nudge path with spaces still finds the details', assertNudgePathWithSpacesFindsDetails);
test('an old-shape Read result throws', assertOldShapeReadResultThrows);
test('a Read outside the nudge window is ignored', assertReadOutsideNudgeWindowIsIgnored);
test('a Read with no result gives no details', assertReadWithNoResultGivesNoDetails);
test('only Read tool calls are tracked', assertOnlyReadToolCallsAreTracked);
test('the new nudge format is told from the old one', assertNewNudgeFormatIsToldFromOldOne);
test('a tool_result block is told from plain text', assertToolResultBlockIsToldFromPlainText);
