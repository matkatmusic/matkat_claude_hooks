import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';
import { getTurnAnswer, setUpStubs } from './registerTestHelpers';

function isStateFileRead(readPaths: string[]): boolean {
    let isRead = false;
    for (const path of readPaths) {
        const isStatePath = path.endsWith('/hooks/state.json');
        if (isStatePath)
            isRead = true;
    }
    return isRead;
}

async function assertUnknownBacktickNameStopsTheRequest($: Engine, on: On) {
    // The instructions name `nope`, and neither the state nor the instructions have it.
    const questionsText = '{"reportsBug":{"type":"noul","instructions":"Does `nope` report a bug?"}}';
    const { fetchCalls, readPaths } = setUpStubs(on, questionsText, '{"rule":"fixed"}');
    // The turn ends, so the hook runs.
    await $.turn.complete(getTurnAnswer());
    // The hook did run: it read state.json.
    expect(isStateFileRead(readPaths)).toEqual(true);
    // The hook stopped before the paid call.
    expect(fetchCalls).toHaveLength(0);
}

test('test_unknown_backtick_name_stops_the_request', assertUnknownBacktickNameStopsTheRequest);

async function assertBadQuestionShapeStopsTheRequest($: Engine, on: On) {
    // A choice question has no criteria.
    const questionsText = '{"mood":{"type":"choice","instructions":"How does it sound?"}}';
    const { fetchCalls, readPaths } = setUpStubs(on, questionsText, '{"rule":"fixed"}');
    // The turn ends, so the hook runs.
    await $.turn.complete(getTurnAnswer());
    // The hook did run: it read state.json.
    expect(isStateFileRead(readPaths)).toEqual(true);
    // The hook stopped before the paid call.
    expect(fetchCalls).toHaveLength(0);
}

test('test_bad_question_shape_stops_the_request', assertBadQuestionShapeStopsTheRequest);

async function assertBadStateShapeStopsTheRequest($: Engine, on: On) {
    // state.json holds a number, which is not a string, object or array.
    const { fetchCalls, readPaths } = setUpStubs(on, '{"isBox":{"type":"box"}}', '5');
    // The turn ends, so the hook runs.
    await $.turn.complete(getTurnAnswer());
    // The hook did run: it read state.json.
    expect(isStateFileRead(readPaths)).toEqual(true);
    // The hook stopped before the paid call.
    expect(fetchCalls).toHaveLength(0);
}

test('test_bad_state_shape_stops_the_request', assertBadStateShapeStopsTheRequest);

async function assertNameInOwnInstructionsPasses($: Engine, on: On) {
    // The structured instructions name `field.value`, which only the instructions have.
    const questionsText = '{"isValid":{"type":"noul","instructions":{"field":{"value":3},"question":"Is `field.value` valid?"}}}';
    const answers = { isValid: { type: 'noul', noul: 0.9 } };
    const { fetchCalls, readPaths } = setUpStubs(on, questionsText, '{"rule":"fixed"}', { answers });
    // The turn ends, so the hook runs.
    await $.turn.complete(getTurnAnswer());
    // The hook did run: it read state.json.
    expect(isStateFileRead(readPaths)).toEqual(true);
    // The name is found, so the hook makes the request.
    expect(fetchCalls).toHaveLength(1);
}

test('test_name_in_own_instructions_passes', assertNameInOwnInstructionsPasses);
