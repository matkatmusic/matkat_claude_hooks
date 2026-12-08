import { readdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { parseTranscript, type ParsedTranscript } from './parseTranscript';

type ParsedRow = ParsedTranscript['rows'][number];

function getDataMarker(): string {
    return '__DATA_JSON__';
}

function getPagePath(): string {
    return `${import.meta.dir}/page.html`;
}

// function getPageParts(): string[][] {
//     return [
//         ['__PAGE_STYLE__', `${import.meta.dir}/pageStyle.css`],
//         ['__PAGE_SAVE__', `${import.meta.dir}/pageSave.js`],
//         ['__PAGE_DRAW__', `${import.meta.dir}/pageDraw.js`],
//     ];
// }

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

async function loadMarks(transcriptPath: string, sessionId: string): Promise<MarksFile> {
    const marksFile = Bun.file(`${getMarksDir()}/${sessionId}.json`);
    const hasMarksFile = await marksFile.exists();
    if (!hasMarksFile) {
        const tildePath = transcriptPath.replace(homedir(), '~');
        return { transcriptPath: tildePath, replies: {}, expectedActions: {} };
    }
    return await marksFile.json();
}

async function loadParsed(transcriptPath: string): Promise<ParsedTranscript> {
    return parseTranscript(await Bun.file(transcriptPath).text());
}

// async function fillPageParts(): Promise<string> {
//     let template = await Bun.file(getPagePath()).text();
//     for (const [marker, partPath] of getPageParts()) {
//         const partText = await Bun.file(partPath).text();
//         function getPartText() {
//             return partText;
//         }
//         template = template.replace(marker, getPartText);
//     }
//     return template;
// }

export async function buildPage(transcriptPath: string) {
    const parsed = await loadParsed(transcriptPath);
    const marks = await loadMarks(transcriptPath, parsed.sessionId);
    const pageData = { transcriptPath, rows: parsed.rows, marks: marks.replies, expectedActions: marks.expectedActions };
    const lessThanSafeJson = JSON.stringify(pageData).replaceAll('<', '\\u003c');
    const safeJson = lessThanSafeJson.replaceAll('&', '\\u0026');
    const template = await Bun.file(getPagePath()).text();
    function getSafeJson() {
        return safeJson;
    }
    return template.replace(getDataMarker(), getSafeJson);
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

async function loadTaskDirectory(projectRoot: string): Promise<string> {
    const settings = await Bun.file(`${projectRoot}/.claude/settings.json`).json();
    const taskListId = settings.env?.CLAUDE_CODE_TASK_LIST_ID;
    if (taskListId === undefined)
        throw new Error(`${projectRoot}/.claude/settings.json has no env.CLAUDE_CODE_TASK_LIST_ID`);
    const configDir = process.env.CLAUDE_CONFIG_DIR ?? `${homedir()}/.claude`;
    return `${configDir}/tasks/${taskListId}`;
}

async function loadOpenSubjects(taskDir: string): Promise<Record<number, string>> {
    // Integer keys iterate in numeric order.
    const openSubjects: Record<number, string> = {};
    for (const fileName of await readdir(taskDir)) {
        const isTaskFile = fileName.endsWith('.json');
        if (!isTaskFile)
            continue;
        const task = await Bun.file(`${taskDir}/${fileName}`).json();
        const isOpen = task.status === 'pending' || task.status === 'in_progress';
        if (isOpen)
            openSubjects[Number(task.id)] = task.subject;
    }
    return openSubjects;
}

async function loadOpenTasksText(projectRoot: string): Promise<string> {
    const openSubjects = await loadOpenSubjects(await loadTaskDirectory(projectRoot));
    const taskLines: string[] = [];
    for (const id of Object.keys(openSubjects))
        taskLines.push(`#${id} ${openSubjects[Number(id)]}`);
    return taskLines.join('\n');
}

export async function buildBatchState(transcriptPath: string) {
    const parsed = await loadParsed(transcriptPath);
    const marks = await loadMarks(transcriptPath, parsed.sessionId);
    const openTasks = await loadOpenTasksText(parsed.projectRoot);
    const batchState = [];
    for (const row of parsed.rows) {
        const expectedAction = marks.expectedActions[row.uuid];
        if (expectedAction === undefined)
            throw new Error(`reply ${row.uuid} has no expectedAction`);
        batchState.push({ agentReply: row.replyText, userPrompt: row.promptText, openTasks });
    }
    return batchState;
}
