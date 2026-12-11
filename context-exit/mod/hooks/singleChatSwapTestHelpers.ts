// test-helpers
import type { Engine } from 'claude-code/testing';

export async function sendPrompt($: Engine, text: string) {
    return await $.prompt.submit({ text, wait: false, origin: { kind: 'composer' } });
}

export function listTmuxCommands(runCommands: string[][]): string[][] {
    const tmuxCommands: string[][] = [];
    for (const command of runCommands) {
        const isTmuxCommand = command[0] === 'tmux';
        if (isTmuxCommand)
            tmuxCommands.push(command);
    }
    return tmuxCommands;
}
