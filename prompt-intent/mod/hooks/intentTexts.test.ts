import { test, expect } from 'claude-code/testing';
import { getDefinedTexts } from './intentTexts';

async function assertUndefinedTextsAreDropped() {
    const defined = getDefinedTexts(['first', undefined, 'second']);
    expect(defined).toEqual(['first', 'second']);
}

test('test_get_defined_texts_drops_undefined_and_keeps_order', assertUndefinedTextsAreDropped);
