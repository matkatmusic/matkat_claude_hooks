import { test, expect, mock } from 'claude-code/testing';
import { getDispatchOnText, getHelperSkillPrompt, setUpFailureLogStubs, setUpStubs } from './registerTestHelpers';

test('test_helper_skill_opens_chats_drops_the_prompt_and_sends_the_notice', async ($, on) => {
    // Scenario: the typed skill runs the open script, drops the prompt, and sends the notice.
    const clock = mock.clock(on, { now: 0 });
    const seen = setUpStubs(on, getDispatchOnText(), { exitCode: 0, stdout: '["X helper 1","X helper 2"]\n', stderr: '' });
    // the person types the skill with the argument 2
    const returned = await $.prompt.submit(getHelperSkillPrompt());
    // the open script runs once, with bun, the session title and the argument text
    expect(seen.argvs).toHaveLength(1);
    expect(seen.argvs[0]?.[0]).toBe('bun');
    expect(seen.argvs[0]?.[1]?.endsWith('/../../claude-tmux/individualSession/openHelperChats.ts')).toBe(true);
    expect(seen.argvs[0]?.slice(2)).toEqual(['', '2']);
    // the skill prompt is dropped before it reaches the model
    expect(returned.drop).toBeDefined();
    expect(seen.submitted).toEqual([]);
    // after the timer, the plugin sends the exact notice
    await clock.settle();
    expect(seen.submitted).toEqual(['helpers have been created.  use them for work instead of your own subagents:  @X-helper-1, @X-helper-2']);
});

test('test_other_command_passes_through_without_running_the_script', async ($, on) => {
    // Scenario: a different command is left alone.
    const seen = setUpStubs(on, getDispatchOnText(), { exitCode: 0, stdout: '[]', stderr: '' });
    const otherSkillPrompt = { text: '/matkat-hooks:catch-up', wait: false, origin: { kind: 'composer' }, command: { name: 'matkat-hooks:catch-up', args: '' } } as const;
    await $.prompt.submit(otherSkillPrompt);
    expect(seen.argvs).toEqual([]);
    expect(seen.submitted).toEqual([otherSkillPrompt.text]);
});

test('test_non_zero_exit_code_throws_with_the_stderr_text', async ($, on) => {
    // Scenario: the open script fails. The hook throws, and the engine log holds the stderr text.
    const writes: { path: string; text: string }[] = [];
    const seen = setUpStubs(on, getDispatchOnText(), { exitCode: 2, stdout: '', stderr: 'no tmux session' });
    setUpFailureLogStubs(on, writes);
    await $.prompt.submit(getHelperSkillPrompt());
    expect(seen.argvs).toHaveLength(1);
    expect(writes).toHaveLength(1);
    expect(writes[0]?.text).toContain('event=prompt.submit throw: ');
    expect(writes[0]?.text).toContain('no tmux session');
});
