import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';
import { getQuestionsText, getTurnAnswer, setUpStubs, readRequestBody } from './registerTestHelpers';

async function assertRequestGoesToTheTypesafeUrlWithTheApiKey($: Engine, on: On) {
    // The state template is a plain text with no placeholders.
    const { fetchCalls } = setUpStubs(on, getQuestionsText(), '{"rule":"fixed"}');
    // The turn ends, so the hook runs.
    await $.turn.complete(getTurnAnswer());
    // The hook makes one request, to the TypeSafe address.
    expect(fetchCalls).toHaveLength(1);
    expect(fetchCalls[0]!.url).toEqual('https://api.typesafe.ai/v1/systemone');
    // The request carries the key from the environment.
    expect(fetchCalls[0]!.init?.headers?.Authorization).toEqual('Bearer test-key');
}

test('test_request_goes_to_the_typesafe_url_with_the_api_key', assertRequestGoesToTheTypesafeUrlWithTheApiKey);

async function assertRequestBodyHoldsTheFilledStateAndTheUnchangedQuestions($: Engine, on: On) {
    // The template reads one value from the hook input and one from the other data.
    const stateText = '{"agentReply":"{{hook.answer}}","projectFolder":"{{other.projectFolder}}","rule":"fixed"}';
    const { fetchCalls } = setUpStubs(on, getQuestionsText(), stateText);
    // The turn ends, so the hook runs.
    await $.turn.complete(getTurnAnswer());
    // The state has both placeholders filled and the fixed field unchanged.
    const body = readRequestBody(fetchCalls);
    expect(body.state).toEqual({ agentReply: 'found a crash', projectFolder: '/work/p', rule: 'fixed' });
    // The questions go out exactly as questions.json has them.
    expect(body.questions).toEqual(JSON.parse(getQuestionsText()));
    // The request names the model.
    expect(body.model).toEqual('jev-latest');
}

test('test_request_body_holds_the_filled_state_and_the_unchanged_questions', assertRequestBodyHoldsTheFilledStateAndTheUnchangedQuestions);

async function assertMissingApiKeyStopsTheRequest($: Engine, on: On) {
    // The environment has no key.
    const { fetchCalls, envNames } = setUpStubs(on, getQuestionsText(), '{"rule":"fixed"}', { apiKey: undefined });
    // The turn ends, so the hook runs.
    await $.turn.complete(getTurnAnswer());
    // The hook did run: it asked for the key.
    expect(envNames).toEqual(['TYPESAFE_API_KEY']);
    // The hook stopped: it made no request.
    expect(fetchCalls).toHaveLength(0);
}

test('test_missing_api_key_stops_the_request', assertMissingApiKeyStopsTheRequest);

async function assertFailedResponseShowsNoAnswers($: Engine, on: On) {
    // TypeSafe answers with a failure status.
    const { fetchCalls, toasts } = setUpStubs(on, getQuestionsText(), '{"rule":"fixed"}', { fetchStatus: 500 });
    // The turn ends, so the hook runs.
    await $.turn.complete(getTurnAnswer());
    // The hook did run: it made the request.
    expect(fetchCalls).toHaveLength(1);
    // The hook stopped: it showed no toast.
    expect(toasts).toHaveLength(0);
}

test('test_failed_response_shows_no_answers', assertFailedResponseShowsNoAnswers);

async function assertAnswersShowAsOneLinePerQuestion($: Engine, on: On) {
    // The mod asks three questions, and TypeSafe answers each one with a different answer type.
    const questionsText = '{"reportsBug":{"type":"noul","instructions":"Is it a bug?"},"mood":{"type":"choice","instructions":"How does it sound?","criteria":{"calm":"Calm.","angry":"Angry."}},"size":{"type":"score","instructions":"How big?","criteria":["Small.","Medium.","Large."]}}';
    const answers = {
        reportsBug: { type: 'noul', noul: 0.98 },
        mood: { type: 'choice', choice: 'calm', confidence: 0.8, probabilities: { calm: 0.9, angry: 0.1 } },
        size: { type: 'score', score: 1.7, probabilities: { 0: 0.0, 1: 0.3, 2: 0.7 } },
    };
    const { toasts } = setUpStubs(on, questionsText, '{"rule":"fixed"}', { answers });
    // The turn ends, so the hook runs.
    await $.turn.complete(getTurnAnswer());
    // One toast shows one line per question, joined by a newline.
    expect(toasts).toEqual(['reportsBug: yes chance 0.98\nmood: calm (chance 0.9)\nsize: score 1.7']);
}

test('test_answers_show_as_one_line_per_question', assertAnswersShowAsOneLinePerQuestion);

async function assertTurnTextPassesThroughUnchanged($: Engine, on: On) {
    // The stubs answer with a normal TypeSafe reply.
    const { toasts } = setUpStubs(on, getQuestionsText(), '{"rule":"fixed"}');
    // The turn ends, so the hook runs.
    const result = await $.turn.complete(getTurnAnswer());
    // The hook did run: it showed its toast.
    expect(toasts).toHaveLength(1);
    // The turn result still has the answer as its text.
    expect((result as { text: string }).text).toEqual(getTurnAnswer().answer);
}

test('test_turn_text_passes_through_unchanged', assertTurnTextPassesThroughUnchanged);
