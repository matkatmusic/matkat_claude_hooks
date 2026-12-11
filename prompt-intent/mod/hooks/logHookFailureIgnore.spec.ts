// Disabled: the one test set is in claude_hooks/tests/logHookFailure*.test.ts.
// // @ts-ignore bun:test has no types in this tsconfig
// import { test, expect } from "bun:test";
// import { logHookFailure } from './logHookFailure';
// import { createFailure, createFakeEngine } from './logHookFailureStubs';
//
// async function assertIgnoreFileIsMadeWhenGitFolderExists() {
//     // Start with a git folder and no ignore file.
//     const files: Record<string, string> = { '/w/.git': '' };
//     // Log a failure.
//     await logHookFailure(createFakeEngine(files, []), 'hookA', 'prompt.submit', createFailure('throw', 'boom'));
//     // The ignore file holds only the log folder line.
//     expect(files['/w/.gitignore']).toBe('.claude_hooks/\n');
// }
//
// async function assertNoIgnoreFileWithoutGitFolder() {
//     // Start with no git folder.
//     const files: Record<string, string> = {};
//     // Log a failure.
//     await logHookFailure(createFakeEngine(files, []), 'hookA', 'prompt.submit', createFailure('throw', 'boom'));
//     // No ignore file is made.
//     expect('/w/.gitignore' in files).toBe(false);
// }
//
// async function assertIgnoreLineGetsItsOwnLineAfterTextWithoutNewline() {
//     // Start with a git folder and an ignore file that does not end with a newline.
//     const files: Record<string, string> = { '/w/.git': '', '/w/.gitignore': 'node_modules' };
//     // Log a failure.
//     await logHookFailure(createFakeEngine(files, []), 'hookA', 'prompt.submit', createFailure('throw', 'boom'));
//     // The log folder line sits on its own line.
//     expect(files['/w/.gitignore']).toBe('node_modules\n.claude_hooks/\n');
// }
//
// async function assertIgnoreLineIsAddedAfterTextWithNewline() {
//     // Start with a git folder and an ignore file that ends with a newline.
//     const files: Record<string, string> = { '/w/.git': '', '/w/.gitignore': 'node_modules\n' };
//     // Log a failure.
//     await logHookFailure(createFakeEngine(files, []), 'hookA', 'prompt.submit', createFailure('throw', 'boom'));
//     // The log folder line follows with no empty line between.
//     expect(files['/w/.gitignore']).toBe('node_modules\n.claude_hooks/\n');
// }
//
// async function assertEmptyIgnoreFileGetsOnlyTheIgnoreLine() {
//     // Start with a git folder and an empty ignore file.
//     const files: Record<string, string> = { '/w/.git': '', '/w/.gitignore': '' };
//     // Log a failure.
//     await logHookFailure(createFakeEngine(files, []), 'hookA', 'prompt.submit', createFailure('throw', 'boom'));
//     // The ignore file holds only the log folder line.
//     expect(files['/w/.gitignore']).toBe('.claude_hooks/\n');
// }
//
// async function assertIgnoreLineIsNotAddedTwice() {
//     // Start with a git folder and an ignore file that already holds the log folder line.
//     const files: Record<string, string> = { '/w/.git': '', '/w/.gitignore': 'a\n.claude_hooks/\nb\n' };
//     // Log a failure.
//     await logHookFailure(createFakeEngine(files, []), 'hookA', 'prompt.submit', createFailure('throw', 'boom'));
//     // The ignore file does not change.
//     expect(files['/w/.gitignore']).toBe('a\n.claude_hooks/\nb\n');
// }
//
// test('test_ignore_file_is_made_when_git_folder_exists', assertIgnoreFileIsMadeWhenGitFolderExists);
// test('test_no_ignore_file_without_git_folder', assertNoIgnoreFileWithoutGitFolder);
// test('test_ignore_line_gets_its_own_line_after_text_without_newline', assertIgnoreLineGetsItsOwnLineAfterTextWithoutNewline);
// test('test_ignore_line_is_added_after_text_with_newline', assertIgnoreLineIsAddedAfterTextWithNewline);
// test('test_empty_ignore_file_gets_only_the_ignore_line', assertEmptyIgnoreFileGetsOnlyTheIgnoreLine);
// test('test_ignore_line_is_not_added_twice', assertIgnoreLineIsNotAddedTwice);
//
