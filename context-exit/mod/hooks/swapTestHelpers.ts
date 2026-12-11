// test-helpers
import type { Hook, On } from 'claude-code';
import type { Engine } from 'claude-code/testing';

export function getDispatchWithSwap(): string {
    return '{ "debugLoggingEnabled": false, "enablements": { "context-exit": { "turn.complete": true, "classic.Stop": true } }, "values": { "context-exit": { "CLAUDE_HOOKS_CONTEXT_EXIT_WARNING_PERCENTS": "30,50,80", "CLAUDE_HOOKS_CONTEXT_EXIT_SWAP_PERCENT": "30", "CLAUDE_HOOKS_CONTEXT_EXIT_CANNOT_SWAP_NOTICE": "cannot swap notice text" } } }';
}

export function getStopEvent() {
    return { stop_hook_active: false, transcript_path: '/logs/chat.jsonl' } as const;
}

function getEmptyStopResult() {
    return {};
}

function getFalseValueResult() {
    return { value: false };
}

function getDispatchFileResult() {
    return { value: getDispatchWithSwap() };
}

function getSessionIdResult() {
    return { value: 'sess-9' };
}

function getSessionUsageResult() {
    return { value: { startedAt: 0, rateLimits: [], context: { percent: 35, window: 200000 } } };
}

function registerStaticHandlers(on: On) {
    on('classic.Stop', getEmptyStopResult);
    on('fs.exists', getFalseValueResult);
    on('fs.read', getDispatchFileResult);
    on('session.id', getSessionIdResult);
    on('session.usage', getSessionUsageResult);
}

function createEnvGetHandler(teamName: string | undefined): Hook<'env.get'> {
    const getTeamEnvironmentValue: Hook<'env.get'> = (_$, e) => {
        if (teamName === undefined)
            return { value: undefined };
        const values: Record<string, string> = { CLAUDE_TMUX_TEAM_NAME: teamName, CLAUDE_TMUX_TEAM_JOB: 'orchestrator', CLAUDE_TMUX_TEAM_CHAT_NAME: `${teamName} orchestrator 1` };
        return { value: values[e.name] };
    };
    return getTeamEnvironmentValue;
}

function createProcessRunHandler(swapCommands: string[][]): Hook<'process.run'> {
    const storeRunCommand: Hook<'process.run'> = (_$, e) => {
        swapCommands.push([...e.argv]);
        return { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } };
    };
    return storeRunCommand;
}

export function registerSwapWatch($: Engine, on: On, teamName: string | undefined) {
    const swapCommands: string[][] = [];
    registerStaticHandlers(on);
    on('env.get', createEnvGetHandler(teamName));
    on('process.run', createProcessRunHandler(swapCommands));
    return { swapCommands };
}

export function listCommandsRunWith(runCommands: string[][], executableName: string): string[][] {
    const matchingCommands: string[][] = [];
    for (const command of runCommands) {
        const isMatchingCommand = command[0] === executableName;
        if (isMatchingCommand)
            matchingCommands.push(command);
    }
    return matchingCommands;
}
