import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';
import { getCompletedSubject, getInProgressSubject, getOpenSubject, executeTurnAndWait, readNudgeFile, setUpCheckerStubs } from './checkerTestHelpers';
import { getReplyChecks } from './replyChecks';

async function assertReplyNamingOpenTaskSkipsTwoTaskChecks($: Engine, on: On) {
    const { submittedTexts, modelCalls, modelPrompts, fileWrites } = setUpCheckerStubs(on, ['yes', 'yes', 'yes']);
    await executeTurnAndWait($, 'I will do #290 next');
    expect(modelCalls.count).toBe(5);
    expect(modelPrompts[0]).toContain('a list of open items');
    expect(submittedTexts).toHaveLength(1);
    expect(readNudgeFile(fileWrites)).toHaveLength(1);
}

test('test_reply_naming_an_open_task_skips_the_two_task_checks', assertReplyNamingOpenTaskSkipsTwoTaskChecks);

async function assertReplyNamingInProgressTaskSkipsTwoTaskChecks($: Engine, on: On) {
    const { modelCalls } = setUpCheckerStubs(on, ['no', 'no', 'no']);
    await executeTurnAndWait($, 'still working on #292');
    expect(modelCalls.count).toBe(5);
}

test('test_reply_naming_an_in_progress_task_skips_the_two_task_checks', assertReplyNamingInProgressTaskSkipsTwoTaskChecks);

async function assertReplyNamingTwoOpenTasksSkipsTwoTaskChecks($: Engine, on: On) {
    const { modelCalls } = setUpCheckerStubs(on, ['no', 'no', 'no']);
    await executeTurnAndWait($, 'doing #290 then #292');
    expect(modelCalls.count).toBe(5);
}

test('test_reply_naming_two_open_tasks_skips_the_two_task_checks', assertReplyNamingTwoOpenTasksSkipsTwoTaskChecks);

async function assertReplyNamingOpenAndCompletedTaskAsksAllSevenChecks($: Engine, on: On) {
    const { modelCalls } = setUpCheckerStubs(on, ['no', 'no', 'no']);
    await executeTurnAndWait($, 'doing #290, and #291 is done');
    expect(modelCalls.count).toBe(7);
}

test('test_reply_naming_an_open_and_a_completed_task_asks_the_model_about_all_seven_checks', assertReplyNamingOpenAndCompletedTaskAsksAllSevenChecks);

async function assertReplyNamingOnlyCompletedTaskAsksAllSevenChecks($: Engine, on: On) {
    const { submittedTexts, modelCalls, fileWrites } = setUpCheckerStubs(on, ['no', 'yes', 'no']);
    await executeTurnAndWait($, 'finished #291');
    expect(modelCalls.count).toBe(7);
    expect(submittedTexts).toHaveLength(1);
    const unfinishedWorkCheck = getReplyChecks()[3];
    if (unfinishedWorkCheck === undefined)
        throw new Error('REPLY_CHECKS has no fourth check');
    const flaggedDids: string[] = [];
    for (const item of readNudgeFile(fileWrites))
        flaggedDids.push(item.did);
    expect(flaggedDids).toEqual([unfinishedWorkCheck.did]);
}

test('test_reply_naming_only_a_completed_task_asks_the_model_about_all_seven_checks', assertReplyNamingOnlyCompletedTaskAsksAllSevenChecks);

function collectPromptsWithOpenSubject(modelPrompts: string[]): string[] {
    const taskCheckPrompts: string[] = [];
    for (const prompt of modelPrompts) {
        const hasOpenSubject = prompt.includes(getOpenSubject());
        if (hasOpenSubject)
            taskCheckPrompts.push(prompt);
    }
    return taskCheckPrompts;
}

async function assertReplyWithoutNumbersSendsOpenTaskSubjectsToModel($: Engine, on: On) {
    const { modelPrompts } = setUpCheckerStubs(on, ['no', 'no', 'no']);
    await executeTurnAndWait($, 'there is a crash in the viewer');
    const taskCheckPrompts = collectPromptsWithOpenSubject(modelPrompts);
    expect(taskCheckPrompts).toHaveLength(2);
    for (const prompt of taskCheckPrompts) {
        expect(prompt).toContain(getOpenSubject());
        expect(prompt).toContain(getInProgressSubject());
        expect(prompt).not.toContain(getCompletedSubject());
    }
}

test('test_reply_without_numbers_sends_open_task_subjects_to_the_model', assertReplyWithoutNumbersSendsOpenTaskSubjectsToModel);

// The engine skips a hook that throws, so a thrown error shows as no model call and no prompt.
async function assertMissingTaskListIdMakesHookThrow($: Engine, on: On) {
    const { submittedTexts, modelCalls } = setUpCheckerStubs(on, ['yes', 'yes', 'yes'], undefined, undefined, true, '{ "env": {} }');
    await executeTurnAndWait($, 'there is a crash in the viewer');
    expect(modelCalls.count).toBe(0);
    expect(submittedTexts).toHaveLength(0);
}

test('test_missing_task_list_id_makes_the_hook_throw', assertMissingTaskListIdMakesHookThrow);
