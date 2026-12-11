import { expect, test } from 'bun:test';
import { addReadCalls, addReadResults, containsToolResult, findNudgeDetails, isNewFormatNudge, type ReadCall } from './nudgeDetails';
import { buildReads, getDetails, getNudgeText } from './nudgeDetailsTestHelpers';

test('a Read result with line numbers parses into the details', () => {
    const detailsJson = JSON.stringify(getDetails(), null, 2);
    const lines = detailsJson.split('\n');
    const numberedLines: string[] = [];
    for (const [index, text] of lines.entries()) {
        numberedLines.push(`     ${index + 1}→${text}`);
    }
    const numbered = numberedLines.join('\n');
    expect(findNudgeDetails(buildReads(3, numbered), getNudgeText(), 3, 5)).toEqual(getDetails());
});

test('a nudge path with spaces still finds the details', () => {
    const spacedPath = '/Users/x/Desktop/claude code src/RevEng/.claude_hooks/ask-dont-dump/a.json';
    const spacedNudgeText = `ask-dont-dump flagged your last reply. Read ${spacedPath} and do each item in its "do" list.`;
    const reads: ReadCall[] = [];
    addReadCalls(reads, 3, [{ type: 'tool_use', id: 'r1', name: 'Read', input: { file_path: spacedPath } }]);
    addReadResults(reads, [{ type: 'tool_result', tool_use_id: 'r1', content: JSON.stringify(getDetails()) }]);
    expect(findNudgeDetails(reads, spacedNudgeText, 3, 5)).toEqual(getDetails());
});

test('an old-shape Read result throws', () => {
    function findDetailsInOldShapeReadResult() {
        const oldShape = JSON.stringify({ did: [], do: [], phrases: [] }, null, 2);
        findNudgeDetails(buildReads(3, oldShape), getNudgeText(), 3, 5);
    }
    expect(findDetailsInOldShapeReadResult).toThrow();
});

test('a Read outside the nudge window is ignored', () => {
    const reads = buildReads(7, JSON.stringify(getDetails()));
    expect(findNudgeDetails(reads, getNudgeText(), 3, 5)).toBeUndefined();
});

test('a Read with no result gives no details', () => {
    expect(findNudgeDetails(buildReads(3), getNudgeText(), 3, 5)).toBeUndefined();
});

test('only Read tool calls are tracked', () => {
    const reads: ReadCall[] = [];
    addReadCalls(reads, 0, [{ type: 'tool_use', id: 'b1', name: 'Bash', input: {} }]);
    expect(reads).toHaveLength(0);
});

test('the new nudge format is told from the old one', () => {
    expect(isNewFormatNudge(getNudgeText())).toBe(true);
    expect(isNewFormatNudge('Your last message reported a bug.')).toBe(false);
});

test('a tool_result block is told from plain text', () => {
    expect(containsToolResult([{ type: 'tool_result' }])).toBe(true);
    expect(containsToolResult('hello')).toBe(false);
});
