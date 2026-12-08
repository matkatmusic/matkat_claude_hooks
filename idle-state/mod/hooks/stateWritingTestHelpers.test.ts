import { test, expect } from 'claude-code/testing';
import { idleState } from './idleStateShared';
import { getStatePromptText, getStateMessages, resetIdleState } from './stateWritingTestHelpers';

async function assertGetStateMessagesPutsTheStatePromptBeforeTheReply() {
    resetIdleState();
    const [prompt, reply] = getStateMessages('the reply');
    expect(idleState.statePrompt).toBe(getStatePromptText());
    expect(prompt?.text).toContain(getStatePromptText());
    expect(reply?.text).toBe('the reply');
}

test('getStateMessages puts the state prompt before the reply', assertGetStateMessagesPutsTheStatePromptBeforeTheReply);
