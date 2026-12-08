import { readdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { loadMarks, loadParsed } from './serveHandlers';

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
