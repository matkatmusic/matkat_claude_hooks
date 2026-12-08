// @ts-ignore bun:test has no types in this tsconfig
import { test, expect } from 'bun:test';
import type { On } from 'claude-code';
import type { Engine } from 'claude-code/testing';
import { watchSwap } from './swapTestHelpers';

type RecordedHandler = (engine: unknown, event: Record<string, unknown>) => Record<string, unknown>;

function createRecordingOn(registeredHandlers: Record<string, RecordedHandler>): On {
    function storeHandler(eventName: string, handler: RecordedHandler) {
        registeredHandlers[eventName] = handler;
    }
    return storeHandler as unknown as On;
}

function watchSwapWithRecordedHandlers(teamName: string | undefined) {
    const registeredHandlers: Record<string, RecordedHandler> = {};
    const on = createRecordingOn(registeredHandlers);
    const { swapCommands } = watchSwap({} as Engine, on, teamName);
    return { registeredHandlers, swapCommands };
}

function assertTeamNameEnvironmentValueIsTheTeamName() {
    // Register the handlers for a team named "team a".
    const { registeredHandlers } = watchSwapWithRecordedHandlers('team a');
    // Ask the environment handler for the team name.
    const result = registeredHandlers['env.get']!({}, { name: 'CLAUDE_TMUX_TEAM_NAME' });
    // The answer is the team name.
    expect(result).toEqual({ value: 'team a' });
}

function assertTeamJobEnvironmentValueIsOrchestrator() {
    // Register the handlers for a team named "team a".
    const { registeredHandlers } = watchSwapWithRecordedHandlers('team a');
    // Ask the environment handler for the team job.
    const result = registeredHandlers['env.get']!({}, { name: 'CLAUDE_TMUX_TEAM_JOB' });
    // The answer is the orchestrator job.
    expect(result).toEqual({ value: 'orchestrator' });
}

function assertTeamChatNameEnvironmentValueNamesTheTeamAndJob() {
    // Register the handlers for a team named "team a".
    const { registeredHandlers } = watchSwapWithRecordedHandlers('team a');
    // Ask the environment handler for the team chat name.
    const result = registeredHandlers['env.get']!({}, { name: 'CLAUDE_TMUX_TEAM_CHAT_NAME' });
    // The answer holds the team name, the job and the chat number.
    expect(result).toEqual({ value: 'team a orchestrator 1' });
}

function assertUnknownEnvironmentNameHasNoValue() {
    // Register the handlers for a team named "team a".
    const { registeredHandlers } = watchSwapWithRecordedHandlers('team a');
    // Ask the environment handler for a name it does not know.
    const result = registeredHandlers['env.get']!({}, { name: 'CLAUDE_TMUX_NAME' });
    // The answer has no value.
    expect(result).toEqual({ value: undefined });
}

function assertMissingTeamNameLeavesTheTeamNameEnvironmentValueEmpty() {
    // Register the handlers with no team name.
    const { registeredHandlers } = watchSwapWithRecordedHandlers(undefined);
    // Ask the environment handler for the team name.
    const result = registeredHandlers['env.get']!({}, { name: 'CLAUDE_TMUX_TEAM_NAME' });
    // The answer has no value.
    expect(result).toEqual({ value: undefined });
}

function assertProcessRunHandlerStoresTheCommand() {
    // Register the handlers for a team named "team a".
    const { registeredHandlers, swapCommands } = watchSwapWithRecordedHandlers('team a');
    // Run one command through the process handler.
    registeredHandlers['process.run']!({}, { argv: ['tmux', 'run-shell'] });
    // The command list holds that command.
    expect(swapCommands).toEqual([['tmux', 'run-shell']]);
}

function assertProcessRunHandlerAnswersWithExitCodeZero() {
    // Register the handlers for a team named "team a".
    const { registeredHandlers } = watchSwapWithRecordedHandlers('team a');
    // Run one command through the process handler.
    const result = registeredHandlers['process.run']!({}, { argv: ['tmux', 'run-shell'] });
    // The answer reports exit code zero.
    expect(result).toEqual({ value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } });
}

