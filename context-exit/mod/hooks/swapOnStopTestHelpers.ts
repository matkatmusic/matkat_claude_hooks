// test-helpers
import type { Hook, On } from 'claude-code';
import { getDispatchWithSwap } from './swapTestHelpers';

function getEmptyStopResult() {
    return {};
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
    on('fs.read', getDispatchFileResult);
    on('session.id', getSessionIdResult);
    on('session.usage', getSessionUsageResult);
}

function createFsExistsHandler(swapFailedMarker: { exists: boolean }): Hook<'fs.exists'> {
    const getFsExistsValue: Hook<'fs.exists'> = (_$, e) => {
        const isSwapFailedMarkerPath = e.path.includes('/swap-failed/');
        if (isSwapFailedMarkerPath)
            return { value: swapFailedMarker.exists };
        return { value: false };
    };
    return getFsExistsValue;
}

function createEnvGetHandler(teamName: string): Hook<'env.get'> {
    const getTeamEnvironmentValue: Hook<'env.get'> = (_$, e) => {
        const values: Record<string, string> = { CLAUDE_TMUX_TEAM_NAME: teamName, CLAUDE_TMUX_TEAM_JOB: 'orchestrator', CLAUDE_TMUX_TEAM_CHAT_NAME: `${teamName} orchestrator 1` };
        return { value: values[e.name] };
    };
    return getTeamEnvironmentValue;
}

function createProcessRunHandler(runCommands: string[][]): Hook<'process.run'> {
    const storeRunCommand: Hook<'process.run'> = (_$, e) => {
        runCommands.push([...e.argv]);
        return { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } };
    };
    return storeRunCommand;
}

export function createSwapWatcherWithFailedMarker(on: On, teamName: string) {
    const runCommands: string[][] = [];
    const swapFailedMarker = { exists: false };
    registerStaticHandlers(on);
    on('fs.exists', createFsExistsHandler(swapFailedMarker));
    on('env.get', createEnvGetHandler(teamName));
    on('process.run', createProcessRunHandler(runCommands));
    return { runCommands, swapFailedMarker };
}
