import { test, expect } from 'claude-code/testing';
import { getIdleState } from './idleStateShared';
import { getStatePromptText, getStateMessages, resetIdleState } from './stateWritingTestHelpers';

test('getStateMessages puts the state prompt before the reply', async () => {
    resetIdleState();
    const [prompt, reply] = getStateMessages('the reply');
    expect(getIdleState().statePrompt).toBe(getStatePromptText());
    expect(prompt?.text).toContain(getStatePromptText());
    expect(reply?.text).toBe('the reply');
});
