import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';
import { getAnswer, registerContextWatch } from './contextTestHelpers';

function getDefaultToastMilliseconds(): number {
    return 4000;
}

async function assertContextBelowLimitShowsNoMessage($: Engine, on: On) {
    const { toasts } = registerContextWatch($, on, 29);
    await $.turn.complete(getAnswer());
    expect(toasts).toEqual([]);
}

async function assertContextOverLimitShowsOneMessageAndNoRepeat($: Engine, on: On) {
    const { toasts, context } = registerContextWatch($, on, 31);
    await $.turn.complete(getAnswer());
    expect(toasts).toHaveLength(1);
    context.percent = 32;
    await $.turn.complete(getAnswer());
    expect(toasts).toHaveLength(1);
}

async function assertHigherLevelShowsNewMessageOnceEach($: Engine, on: On) {
    const { toasts, context } = registerContextWatch($, on, 31);
    await $.turn.complete(getAnswer());
    context.percent = 55;
    await $.turn.complete(getAnswer());
    context.percent = 60;
    await $.turn.complete(getAnswer());
    context.percent = 85;
    await $.turn.complete(getAnswer());
    context.percent = 90;
    await $.turn.complete(getAnswer());
    expect(toasts).toHaveLength(3);
}

async function assertJumpToHighLevelShowsOneMessage($: Engine, on: On) {
    const { toasts } = registerContextWatch($, on, 85);
    await $.turn.complete(getAnswer());
    expect(toasts).toHaveLength(1);
}

async function assertMessageStaysLongerThanDefaultToast($: Engine, on: On) {
    const { toasts } = registerContextWatch($, on, 31);
    await $.turn.complete(getAnswer());
    expect(toasts[0]?.timeoutMs).toBeGreaterThan(getDefaultToastMilliseconds());
}

test('context below the limit shows no message', assertContextBelowLimitShowsNoMessage);

test('context over the limit shows one message and no repeat at the same level', assertContextOverLimitShowsOneMessageAndNoRepeat);

test('a higher level shows a new message once each', assertHigherLevelShowsNewMessageOnceEach);

test('a jump straight to a high level shows one message', assertJumpToHighLevelShowsOneMessage);

test('the message stays on screen longer than the default', assertMessageStaysLongerThanDefaultToast);

// weak test (4): same as 'context over the limit shows one message and no repeat at the same level'
