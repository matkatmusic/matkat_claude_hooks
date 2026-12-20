import { test, expect } from 'claude-code/testing';
// import type { Engine } from 'claude-code/testing';
// import type { On } from 'claude-code';
import { formatOpenTasks, isEveryTaskNumberOpen } from './taskList';
// import { executeTurnAndWait } from './checkerTestHelpers';
import { getOpenTasks } from './taskListTestHelpers';
// import { getOpenTasks, setUpConfigDirStubs } from './taskListTestHelpers';

test('test_open_task_number_in_reply_is_every_number_open', () => {
    expect(isEveryTaskNumberOpen('doing #12 now', getOpenTasks())).toBe(true);
});

test('test_two_open_task_numbers_in_reply_are_every_number_open', () => {
    expect(isEveryTaskNumberOpen('doing #12 and #290 now', getOpenTasks())).toBe(true);
});

test('test_unknown_task_number_in_reply_is_not_every_number_open', () => {
    expect(isEveryTaskNumberOpen('doing #13 now', getOpenTasks())).toBe(false);
});

test('test_one_open_and_one_unknown_number_is_not_every_number_open', () => {
    expect(isEveryTaskNumberOpen('doing #12 and #13 now', getOpenTasks())).toBe(false);
});

test('test_number_without_hash_is_not_every_number_open', () => {
    expect(isEveryTaskNumberOpen('doing 290 now', getOpenTasks())).toBe(false);
});

// test('test_config_dir_set_reads_tasks_from_config_dir_tasks_folder', async ($: Engine, on: On) => {
//     const { modelPrompts, listedPaths } = setUpConfigDirStubs(on);
//     await executeTurnAndWait($, 'there is a crash in the viewer');
//     expect(listedPaths).toEqual(['/cfg/tasks/proj']);
//     expect(modelPrompts.join('\n')).toContain('From config dir');
// });

test('test_format_open_tasks_writes_one_line_per_task', () => {
    expect(formatOpenTasks(getOpenTasks())).toBe('#290 Commit it\n#12 Fix it');
});
