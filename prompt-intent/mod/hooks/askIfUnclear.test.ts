import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';
import { getAllOffDispatchText, getNoReply, getPluginPrompt, getTypedPrompt, getYesReply, setUpStubs } from './testStubs';

function getAskSentence() {
    return "if anything I'm asking for is unclear, use AskUserQuestion to gain clarity and alignment before starting to build my request.";
}

function getAllOnWithDirectorDispatchText() {
    return '{ "debugLoggingEnabled": false, "enablements": { "bug-report": { "prompt.submit": true }, "feature-request": { "prompt.submit": true }, "change-request": { "prompt.submit": true }, "ask-if-unclear": { "prompt.submit": true } }, "values": { "claude-tmux-team": { "CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_JOB": "Director" } } }';
}

async function assertAskIfUnclearYesAppendsSentenceToText($: Engine, on: On) {
    const seen = setUpStubs(on, [getNoReply(), getNoReply(), getNoReply(), getYesReply()]);
    await $.prompt.submit(getTypedPrompt());
    expect(seen.text).toBe(`${getTypedPrompt().text} \n\n${getAskSentence()}`);
    expect(seen.context).toBeUndefined();
}

async function assertAskIfUnclearYesKeepsOtherContext($: Engine, on: On) {
    const seen = setUpStubs(on, [getYesReply(), getNoReply(), getNoReply(), getYesReply()]);
    await $.prompt.submit(getTypedPrompt());
    expect(seen.text).toBe(`${getTypedPrompt().text} \n\n${getAskSentence()}`);
    expect(seen.context).toHaveLength(1);
}

async function assertAskIfUnclearNoLeavesTextAlone($: Engine, on: On) {
    const seen = setUpStubs(on, [getYesReply(), getYesReply(), getYesReply(), getNoReply()]);
    await $.prompt.submit(getTypedPrompt());
    expect(seen.text).toBe(getTypedPrompt().text);
}

async function assertAskIfUnclearDisabledLeavesTextAlone($: Engine, on: On) {
    const seen = setUpStubs(on, [getYesReply(), getYesReply(), getYesReply(), getYesReply()], getAllOffDispatchText());
    await $.prompt.submit(getTypedPrompt());
    expect(seen.text).toBe(getTypedPrompt().text);
}

async function assertAskIfUnclearSkipsPluginOriginPrompt($: Engine, on: On) {
    const seen = setUpStubs(on, [getYesReply(), getYesReply(), getYesReply(), getYesReply()]);
    await $.prompt.submit(getPluginPrompt());
    expect(seen.text).toBe(getPluginPrompt().text);
}

async function assertAskIfUnclearSkipsHelperChat($: Engine, on: On) {
    const seen = setUpStubs(on, [getNoReply(), getNoReply(), getNoReply(), getYesReply()], getAllOnWithDirectorDispatchText(), true, 'empty-reply', 'Planner');
    await $.prompt.submit(getTypedPrompt());
    expect(seen.text).toBe(getTypedPrompt().text);
    expect(seen.modelCalls).toBe(3);
}

async function assertAskIfUnclearStillAppliesInDirectorChat($: Engine, on: On) {
    const seen = setUpStubs(on, [getNoReply(), getNoReply(), getNoReply(), getYesReply()], getAllOnWithDirectorDispatchText(), true, 'empty-reply', 'Director');
    await $.prompt.submit(getTypedPrompt());
    expect(seen.text).toBe(`${getTypedPrompt().text} \n\n${getAskSentence()}`);
}

test('test_ask_if_unclear_yes_appends_the_sentence_to_the_text', assertAskIfUnclearYesAppendsSentenceToText);
test('test_ask_if_unclear_yes_keeps_other_context', assertAskIfUnclearYesKeepsOtherContext);
test('test_ask_if_unclear_no_leaves_the_text_alone', assertAskIfUnclearNoLeavesTextAlone);
test('test_ask_if_unclear_disabled_leaves_the_text_alone', assertAskIfUnclearDisabledLeavesTextAlone);
test('test_ask_if_unclear_skips_plugin_origin_prompt', assertAskIfUnclearSkipsPluginOriginPrompt);
test('test_ask_if_unclear_skips_a_helper_chat_in_a_team', assertAskIfUnclearSkipsHelperChat);
test('test_ask_if_unclear_still_applies_in_the_director_chat', assertAskIfUnclearStillAppliesInDirectorChat);
