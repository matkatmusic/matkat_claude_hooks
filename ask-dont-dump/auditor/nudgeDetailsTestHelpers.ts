// test-helpers
import { addReadCalls, addReadResults, type ReadCall } from './nudgeDetails';

export function getNudgeFilePath(): string {
    return '/work/p/.claude_hooks/ask-dont-dump/s1.json';
}

export function getNudgeText(): string {
    return `ask-dont-dump flagged your last reply. Read ${getNudgeFilePath()} and do each item in its "do" list.`;
}

export function getDetails() {
    return [{ did: 'Reported a bug', do: 'Fix it', proof: 'There is a crash.' }];
}

export function buildReads(turnIndex: number, resultText?: string) {
    const reads: ReadCall[] = [];
    addReadCalls(reads, turnIndex, [{ type: 'tool_use', id: 'r1', name: 'Read', input: { file_path: getNudgeFilePath() } }]);
    if (resultText !== undefined)
        addReadResults(reads, [{ type: 'tool_result', tool_use_id: 'r1', content: resultText }]);
    return reads;
}
