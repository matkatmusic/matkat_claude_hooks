// Disabled: the one test set is in claude_hooks/tests/logHookFailure*.test.ts.
// // No test, because the function starts tmux, claude, a network call or a live model: - getModelReplyWithDebugLog
// // @ts-ignore bun:test has no types in this tsconfig
// import { test, expect } from "bun:test";
// import { logHookFailure, logAndRethrowHookFailure } from './logHookFailure';
// import { createFakeEngine, getFailure } from './logHookFailureStubs';
//
// async function assertLogHookFailureWritesOneLineUnderTheDatedLogPath() {
//     // An engine with no files and no git folder.
//     const { engine, files } = createFakeEngine();
//     // Log one failure.
//     await logHookFailure(engine, 'myHook', 'session.start', getFailure('bad'));
//     // The log file holds one line with the time, the session, the event, the kind and the message.
//     const logText = files.get('/work/p/.claude_hooks/logs/2026-01-02/myHook.log');
//     expect(logText).toEqual('2026-01-02T03:04:05.000Z session=sess-9 event=session.start throw: bad\n');
// }
//
// test('test_logHookFailure_writes_one_line_under_the_dated_log_path', assertLogHookFailureWritesOneLineUnderTheDatedLogPath);
//
// async function assertLogHookFailureKeepsTheOldLogText() {
//     // A log file that already holds one line.
//     const logPath = '/work/p/.claude_hooks/logs/2026-01-02/myHook.log';
//     const { engine, files } = createFakeEngine({ files: { [logPath]: 'old line\n' } });
//     // Log one more failure.
//     await logHookFailure(engine, 'myHook', 'session.start', getFailure('bad'));
//     // The old line stays first and the new line follows it.
//     expect(files.get(logPath)!.startsWith('old line\n2026-01-02T03:04:05.000Z')).toEqual(true);
// }
//
// test('test_logHookFailure_keeps_the_old_log_text', assertLogHookFailureKeepsTheOldLogText);
//
// async function assertLogHookFailureReplacesLineBreaksInTheMessage() {
//     // An engine with no files.
//     const { engine, files } = createFakeEngine();
//     // Log a failure whose message has two lines.
//     await logHookFailure(engine, 'myHook', 'session.start', getFailure('first\nsecond'));
//     // The log holds one line, and the line break became a space.
//     const logText = files.get('/work/p/.claude_hooks/logs/2026-01-02/myHook.log');
//     expect(logText!.endsWith('throw: first second\n')).toEqual(true);
// }
//
// test('test_logHookFailure_replaces_line_breaks_in_the_message', assertLogHookFailureReplacesLineBreaksInTheMessage);
//
// async function assertLogHookFailureWritesEmptyTextForMissingMessage() {
//     // An engine with no files.
//     const { engine, files } = createFakeEngine();
//     // Log a failure with no message.
//     await logHookFailure(engine, 'myHook', 'session.start', getFailure(undefined));
//     // The line ends after the kind and the colon and the space.
//     const logText = files.get('/work/p/.claude_hooks/logs/2026-01-02/myHook.log');
//     expect(logText!.endsWith('throw: \n')).toEqual(true);
// }
//
// test('test_logHookFailure_writes_empty_text_for_missing_message', assertLogHookFailureWritesEmptyTextForMissingMessage);
//
// async function assertLogHookFailureCreatesGitignoreWhenGitFolderExists() {
//     // A project with a git folder and no .gitignore file.
//     const { engine, files } = createFakeEngine({ files: { '/work/p/.git': '' } });
//     // Log one failure.
//     await logHookFailure(engine, 'myHook', 'session.start', getFailure('bad'));
//     // The new .gitignore file holds the ignore line.
//     expect(files.get('/work/p/.gitignore')).toEqual('.claude_hooks/\n');
// }
//
// test('test_logHookFailure_creates_gitignore_when_git_folder_exists', assertLogHookFailureCreatesGitignoreWhenGitFolderExists);
//
// async function assertLogHookFailureSkipsGitignoreWithoutGitFolder() {
//     // A project with no git folder.
//     const { engine, files } = createFakeEngine();
//     // Log one failure.
//     await logHookFailure(engine, 'myHook', 'session.start', getFailure('bad'));
//     // No .gitignore file exists.
//     expect(files.has('/work/p/.gitignore')).toEqual(false);
// }
//
// test('test_logHookFailure_skips_gitignore_without_git_folder', assertLogHookFailureSkipsGitignoreWithoutGitFolder);
//
// async function assertLogHookFailureDoesNotRepeatTheIgnoreLine() {
//     // A project whose .gitignore already holds the ignore line.
//     const { engine, files } = createFakeEngine({ files: { '/work/p/.git': '', '/work/p/.gitignore': 'node_modules\n.claude_hooks/\n' } });
//     // Log one failure.
//     await logHookFailure(engine, 'myHook', 'session.start', getFailure('bad'));
//     // The .gitignore file does not change.
//     expect(files.get('/work/p/.gitignore')).toEqual('node_modules\n.claude_hooks/\n');
// }
//
// test('test_logHookFailure_does_not_repeat_the_ignore_line', assertLogHookFailureDoesNotRepeatTheIgnoreLine);
//
// async function assertLogHookFailureAddsLineBreakBeforeIgnoreLine() {
//     // A project whose .gitignore has text with no final line break.
//     const { engine, files } = createFakeEngine({ files: { '/work/p/.git': '', '/work/p/.gitignore': 'node_modules' } });
//     // Log one failure.
//     await logHookFailure(engine, 'myHook', 'session.start', getFailure('bad'));
//     // The ignore line starts on a new line.
//     expect(files.get('/work/p/.gitignore')).toEqual('node_modules\n.claude_hooks/\n');
// }
//
// test('test_logHookFailure_adds_line_break_before_ignore_line', assertLogHookFailureAddsLineBreakBeforeIgnoreLine);
//
// async function assertLogAndRethrowWritesTheLogAndThrowsTheMessage() {
//     // An engine with no files.
//     const { engine, files } = createFakeEngine();
//     // Call the function with a failure that has a message.
//     const rethrown = logAndRethrowHookFailure(engine, new Error('ignored'), { error: getFailure('bad'), event: 'session.start' });
//     // The function throws an error that holds the failure message.
//     await expect(rethrown).rejects.toThrow('bad');
//     // The log file named for the plugin holds the failure.
//     expect(files.has('/work/p/.claude_hooks/logs/2026-01-02/demo-plugin.log')).toEqual(true);
// }
//
// test('test_logAndRethrowHookFailure_writes_the_log_and_throws_the_message', assertLogAndRethrowWritesTheLogAndThrowsTheMessage);
//
// async function assertLogAndRethrowNamesPluginEventAndKindWithoutMessage() {
//     // An engine with no files.
//     const { engine } = createFakeEngine();
//     // Call the function with a failure that has no message.
//     const rethrown = logAndRethrowHookFailure(engine, new Error('ignored'), { error: getFailure(undefined), event: 'session.start' });
//     // The thrown error names the plugin, the event and the kind.
//     await expect(rethrown).rejects.toThrow('demo-plugin session.start hook throw');
// }
//
// test('test_logAndRethrowHookFailure_names_plugin_event_and_kind_without_message', assertLogAndRethrowNamesPluginEventAndKindWithoutMessage);
