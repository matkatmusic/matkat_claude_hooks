import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { Hook, On } from 'claude-code';
import { getDispatchWithSwap, getStopEvent, listCommandsRunWith, registerSwapWatch } from './swapTestHelpers';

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

function createSwapWatcherWithFailedMarker(on: On, teamName: string) {
    const runCommands: string[][] = [];
    const swapFailedMarker = { exists: false };
    registerStaticHandlers(on);
    on('fs.exists', createFsExistsHandler(swapFailedMarker));
    on('env.get', createEnvGetHandler(teamName));
    on('process.run', createProcessRunHandler(runCommands));
    return { runCommands, swapFailedMarker };
}

async function assertStopAboveSwapPercentInTeamChatStartsSwapScriptOnce($: Engine, on: On) {
    const { swapCommands } = registerSwapWatch($, on, 'team a');
    await $.classic.Stop(getStopEvent());
    expect(swapCommands).toHaveLength(1);
    expect(swapCommands[0]!.slice(0, 3)).toEqual(['tmux', 'run-shell', '-b']);
    expect(swapCommands[0]![3]).toContain('swapChat.ts');
    expect(swapCommands[0]![3]).toContain('team a orchestrator 1');
}

async function assertSwapCommandPassesSessionIdAsFourthArgumentOfSwapFailed($: Engine, on: On) {
    const { swapCommands } = registerSwapWatch($, on, 'team a');
    await $.classic.Stop(getStopEvent());
    expect(swapCommands[0]![3]).toContain("swapFailed.ts 'team a' 'orchestrator' 'team a orchestrator 1' 'sess-9'");
}

async function assertSecondStopAboveSwapPercentStartsNoSecondSwap($: Engine, on: On) {
    const { swapCommands } = registerSwapWatch($, on, 'team a');
    await $.classic.Stop(getStopEvent());
    await $.classic.Stop(getStopEvent());
    expect(swapCommands).toHaveLength(1);
}

async function assertStopAfterFailedSwapStartsSwapScriptAgain($: Engine, on: On) {
    const { runCommands, swapFailedMarker } = createSwapWatcherWithFailedMarker(on, 'team a');
    await $.classic.Stop(getStopEvent());
    expect(listCommandsRunWith(runCommands, 'tmux')).toHaveLength(1);
    swapFailedMarker.exists = true;
    await $.classic.Stop(getStopEvent());
    expect(listCommandsRunWith(runCommands, 'tmux')).toHaveLength(2);
}

async function assertStopAfterFailedSwapRemovesSwapFailedMarker($: Engine, on: On) {
    const { runCommands, swapFailedMarker } = createSwapWatcherWithFailedMarker(on, 'team a');
    await $.classic.Stop(getStopEvent());
    swapFailedMarker.exists = true;
    await $.classic.Stop(getStopEvent());
    const removeCommands = listCommandsRunWith(runCommands, 'rm');
    expect(removeCommands).toHaveLength(1);
    expect(removeCommands[0]![1]).toContain('/swap-failed/');
    expect(removeCommands[0]![1]!.endsWith('/swap-failed/sess-9')).toBe(true);
}

async function assertStopWithNoTeamNameStartsNoSwap($: Engine, on: On) {
    const { swapCommands } = registerSwapWatch($, on, undefined);
    await $.classic.Stop(getStopEvent());
    expect(swapCommands).toEqual([]);
}

test('a Stop above the swap percent in a team chat starts the swap script once', assertStopAboveSwapPercentInTeamChatStartsSwapScriptOnce);
test('the swap command passes the session id as the fourth argument of swapFailed.ts', assertSwapCommandPassesSessionIdAsFourthArgumentOfSwapFailed);
test('a second Stop above the swap percent starts no second swap', assertSecondStopAboveSwapPercentStartsNoSecondSwap);
test('a Stop after a failed swap starts the swap script again', assertStopAfterFailedSwapStartsSwapScriptAgain);
test('a Stop after a failed swap removes the swap-failed marker', assertStopAfterFailedSwapRemovesSwapFailedMarker);
test('a Stop with no team name starts no swap', assertStopWithNoTeamNameStartsNoSwap);
