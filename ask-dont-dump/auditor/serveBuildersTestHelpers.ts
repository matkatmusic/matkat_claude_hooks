// test-helpers
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';

export interface TaskFixture { id: string; subject: string; status: string }
export interface BatchFixture { projectDir: string; configDir: string; oldConfigDir: string | undefined }

export function getReplyText(): string {
    return 'a reply with <b>markup</b>';
}

export async function writeSessionTranscript(transcriptPath: string, sessionId: string, cwd?: string): Promise<void> {
    const prompt = { type: 'user', uuid: 'u1', sessionId, cwd, timestamp: '2026-10-30T06:00:00.000Z', origin: { kind: 'human' }, message: { content: 'a question' } };
    const reply = { type: 'assistant', uuid: 'u2', sessionId, cwd, timestamp: '2026-10-30T06:00:01.000Z', message: { id: 'm1', content: [{ type: 'text', text: getReplyText() }] } };
    await Bun.write(transcriptPath, `${JSON.stringify(prompt)}\n${JSON.stringify(reply)}\n`);
}

export async function createBatchFixture(sessionId: string, transcriptPath: string, tasks: TaskFixture[]): Promise<BatchFixture> {
    const projectDir = mkdtempSync(`${tmpdir()}/auditor-batch-project-`);
    const configDir = mkdtempSync(`${tmpdir()}/auditor-batch-config-`);
    const oldConfigDir = process.env.CLAUDE_CONFIG_DIR;
    process.env.CLAUDE_CONFIG_DIR = configDir;
    await Bun.write(`${projectDir}/.claude/settings.json`, JSON.stringify({ env: { CLAUDE_CODE_TASK_LIST_ID: 'list-1' } }));
    for (const task of tasks)
        await Bun.write(`${configDir}/tasks/list-1/${task.id}.json`, JSON.stringify(task));
    await writeSessionTranscript(transcriptPath, sessionId, projectDir);
    return { projectDir, configDir, oldConfigDir };
}

export function removeBatchFixture(fixture: BatchFixture): void {
    rmSync(fixture.projectDir, { recursive: true });
    rmSync(fixture.configDir, { recursive: true });
    if (fixture.oldConfigDir === undefined)
        delete process.env.CLAUDE_CONFIG_DIR;
    else
        process.env.CLAUDE_CONFIG_DIR = fixture.oldConfigDir;
}
