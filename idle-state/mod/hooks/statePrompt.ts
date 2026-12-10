import type { EngineInterface } from 'claude-code';
import {
    getLateLimitMinutes,
    getMsPerMinute,
    getPluginName,
    getIdleState,
    removeStopHooksOffMarker,
} from './idleStateShared';
import { logHookFailure } from './logHookFailure';

function getStatePromptIntro(template: string) {
    return `This chat is idle, and its cache expires soon.
Reply with only a JSON object that describes the state of this chat for a fresh chat.
Use the shape of this JSON template:

${template}`;
}

function getStatePromptRules() {
    return `Rules for populating the template:
- Do not use any tools.
- Do not put the JSON in a code fence.
- Replace each example value with real values.
- Use an empty array when there is nothing to report for that key.
- Put only unfinished work in \`not_done\`. Put each completed item in \`done\`, never in \`not_done\`.
- For \`runningPrograms\`, give the exact command line that started each program.
- Keep each section under 150 words. This limit does not apply to \`journal\`.`;
}

function getStateJournalRules() {
    return `- In \`journal\`, add one entry for each new part of the work, change of direction, distraction, blocker, dropped idea or finished feature. Do not add one entry for each prompt.
- In \`journal\`, add only work since the last handoff of this chat. Put the entries in time order.
- In each \`journal\` entry, \`promptStart\` is the first 12 words of the prompt that started the work. The prompt is a user prompt or a message from another chat. For a message from another chat, use the first 12 words of the text inside the cross-session-message tag, not the line before the tag. Copy the words exactly.
- For a slash command, do not use the first 12 words: \`promptStart\` is only the first tag of the stored text, for example \`<command-message>matkat-hooks:handoff-state</command-message>\`. The name in this tag has no first \`/\` and keeps the plugin prefix. Do not write the typed \`/\` line.
- In each \`journal\` entry, \`sentence\` is one sentence of what was worked on, and \`proof\` is a commit hash, a task number that exists in the task list now (\`task 12\`), or a file name.
- Never leave \`proof\` empty. Write \`none\` only when \`kind\` is distraction, blocked or dropped. An entry of kind work or finished needs a real proof.
- In each \`journal\` entry, \`kind\` is one of: work, distraction (work off the starting goal of this chat), blocked (stopped by something outside the control of this chat), dropped (an idea the user abandoned), finished.
- When there is no work to add, \`journal\` is an empty array.`;
}

export async function sendStatePrompt($: EngineInterface) {
    const template = await $.fs.read(`${$.plugin.root}/../../shared/idle-state-template.json`);
    getIdleState().statePrompt = `${getStatePromptIntro(template)}\n\n${getStatePromptRules()}\n${getStateJournalRules()}`;
    // void $.prompt.submit({ text: getIdleState().statePrompt });
    async function clearStateAndLogRejectedStatePrompt(failure: unknown) {
        getIdleState().isWritingState = false;
        await removeStopHooksOffMarker($);
        const message = failure instanceof Error ? failure.message : String(failure);
        await logHookFailure($, getPluginName(), 'prompt.submit', { kind: 'throw', message, budget: 0 });
    }
    void $.prompt.submit({ text: getIdleState().statePrompt }).catch(clearStateAndLogRejectedStatePrompt);
}

export async function scheduleStatePrompt($: EngineInterface, idleMinutes: number) {
    getIdleState().lastAnswerAt = await $.clock.now();
    async function sendStatePromptUnlessLate() {
        const lateMs = (await $.clock.now()) - getIdleState().lastAnswerAt - idleMinutes * getMsPerMinute();
        const lateLimitMinutes = getLateLimitMinutes();
        const msPerMinute = getMsPerMinute();
        if (lateMs > lateLimitMinutes * msPerMinute)
        // computer went to sleep
            return;
        await sendStatePrompt($);
    }
    getIdleState().idleTimer = $.clock.after(idleMinutes * getMsPerMinute(), sendStatePromptUnlessLate);
}
