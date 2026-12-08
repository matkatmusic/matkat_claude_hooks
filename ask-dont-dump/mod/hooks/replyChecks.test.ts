import { test, expect } from 'claude-code/testing';
import { executeTurnAndWait, readNudgeFile, setUpCheckerStubs } from './checkerTestHelpers';
import { getReplyChecks } from './replyChecks';

type TurnContext = Parameters<typeof executeTurnAndWait>[0];
type StubRegistrar = Parameters<typeof setUpCheckerStubs>[0];

async function assertRepoStateClaimYesWritesRepoStateItem($: TurnContext, on: StubRegistrar) {
    const { submittedTexts, fileWrites } = setUpCheckerStubs(on, ['no', 'no', 'no', 'yes']);
    await executeTurnAndWait($);
    expect(submittedTexts).toHaveLength(1);
    const repoStateCheck = getReplyChecks()[4];
    if (repoStateCheck === undefined)
        throw new Error('REPLY_CHECKS has no fifth check');
    const nudgeDids: string[] = [];
    for (const item of readNudgeFile(fileWrites))
        nudgeDids.push(item.did);
    expect(nudgeDids).toEqual([repoStateCheck.did]);
}

test('test_repo_state_claim_yes_writes_the_repo_state_item_to_the_nudge_file', assertRepoStateClaimYesWritesRepoStateItem);

async function assertMissingFunctionalityYesWritesMissingFunctionalityItem($: TurnContext, on: StubRegistrar) {
    const { fileWrites } = setUpCheckerStubs(on, ['no', 'no', 'no', 'no', 'no', 'yes']);
    await executeTurnAndWait($);
    const missingFunctionalityCheck = getReplyChecks()[6];
    if (missingFunctionalityCheck === undefined)
        throw new Error('REPLY_CHECKS has no seventh check');
    const nudgeFile = readNudgeFile(fileWrites);
    expect(nudgeFile).toHaveLength(1);
    expect(nudgeFile[0]?.did).toBe(missingFunctionalityCheck.did);
    expect(nudgeFile[0]?.do).toBe(missingFunctionalityCheck.do);
}

test('test_missing_functionality_yes_writes_the_missing_functionality_item_to_the_nudge_file', assertMissingFunctionalityYesWritesMissingFunctionalityItem);

async function assertOpenItemsListYesWritesOpenItemsItem($: TurnContext, on: StubRegistrar) {
    const { submittedTexts, fileWrites } = setUpCheckerStubs(on, ['no', 'no', 'no', 'no', 'no', 'no', 'yes']);
    await executeTurnAndWait($);
    expect(submittedTexts).toHaveLength(1);
    const openItemsCheck = getReplyChecks()[1];
    if (openItemsCheck === undefined)
        throw new Error('REPLY_CHECKS has no second check');
    const nudgeFile = readNudgeFile(fileWrites);
    expect(nudgeFile).toHaveLength(1);
    expect(nudgeFile[0]?.did).toBe(openItemsCheck.did);
    expect(nudgeFile[0]?.do).toBe(openItemsCheck.do);
}

test('test_open_items_list_yes_writes_the_open_items_item_to_the_nudge_file', assertOpenItemsListYesWritesOpenItemsItem);
