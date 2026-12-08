import type { EngineInterface } from 'claude-code';

export interface OpenTask { id: string; subject: string }

async function getTaskListId($: EngineInterface): Promise<string> {
    const projectRoot = await $.session.root();
    const settings = JSON.parse(await $.fs.read(`${projectRoot}/.claude/settings.json`));
    const taskListId = settings.env?.CLAUDE_CODE_TASK_LIST_ID;
    if (taskListId === undefined)
        throw new Error(`ask-dont-dump: ${projectRoot}/.claude/settings.json has no env.CLAUDE_CODE_TASK_LIST_ID`);
    return taskListId;
}

async function getTaskDirectory($: EngineInterface, taskListId: string): Promise<string> {
    const configDir = await $.env.get('CLAUDE_CONFIG_DIR');
    const hasConfigDir = Boolean(configDir);
    if (hasConfigDir)
        return `${configDir}/tasks/${taskListId}`;
    const home = await $.env.get('HOME');
    if (home === undefined)
        throw new Error('ask-dont-dump: HOME is not set');
    return `${home}/.claude/tasks/${taskListId}`;
}

async function readOpenTaskFromFile($: EngineInterface, taskFilePath: string): Promise<OpenTask | undefined> {
    const task = JSON.parse(await $.fs.read(taskFilePath));
    const isOpen = task.status === 'pending' || task.status === 'in_progress';
    if (!isOpen)
        return undefined;
    return { id: String(task.id), subject: task.subject };
}

export async function loadOpenTasks($: EngineInterface): Promise<OpenTask[]> {
    const taskListId = await getTaskListId($);
    const taskDir = await getTaskDirectory($, taskListId);
    const entries = await $.fs.list(taskDir);
    const openTasks: OpenTask[] = [];
    for (const entry of entries) {
        const isTaskFile = entry.name.endsWith('.json');
        if (!isTaskFile)
            continue;
        const openTask = await readOpenTaskFromFile($, `${taskDir}/${entry.name}`);
        if (openTask !== undefined)
            openTasks.push(openTask);
    }
    return openTasks;
}

export function isEveryTaskNumberOpen(reply: string, openTasks: OpenTask[]): boolean {
    let numberCount = 0;
    for (const match of reply.matchAll(/#(\d+)/g)) {
        numberCount++;
        let isOpen = false;
        for (const task of openTasks) {
            const isSameTask = task.id === match[1];
            if (isSameTask)
                isOpen = true;
        }
        if (!isOpen)
            return false;
    }
    return numberCount > 0;
}

export function formatOpenTasks(openTasks: OpenTask[]): string {
    const lines: string[] = [];
    for (const task of openTasks)
        lines.push(`#${task.id} ${task.subject}`);
    return lines.join('\n');
}
