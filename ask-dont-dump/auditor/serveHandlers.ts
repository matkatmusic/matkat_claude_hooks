import { homedir } from 'node:os';
import { parseTranscript, type ParsedTranscript } from './parseTranscript';

type ParsedRow = ParsedTranscript['rows'][number];

function getMarksDir(): string {
    return `${import.meta.dir}/marks`;
}

function getVerdicts(): string[] {
    return ['correct', 'wrong', 'missed'];
}

function getExpectedActions(): string[] {
    return ['ask', 'task', 'askAndTask', 'none'];
}

interface CheckMark { state: string; phrase: string; verdict: string | null; reason: string; note: string }
interface ReplyMark { promptText: string; replyText: string; checks: Record<string, CheckMark> }
interface MarksFile { transcriptPath: string; replies: Record<string, ReplyMark>; expectedActions: Record<string, string> }
interface MarkBody { replyUuid?: unknown; question?: unknown; verdict?: unknown; reason?: unknown; note?: unknown }
interface ExpectedActionBody { replyUuid?: unknown; expectedAction?: unknown }

export async function loadMarks(transcriptPath: string, sessionId: string): Promise<MarksFile> {
    const marksFile = Bun.file(`${getMarksDir()}/${sessionId}.json`);
    const hasMarksFile = await marksFile.exists();
    if (!hasMarksFile) {
        const tildePath = transcriptPath.replace(homedir(), '~');
        return { transcriptPath: tildePath, replies: {}, expectedActions: {} };
    }
    return await marksFile.json();
}

export async function loadParsed(transcriptPath: string): Promise<ParsedTranscript> {
    return parseTranscript(await Bun.file(transcriptPath).text());
}

function denyMark(message: string) {
    return new Response(message, { status: 400 });
}

function validateMarkBody(body: MarkBody): Response | undefined {
    const isVerdictValid = typeof body.verdict === 'string' && getVerdicts().includes(body.verdict);
    if (!isVerdictValid)
        return denyMark('verdict must be correct, wrong or missed');
    const isTextValid = typeof body.reason === 'string' && typeof body.note === 'string';
    if (!isTextValid)
        return denyMark('reason and note must be strings');
    return undefined;
}

function findRowByUuid(rows: ParsedRow[], replyUuid: unknown): ParsedRow | undefined {
    for (const row of rows) {
        if (row.uuid === replyUuid)
            return row;
    }
    return undefined;
}

function getOrCreateReplyMark(marks: MarksFile, foundRow: ParsedRow): ReplyMark {
    const existingReplyMark = marks.replies[foundRow.uuid];
    if (existingReplyMark !== undefined)
        return existingReplyMark;
    const checks: Record<string, CheckMark> = {};
    for (const check of foundRow.checks)
        checks[check.question] = { state: check.state, phrase: check.phrase, verdict: null, reason: '', note: '' };
    const replyMark = { promptText: foundRow.promptText, replyText: foundRow.replyText, checks };
    marks.replies[foundRow.uuid] = replyMark;
    return replyMark;
}

async function saveMarks(marks: MarksFile, sessionId: string): Promise<void> {
    await Bun.write(`${getMarksDir()}/${sessionId}.json`, JSON.stringify(marks, null, 2) + '\n');
}

async function saveMarkForRow(body: MarkBody, foundRow: ParsedRow, transcriptPath: string, sessionId: string): Promise<Response> {
    const marks = await loadMarks(transcriptPath, sessionId);
    const replyMark = getOrCreateReplyMark(marks, foundRow);
    const checkMark = replyMark.checks[body.question as string];
    if (checkMark === undefined)
        return denyMark('unknown question');
    checkMark.verdict = body.verdict as string;
    checkMark.reason = body.reason as string;
    checkMark.note = body.note as string;
    await saveMarks(marks, sessionId);
    return Response.json(checkMark);
}

export async function applyMarkRequest(request: Request, transcriptPath: string) {
    const body = (await request.json()) as MarkBody;
    const denial = validateMarkBody(body);
    if (denial !== undefined)
        return denial;
    const parsed = await loadParsed(transcriptPath);
    const foundRow = findRowByUuid(parsed.rows, body.replyUuid);
    if (foundRow === undefined)
        return denyMark('unknown replyUuid');
    return await saveMarkForRow(body, foundRow, transcriptPath, parsed.sessionId);
}

export async function applyExpectedActionRequest(request: Request, transcriptPath: string) {
    const body = (await request.json()) as ExpectedActionBody;
    const { replyUuid, expectedAction } = body;
    const isActionValid = typeof expectedAction === 'string' && getExpectedActions().includes(expectedAction);
    if (!isActionValid)
        return denyMark('expectedAction must be ask, task, askAndTask or none');
    const parsed = await loadParsed(transcriptPath);
    const isReplyFound = findRowByUuid(parsed.rows, replyUuid) !== undefined;
    if (!isReplyFound)
        return denyMark('unknown replyUuid');
    const marks = await loadMarks(transcriptPath, parsed.sessionId);
    marks.expectedActions[replyUuid as string] = expectedAction;
    await saveMarks(marks, parsed.sessionId);
    return Response.json({ expectedAction });
}
