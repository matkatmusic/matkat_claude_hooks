// @ts-ignore bun:test has no types in this tsconfig
import { test, expect } from 'bun:test';
import { registerSwapWithRecordedHandlers } from './swapRecordedHandlers';

// function assertTeamNameEnvironmentValueIsTheTeamName() {
//     // Register the handlers for a team named "team a".
//     const { registeredHandlers } = registerSwapWithRecordedHandlers('team a');
//     // Ask the environment handler for the team name.
//     const result = registeredHandlers['env.get']!({}, { name: 'CLAUDE_TMUX_TEAM_NAME' });
//     // The answer is the team name.
//     expect(result).toEqual({ value: 'team a' });
// }

// function assertTeamJobEnvironmentValueIsOrchestrator() {
//     // Register the handlers for a team named "team a".
//     const { registeredHandlers } = registerSwapWithRecordedHandlers('team a');
//     // Ask the environment handler for the team job.
//     const result = registeredHandlers['env.get']!({}, { name: 'CLAUDE_TMUX_TEAM_JOB' });
//     // The answer is the orchestrator job.
//     expect(result).toEqual({ value: 'orchestrator' });
// }

// function assertTeamChatNameEnvironmentValueNamesTheTeamAndJob() {
//     // Register the handlers for a team named "team a".
//     const { registeredHandlers } = registerSwapWithRecordedHandlers('team a');
//     // Ask the environment handler for the team chat name.
//     const result = registeredHandlers['env.get']!({}, { name: 'CLAUDE_TMUX_TEAM_CHAT_NAME' });
//     // The answer holds the team name, the job and the chat number.
//     expect(result).toEqual({ value: 'team a orchestrator 1' });
// }

// function assertUnknownEnvironmentNameHasNoValue() {
//     // Register the handlers for a team named "team a".
//     const { registeredHandlers } = registerSwapWithRecordedHandlers('team a');
//     // Ask the environment handler for a name it does not know.
//     const result = registeredHandlers['env.get']!({}, { name: 'CLAUDE_TMUX_NAME' });
//     // The answer has no value.
//     expect(result).toEqual({ value: undefined });
// }

// function assertMissingTeamNameLeavesTheTeamNameEnvironmentValueEmpty() {
//     // Register the handlers with no team name.
//     const { registeredHandlers } = registerSwapWithRecordedHandlers(undefined);
//     // Ask the environment handler for the team name.
//     const result = registeredHandlers['env.get']!({}, { name: 'CLAUDE_TMUX_TEAM_NAME' });
//     // The answer has no value.
//     expect(result).toEqual({ value: undefined });
// }

// function assertProcessRunHandlerStoresTheCommand() {
//     // Register the handlers for a team named "team a".
//     const { registeredHandlers, swapCommands } = registerSwapWithRecordedHandlers('team a');
//     // Run one command through the process handler.
//     registeredHandlers['process.run']!({}, { argv: ['tmux', 'run-shell'] });
//     // The command list holds that command.
//     expect(swapCommands).toEqual([['tmux', 'run-shell']]);
// }

// function assertProcessRunHandlerAnswersWithExitCodeZero() {
//     // Register the handlers for a team named "team a".
//     const { registeredHandlers } = registerSwapWithRecordedHandlers('team a');
//     // Run one command through the process handler.
//     const result = registeredHandlers['process.run']!({}, { argv: ['tmux', 'run-shell'] });
//     // The answer reports exit code zero.
//     expect(result).toEqual({ value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } });
// }

// function assertNoCommandIsStoredBeforeAnyRun() {
//     // Register the handlers for a team named "team a".
//     const { swapCommands } = registerSwapWithRecordedHandlers('team a');
//     // No command ran, so the command list is empty.
//     expect(swapCommands).toEqual([]);
// }

// test('test_watchSwap_answers_the_team_name_environment_value_with_the_team_name', assertTeamNameEnvironmentValueIsTheTeamName);
// test('test_watchSwap_answers_the_team_job_environment_value_with_orchestrator', assertTeamJobEnvironmentValueIsOrchestrator);
// test('test_watchSwap_answers_the_team_chat_name_environment_value_with_team_and_job', assertTeamChatNameEnvironmentValueNamesTheTeamAndJob);
// test('test_watchSwap_answers_an_unknown_environment_name_with_no_value', assertUnknownEnvironmentNameHasNoValue);
// test('test_watchSwap_answers_the_team_name_with_no_value_without_a_team_name', assertMissingTeamNameLeavesTheTeamNameEnvironmentValueEmpty);
// test('test_watchSwap_stores_each_command_the_process_handler_runs', assertProcessRunHandlerStoresTheCommand);
// test('test_watchSwap_answers_a_process_run_with_exit_code_zero', assertProcessRunHandlerAnswersWithExitCodeZero);
// test('test_watchSwap_stores_no_command_before_any_run', assertNoCommandIsStoredBeforeAnyRun);
