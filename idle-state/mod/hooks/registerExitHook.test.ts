import { test, expect } from 'claude-code/testing';
import { createFakeEngine } from './fakeEngineHelpers';
import { isHandoffDoneMarkerPresent } from './registerExitHook';

async function assertMarkerIsPresentWhenHandoffDoneFileExists() {
    // The fake engine has a handoff-done file for the session. The check returns true.
    const { fake, engine } = createFakeEngine([]);
    fake.existingPaths.push('/plugin/../../dispatcher/handoff-done/abcdef1234567890');
    expect(await isHandoffDoneMarkerPresent(engine)).toBe(true);
}

async function assertMarkerIsAbsentWhenNoHandoffDoneFileExists() {
    // The fake engine has no handoff-done file. The check returns false.
    const { engine } = createFakeEngine([]);
    expect(await isHandoffDoneMarkerPresent(engine)).toBe(false);
}

test('handoff-done marker is present when the session file exists', assertMarkerIsPresentWhenHandoffDoneFileExists);
test('handoff-done marker is absent when the session file does not exist', assertMarkerIsAbsentWhenNoHandoffDoneFileExists);
