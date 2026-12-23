import type { EngineInterface } from 'claude-code';
import { logHookFailure } from './logHookFailure';
import { getPluginName, getToastMilliseconds, getDispatcherDir } from './dispatchSettings';
let readySessionId = '';

async function writeModReadyFile($: EngineInterface, sessionId: string): Promise<void> {
    if (sessionId === readySessionId)
        return;
    readySessionId = sessionId;
    await $.fs.write(`${$.plugin.root}/${getDispatcherDir()}/mod-send/ready/${sessionId}`, '');
}

async function sendTakenText($: EngineInterface, text: string): Promise<void> {
    if (!text.startsWith('/')) {
        await $.prompt.submit({ text, asUser: true });
        return;
    }
    // the prompt.submit hook of register.ts writes the stop-hooks-off marker when this command starts
    const [commandWord] = text.split(' ', 1);
    await $.command.run({ command: commandWord!.slice(1), args: text.slice(commandWord!.length + 1) });
}

async function readModSendInbox($: EngineInterface): Promise<void> {
    const sessionId = await $.session.id();
    await writeModReadyFile($, sessionId);
    const inboxFile = `${$.plugin.root}/${getDispatcherDir()}/mod-send/inbox/${sessionId}`;
    if (!await $.fs.exists(inboxFile))
        return;
    // the move takes the text: the sender sees the inbox file gone, and no second take can happen
    const takenFile = `${inboxFile}.taken`;
    const moveResult = await $.process.run(['mv', inboxFile, takenFile]);
    if (moveResult.exitCode !== 0)
        return;
    const text = await $.fs.read(takenFile);
    await sendTakenText($, text);
    await $.process.run(['rm', takenFile]);
}

async function reportModSendFailure($: EngineInterface, failure: unknown): Promise<void> {
    const message = failure instanceof Error ? failure.message : String(failure);
    $.ui.toast(`a swap message did not reach this chat: ${message}`, { timeoutMs: getToastMilliseconds() });
    await logHookFailure($, getPluginName(), 'session.start', { kind: 'throw', message, budget: 0 });
}

export function launchModSendTimer($: EngineInterface): void {
    $.clock.every(500, () => {
        void readModSendInbox($).catch(failure => reportModSendFailure($, failure));
    });
}
