import { test, expect } from 'claude-code/testing';
import { getAnswer, registerContextWatch } from './contextTestHelpers';

test('context below the limit shows no message', async ($, on) => {
    const { toasts } = registerContextWatch($, on, 29);
    await $.turn.complete(getAnswer());
    expect(toasts).toEqual([]);
});

test('context over the limit shows one message and no repeat at the same level', async ($, on) => {
    const { toasts, context } = registerContextWatch($, on, 31);
    await $.turn.complete(getAnswer());
    expect(toasts).toHaveLength(1);
    context.percent = 32;
    await $.turn.complete(getAnswer());
    expect(toasts).toHaveLength(1);
});

test('a higher level shows a new message once each', async ($, on) => {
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
});

test('a jump straight to a high level shows one message', async ($, on) => {
    const { toasts } = registerContextWatch($, on, 85);
    await $.turn.complete(getAnswer());
    expect(toasts).toHaveLength(1);
});

test('the message stays on screen longer than the default', async ($, on) => {
    const defaultToastMilliseconds = 4000;
    const { toasts } = registerContextWatch($, on, 31);
    await $.turn.complete(getAnswer());
    expect(toasts[0]?.timeoutMs).toBeGreaterThan(defaultToastMilliseconds);
});

// weak test (4): same as 'context over the limit shows one message and no repeat at the same level'