function assertNoCommandIsStoredBeforeAnyRun() {
    // Register the handlers for a team named "team a".
    const { swapCommands } = watchSwapWithRecordedHandlers('team a');
    // No command ran, so the command list is empty.
    expect(swapCommands).toEqual([]);
}

function assertFileExistsHandlerAnswersFalse() {
    // Register the handlers for a team named "team a".
    const { registeredHandlers } = watchSwapWithRecordedHandlers('team a');
    // Ask the file exists handler about a path.
    const result = registeredHandlers['fs.exists']!({}, { path: '/any/path' });
    // The answer is false.
    expect(result).toEqual({ value: false });
}

function assertFileReadHandlerAnswersWithSwapPercentThirty() {
    // Register the handlers for a team named "team a".
    const { registeredHandlers } = watchSwapWithRecordedHandlers('team a');
    // Ask the file read handler for the dispatch file.
    const result = registeredHandlers['fs.read']!({}, { path: '/any/dispatch.json' });
    // The dispatch file text holds a swap percent of 30.
    const dispatchFile = JSON.parse(String(result.value));
    expect(dispatchFile.values['context-exit']['CLAUDE_HOOKS_CONTEXT_EXIT_SWAP_PERCENT']).toBe('30');
}

function assertSessionIdHandlerAnswersWithTheTestSessionId() {
    // Register the handlers for a team named "team a".
    const { registeredHandlers } = watchSwapWithRecordedHandlers('team a');
    // Ask the session id handler for the id.
    const result = registeredHandlers['session.id']!({}, {});
    // The answer is the test session id.
    expect(result).toEqual({ value: 'sess-9' });
}

function assertSessionUsageHandlerAnswersWithContextPercentThirtyFive() {
    // Register the handlers for a team named "team a".
    const { registeredHandlers } = watchSwapWithRecordedHandlers('team a');
    // Ask the session usage handler for the usage.
    const result = registeredHandlers['session.usage']!({}, {});
    // The context percent is 35.
    expect(result).toEqual({ value: { startedAt: 0, rateLimits: [], context: { percent: 35, window: 200000 } } });
}

function assertStopHandlerAnswersWithAnEmptyResult() {
    // Register the handlers for a team named "team a".
    const { registeredHandlers } = watchSwapWithRecordedHandlers('team a');
    // Ask the stop handler for its result.
    const result = registeredHandlers['classic.Stop']!({}, {});
    // The answer is an empty result.
    expect(result).toEqual({});
}

test('test_watchSwap_answers_the_team_name_environment_value_with_the_team_name', assertTeamNameEnvironmentValueIsTheTeamName);
test('test_watchSwap_answers_the_team_job_environment_value_with_orchestrator', assertTeamJobEnvironmentValueIsOrchestrator);
test('test_watchSwap_answers_the_team_chat_name_environment_value_with_team_and_job', assertTeamChatNameEnvironmentValueNamesTheTeamAndJob);
test('test_watchSwap_answers_an_unknown_environment_name_with_no_value', assertUnknownEnvironmentNameHasNoValue);
test('test_watchSwap_answers_the_team_name_with_no_value_without_a_team_name', assertMissingTeamNameLeavesTheTeamNameEnvironmentValueEmpty);
test('test_watchSwap_stores_each_command_the_process_handler_runs', assertProcessRunHandlerStoresTheCommand);
test('test_watchSwap_answers_a_process_run_with_exit_code_zero', assertProcessRunHandlerAnswersWithExitCodeZero);
test('test_watchSwap_stores_no_command_before_any_run', assertNoCommandIsStoredBeforeAnyRun);
test('test_watchSwap_answers_a_file_exists_check_with_false', assertFileExistsHandlerAnswersFalse);
test('test_watchSwap_answers_a_file_read_with_a_swap_percent_of_thirty', assertFileReadHandlerAnswersWithSwapPercentThirty);
test('test_watchSwap_answers_the_session_id_with_the_test_session_id', assertSessionIdHandlerAnswersWithTheTestSessionId);
test('test_watchSwap_answers_the_session_usage_with_a_context_percent_of_thirty_five', assertSessionUsageHandlerAnswersWithContextPercentThirtyFive);
test('test_watchSwap_answers_a_stop_with_an_empty_result', assertStopHandlerAnswersWithAnEmptyResult);
