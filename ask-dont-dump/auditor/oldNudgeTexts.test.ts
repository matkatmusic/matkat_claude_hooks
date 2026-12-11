import { expect, test } from 'bun:test';
import {
    assertOldNudgeDidsHaveChecks,
    containsOldNudge,
    getOldBugReportText,
    getOldGitCommitText,
    getOldIncompleteTaskText,
    getOldMissingFunctionalityText,
    getOldQuestionOrChoiceText,
    getOldUnfinishedWorkText,
} from './oldNudgeTexts';

// function assertEveryOldNudgeDidHasCheck() {
//     // Run the check against the real REPLY_CHECKS list and expect no throw.
//     expect(assertOldNudgeDidsHaveChecks).not.toThrow();
// }

// function assertBugReportTextMatchesBugDid() {
//     // Ask about the old bug text with the bug did.
//     const isMatch = containsOldNudge(getOldBugReportText(), 'Reported a bug');
//     // The old bug text is found.
//     expect(isMatch).toBe(true);
// }

// function assertQuestionTextMatchesQuestionDid() {
//     // Ask about the old question text with the question did.
//     const isMatch = containsOldNudge(getOldQuestionOrChoiceText(), 'Asked the user a question or gave a choice');
//     // The old question text is found.
//     expect(isMatch).toBe(true);
// }

// function assertUnfinishedWorkTextMatchesUnfinishedWorkDid() {
//     // Ask about the old unfinished work text with the unfinished work did.
//     const isMatch = containsOldNudge(getOldUnfinishedWorkText(), 'Declared unfinished work');
//     // The old unfinished work text is found.
//     expect(isMatch).toBe(true);
// }

// function assertGitCommitTextMatchesRepoStateDid() {
//     // Ask about the old repo state text with the repo state did.
//     const isMatch = containsOldNudge(getOldGitCommitText(), 'Made a repo-state claim');
//     // The old repo state text is found.
//     expect(isMatch).toBe(true);
// }

// function assertIncompleteTaskTextMatchesOpenTaskDid() {
//     // Ask about the old incomplete task text with the open task did.
//     const isMatch = containsOldNudge(getOldIncompleteTaskText(), 'Declared an open task');
//     // The old incomplete task text is found.
//     expect(isMatch).toBe(true);
// }

// function assertMissingFunctionalityTextMatchesMissingFunctionalityDid() {
//     // Ask about the old missing functionality text with the missing functionality did.
//     const isMatch = containsOldNudge(getOldMissingFunctionalityText(), 'Described missing functionality');
//     // The old missing functionality text is found.
//     expect(isMatch).toBe(true);
// }

// function assertOldTextInsideLongerNudgeIsFound() {
//     // Put an old bug text between other text.
//     const longerNudge = `before ${getOldBugReportText()} after`;
//     // Ask about the longer nudge with the bug did.
//     const isMatch = containsOldNudge(longerNudge, 'Reported a bug');
//     // The old bug text is found inside the longer nudge.
//     expect(isMatch).toBe(true);
// }

// function assertOldTextWithWrongDidIsNotFound() {
//     // Ask about the old bug text with the unfinished work did.
//     const isMatch = containsOldNudge(getOldBugReportText(), 'Declared unfinished work');
//     // The old bug text does not match another did.
//     expect(isMatch).toBe(false);
// }

// function assertUnknownDidIsNotFound() {
//     // Ask about the old bug text with a did that no old text has.
//     const isMatch = containsOldNudge(getOldBugReportText(), 'A did that does not exist');
//     // Nothing matches an unknown did.
//     expect(isMatch).toBe(false);
// }

// function assertEmptyNudgeIsNotFound() {
//     // Ask about an empty nudge with the bug did.
//     const isMatch = containsOldNudge('', 'Reported a bug');
//     // An empty nudge holds no old text.
//     expect(isMatch).toBe(false);
// }

// function assertEmptyDidIsNotFound() {
//     // Ask about the old bug text with an empty did.
//     const isMatch = containsOldNudge(getOldBugReportText(), '');
//     // An empty did matches no old text.
//     expect(isMatch).toBe(false);
// }

// function assertOldTextCutByOneCharacterIsNotFound() {
//     // Cut the last character off the old bug text.
//     const cutText = getOldBugReportText().slice(0, -1);
//     // Ask about the cut text with the bug did.
//     const isMatch = containsOldNudge(cutText, 'Reported a bug');
//     // A cut text is not the old text.
//     expect(isMatch).toBe(false);
// }

// test('every old nudge did has a reply check', assertEveryOldNudgeDidHasCheck);
// test('the old bug text matches the bug did', assertBugReportTextMatchesBugDid);
// test('the old question text matches the question did', assertQuestionTextMatchesQuestionDid);
// test('the old unfinished work text matches the unfinished work did', assertUnfinishedWorkTextMatchesUnfinishedWorkDid);
// test('the old repo state text matches the repo state did', assertGitCommitTextMatchesRepoStateDid);
// test('the old incomplete task text matches the open task did', assertIncompleteTaskTextMatchesOpenTaskDid);
// test('the old missing functionality text matches the missing functionality did', assertMissingFunctionalityTextMatchesMissingFunctionalityDid);
// test('an old text inside a longer nudge is found', assertOldTextInsideLongerNudgeIsFound);
// test('an old text with the wrong did is not found', assertOldTextWithWrongDidIsNotFound);
// test('an unknown did is not found', assertUnknownDidIsNotFound);
// test('an empty nudge is not found', assertEmptyNudgeIsNotFound);
// test('an empty did is not found', assertEmptyDidIsNotFound);
// test('an old text cut by one character is not found', assertOldTextCutByOneCharacterIsNotFound);
