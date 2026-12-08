import { addReadCalls, addReadResults, containsToolResult, readTextBlocks, type Content, type ReadCall } from './nudgeDetails';
import { applyNudges, buildChecks, type CheckRow, type Turn } from './turnChecks';

function getPluginName(): string {
    return 'ask-dont-dump';
}

function getAuditStartTime(): string {
    return '2026-10-30T06:00:00.000Z';
}

export interface ReplyRow { uuid: string; promptText: string; replyText: string; checks: CheckRow[] }
export interface ParsedTranscript { sessionId: string; projectRoot: string; rows: ReplyRow[] }

interface Line {
    type: string;
    isSidechain?: boolean;
    isMeta?: boolean;
    uuid: string;
    sessionId: string;
    cwd: string;
    timestamp: string;
    origin?: { kind: string; name?: string };
    message: { id?: string; content: Content };
}

function addPromptTurn(turns: Turn[], line: Line) {
    const isToolResult = containsToolResult(line.message.content);
    const isMeta = line.isMeta === true;
    const isSkippedPrompt = isToolResult || isMeta;
    if (isSkippedPrompt)
        return;
    const isPluginPrompt = line.origin?.kind === 'plugin';
    const isOwnPlugin = line.origin?.name === getPluginName();
    const isNudge = isPluginPrompt && isOwnPlugin;
    const promptText = readTextBlocks(line.message.content);
    turns.push({ promptText, isNudge, nudgeText: '', flagged: undefined, isDetailsUnread: false, replyUuid: '', replyMessageId: '', replyText: '' });
}

function setReplyText(turn: Turn, line: Line, text: string) {
    const isSameMessage = turn.replyMessageId === line.message.id;
    if (isSameMessage) {
        turn.replyText += `\n\n${text}`;
        return;
    }
    turn.replyMessageId = line.message.id as string;
    turn.replyUuid = line.uuid;
    turn.replyText = text;
}

function addAssistantText(turns: Turn[], line: Line) {
    const text = readTextBlocks(line.message.content);
    const hasText = text.trim() !== '';
    if (!hasText)
        return;
    const turn = turns.at(-1);
    if (turn === undefined)
        throw new Error(`assistant text before any prompt: ${line.uuid}`);
    setReplyText(turn, line, text);
}

function startSession(session: Pick<ParsedTranscript, 'sessionId' | 'projectRoot'>, line: Line) {
    const isTimestampMissing = line.timestamp === undefined;
    if (isTimestampMissing)
        throw new Error(`first conversation line has no timestamp: ${line.uuid}`);
    const isBeforeAuditStart = Date.parse(line.timestamp) < Date.parse(getAuditStartTime());
    if (isBeforeAuditStart)
        throw new Error(`chat log starts at ${line.timestamp}, before the audit start ${getAuditStartTime()}`);
    session.sessionId = line.sessionId;
    session.projectRoot = line.cwd;
}

function addLineContent(turns: Turn[], reads: ReadCall[], line: Line) {
    if (line.type === 'user') {
        addReadResults(reads, line.message.content);
        addPromptTurn(turns, line);
        return;
    }
    addReadCalls(reads, turns.length - 1, line.message.content);
    addAssistantText(turns, line);
}

function addConversationLine(turns: Turn[], reads: ReadCall[], session: Pick<ParsedTranscript, 'sessionId' | 'projectRoot'>, line: Line) {
    const isConversationLine = line.type === 'user' || line.type === 'assistant';
    const isSidechain = line.isSidechain === true;
    const isSkippedLine = !isConversationLine || isSidechain;
    if (isSkippedLine)
        return;
    const isFirstConversationLine = session.sessionId === '';
    if (isFirstConversationLine)
        startSession(session, line);
    addLineContent(turns, reads, line);
}

function buildRows(turns: Turn[]): ReplyRow[] {
    const rows: ReplyRow[] = [];
    for (const turn of turns) {
        if (turn.replyText === '')
            continue;
        rows.push({ uuid: turn.replyUuid, promptText: turn.promptText, replyText: turn.replyText, checks: buildChecks(turn) });
    }
    return rows;
}

export function parseTranscript(rawText: string): ParsedTranscript {
    const turns: Turn[] = [];
    const reads: ReadCall[] = [];
    const session = { sessionId: '', projectRoot: '' };
    for (const rawLine of rawText.split('\n')) {
        if (rawLine === '')
            continue;
        addConversationLine(turns, reads, session, JSON.parse(rawLine));
    }
    applyNudges(turns, reads);
    const rows = buildRows(turns);
    return { sessionId: session.sessionId, projectRoot: session.projectRoot, rows };
}
