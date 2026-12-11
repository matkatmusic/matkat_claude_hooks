import { test, expect } from 'claude-code/testing';
import { getHelperSkillPrompt, setUpStubs } from './dispatchSettingsTestHelpers';

test('test_disabled_event_passes_through_without_running_the_script', async ($, on) => {
    // Scenario: with prompt.submit off for tmux-helper, the skill prompt is left alone.
    const seen = setUpStubs(on);
    await $.prompt.submit(getHelperSkillPrompt());
    expect(seen.argvs).toEqual([]);
    expect(seen.submitted).toEqual([getHelperSkillPrompt().text]);
});
