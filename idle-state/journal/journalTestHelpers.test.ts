import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, realpathSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import type { LogLine } from "./journalTypes.ts";
import {
    buildAdditions,
    buildLogText,
    createCrossSessionLine,
    createEntry,
    createFolder,
    createLocalLine,
    createPermissionsCommandText,
    createQueuedCrossSessionLine,
    createQueuedPromptLine,
    createRepo,
    createState,
    createSubmodule,
    createTimestamp,
    createTitleLine,
    createTwoDateLog,
    createTypedPromptLine,
    createWorktree,
    getFirstItemTime,
    getSessionId,
} from "./journalTestHelpers.ts";

function getGitOutput(folder: string, args: string[]): string {
    const result = spawnSync("git", ["-C", folder, ...args], { encoding: "utf8" });
    if (result.status !== 0)
        throw new Error(`git ${args.join(" ")} failed: ${result.stderr}`);
    return result.stdout.trim();
}

function test_getSessionIdReturnsTheFixedSessionId(): void {
    // call the function
    const sessionId = getSessionId();
    // the id is the fixed text
    assert.equal(sessionId, "abcdef12-0000-0000-0000-000000000000");
}

function test_getSessionIdStartsWithEightHexCharacters(): void {
    // call the function
    const sessionId = getSessionId();
    // the first eight characters are hex, as the journal needs
    assert.match(sessionId, /^[0-9a-f]{8}/);
}

function test_createFolderMakesAnExistingFolder(): void {
    // call the function
    const folder = createFolder();
    // the path exists and is a folder
    assert.equal(statSync(folder).isDirectory(), true);
}

function test_createFolderMakesAnEmptyFolder(): void {
    // call the function
    const folder = createFolder();
    // the folder holds no file
    assert.deepEqual(readdirSync(folder), []);
}

function test_createFolderReturnsAPathWithNoSymbolicLink(): void {
    // call the function
    const folder = createFolder();
    // the real path is the same as the returned path
    assert.equal(realpathSync(folder), folder);
}

function test_createFolderReturnsANewFolderEachCall(): void {
    // call the function two times
    const first = createFolder();
    const second = createFolder();
    // the two paths differ
    assert.notEqual(first, second);
}

function test_createRepoMakesAGitRepository(): void {
    // call the function
    const repo = createRepo();
    // the folder has a .git folder
    assert.equal(existsSync(join(repo, ".git")), true);
}

function test_createRepoMakesExactlyOneCommit(): void {
    // call the function
    const repo = createRepo();
    // the history holds one commit
    assert.equal(getGitOutput(repo, ["rev-list", "--count", "HEAD"]), "1");
}

function test_createRepoMakesACleanWorkingTree(): void {
    // call the function
    const repo = createRepo();
    // git status shows no change
    assert.equal(getGitOutput(repo, ["status", "--porcelain"]), "");
}

function test_createWorktreeReturnsAFolderNamedTree(): void {
    // make a repository and a worktree of it
    const repo = createRepo();
    const worktree = createWorktree(repo);
    // the worktree folder is named tree and exists
    assert.equal(basename(worktree), "tree");
    assert.equal(statSync(worktree).isDirectory(), true);
}

function test_createWorktreeIsOutsideTheRepository(): void {
    // make a repository and a worktree of it
    const repo = createRepo();
    const worktree = createWorktree(repo);
    // the worktree path does not start with the repository path
    assert.equal(worktree.startsWith(repo), false);
}

function test_createWorktreeChecksOutTheSideBranch(): void {
    // make a repository and a worktree of it
    const repo = createRepo();
    const worktree = createWorktree(repo);
    // the worktree is on the branch side
    assert.equal(getGitOutput(worktree, ["branch", "--show-current"]), "side");
}

function test_createWorktreeMakesAGitFileNotAGitFolder(): void {
    // make a repository and a worktree of it
    const repo = createRepo();
    const worktree = createWorktree(repo);
    // the .git entry of a worktree is a file
    assert.equal(statSync(join(worktree, ".git")).isFile(), true);
}

function test_createSubmoduleReturnsTheLibFolderOfTheParent(): void {
    // make a parent repository and add a submodule to it
    const parent = createRepo();
    const submodule = createSubmodule(parent);
    // the path is the lib folder in the parent and it exists
    assert.equal(submodule, join(parent, "lib"));
    assert.equal(statSync(submodule).isDirectory(), true);
}

function test_createSubmoduleWritesTheGitmodulesFileInTheParent(): void {
    // make a parent repository and add a submodule to it
    const parent = createRepo();
    createSubmodule(parent);
    // the parent has a .gitmodules file
    assert.equal(existsSync(join(parent, ".gitmodules")), true);
}

function test_createSubmoduleChecksOutTheCommitOfTheSource(): void {
    // make a parent repository and add a submodule to it
    const parent = createRepo();
    const submodule = createSubmodule(parent);
    // the submodule has a commit of its own
    assert.equal(getGitOutput(submodule, ["rev-list", "--count", "HEAD"]), "1");
}

function test_createTimestampReturnsAnIsoTextInUniversalTime(): void {
    // call the function
    const timestamp = createTimestamp(1, 9, 5);
    // the text has the ISO form that ends with Z
    assert.match(timestamp, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
}

function test_createTimestampKeepsTheLocalDayHourAndMinute(): void {
    // call the function
    const moment = new Date(createTimestamp(15, 9, 5));
    // the local fields are the same as the arguments
    assert.equal(moment.getDate(), 15);
    assert.equal(moment.getHours(), 9);
    assert.equal(moment.getMinutes(), 5);
}

function test_createTimestampUsesJanuaryOfTheYearTwoThousandThirty(): void {
    // call the function
    const moment = new Date(createTimestamp(15, 9, 5));
    // the local year is 2030 and the local month is January
    assert.equal(moment.getFullYear(), 2030);
    assert.equal(moment.getMonth(), 0);
}

function test_createTimestampKeepsTheLastMinuteOfTheLastDay(): void {
    // call the function with the highest values
    const moment = new Date(createTimestamp(31, 23, 59));
    // the local fields are the same as the arguments
    assert.equal(moment.getDate(), 31);
    assert.equal(moment.getHours(), 23);
    assert.equal(moment.getMinutes(), 59);
}

function test_createTimestampKeepsMidnightOfTheFirstDay(): void {
    // call the function with the lowest values
    const moment = new Date(createTimestamp(1, 0, 0));
    // the local fields are the same as the arguments
    assert.equal(moment.getDate(), 1);
    assert.equal(moment.getHours(), 0);
    assert.equal(moment.getMinutes(), 0);
}

function test_createTimestampMovesToTheNextDayWhenTheHourPassesTwentyThree(): void {
    // call the function with hour 24 on day 1
    const moment = new Date(createTimestamp(1, 24, 0));
    // the local time is midnight of day 2
    assert.equal(moment.getDate(), 2);
    assert.equal(moment.getHours(), 0);
}

function test_createTimestampGivesALaterTextForALaterMinute(): void {
    // call the function with two minutes
    const earlier = createTimestamp(1, 9, 5);
    const later = createTimestamp(1, 9, 6);
    // the later minute sorts after the earlier minute
    assert.ok(earlier < later);
}

function test_createTitleLineHoldsTheTitleAndTheSessionId(): void {
    // call the function
    const line = createTitleLine("my chat");
    // the line is a custom-title line with the title and the fixed session id
    assert.deepEqual(line, { type: "custom-title", customTitle: "my chat", sessionId: getSessionId() });
}

function test_createTitleLineKeepsAnEmptyTitle(): void {
    // call the function with an empty title
    const line = createTitleLine("") as LogLine;
    // the title stays empty
    assert.equal(line.customTitle, "");
}

function test_createTypedPromptLineHoldsTheTimestampAndTextContent(): void {
    // call the function with a timestamp and text
    const timestamp = createTimestamp(1, 9, 5);
    const line = createTypedPromptLine(timestamp, "fix the page");
    // the line is a user line from a human with that text
    assert.deepEqual(line, { type: "user", timestamp, origin: { kind: "human" }, message: { role: "user", content: "fix the page" } });
}

function test_createTypedPromptLineKeepsListContentAsItIs(): void {
    // call the function with a list of parts as the content
    const parts = [{ type: "text", text: "fix the page" }];
    const line = createTypedPromptLine(createTimestamp(1, 9, 5), parts) as LogLine;
    // the content is the same list
    assert.deepEqual(line.message?.content, parts);
}

function test_createQueuedPromptLineHoldsTheTimestampAndPrompt(): void {
    // call the function with a timestamp and a prompt
    const timestamp = createTimestamp(1, 9, 6);
    const line = createQueuedPromptLine(timestamp, "also check the page");
    // the line is an attachment line of the kind queued_command from a human
    assert.deepEqual(line, { type: "attachment", timestamp, attachment: { type: "queued_command", prompt: "also check the page", origin: { kind: "human" } } });
}

function test_createCrossSessionLineIsAMetaUserLineFromAPeer(): void {
    // call the function
    const timestamp = createTimestamp(1, 9, 7);
    const line = createCrossSessionLine(timestamp, "do the job") as LogLine & { isMeta: boolean };
    // the line is a user meta line with a peer origin
    assert.equal(line.type, "user");
    assert.equal(line.isMeta, true);
    assert.equal(line.timestamp, timestamp);
    assert.equal(line.origin?.kind, "peer");
}

function test_createCrossSessionLineKeepsTheBodyInTheOriginAndTheContent(): void {
    // call the function
    const line = createCrossSessionLine(createTimestamp(1, 9, 7), "do the job") as LogLine;
    // the body is in the origin and inside the message content
    assert.equal(line.origin?.body, "do the job");
    assert.ok(String(line.message?.content).includes("do the job"));
}

function test_createCrossSessionLineKeepsAnEmptyBody(): void {
    // call the function with an empty body
    const line = createCrossSessionLine(createTimestamp(1, 9, 7), "") as LogLine;
    // the origin body stays empty
    assert.equal(line.origin?.body, "");
}

function test_createQueuedCrossSessionLineIsAQueuedAttachmentFromAPeer(): void {
    // call the function
    const timestamp = createTimestamp(1, 9, 8);
    const line = createQueuedCrossSessionLine(timestamp, "do the job") as LogLine;
    // the line is an attachment line of the kind queued_command with a peer origin
    assert.equal(line.type, "attachment");
    assert.equal(line.timestamp, timestamp);
    assert.equal(line.attachment?.type, "queued_command");
    assert.equal(line.attachment?.origin?.kind, "peer");
}

function test_createQueuedCrossSessionLineKeepsTheBodyInTheOriginAndThePrompt(): void {
    // call the function
    const line = createQueuedCrossSessionLine(createTimestamp(1, 9, 8), "do the job") as LogLine;
    // the body is in the origin and inside the prompt
    assert.equal(line.attachment?.origin?.body, "do the job");
    assert.ok(String(line.attachment?.prompt).includes("do the job"));
}

function test_createEntryKeepsThePromptStart(): void {
    // call the function
    const entry = createEntry("fix the page");
    // the prompt start is the same text
    assert.equal(entry.promptStart, "fix the page");
}

function test_createEntryUsesAFixedSentenceKindAndProof(): void {
    // call the function
    const entry = createEntry("fix the page");
    // the other fields are fixed
    assert.equal(entry.sentence, "Did a thing.");
    assert.equal(entry.kind, "work");
    assert.equal(entry.proof, "abc1234");
}

function test_createStateHoldsTheFixedSessionId(): void {
    // call the function
    const state = createState(["one"]);
    // the session id is the fixed id
    assert.equal(state.sessionId, getSessionId());
}

function test_createStateMakesOneEntryForEachPromptStartInOrder(): void {
    // call the function with three prompt starts
    const state = createState(["one", "two", "three"]);
    // the journal has three entries in the same order
    const promptStarts: string[] = [];
    for (const entry of state.journal!)
        promptStarts.push(entry.promptStart);
    assert.deepEqual(promptStarts, ["one", "two", "three"]);
}

function test_createStateMakesAnEmptyJournalForNoPromptStarts(): void {
    // call the function with an empty list
    const state = createState([]);
    // the journal is an empty list, not missing
    assert.deepEqual(state.journal, []);
}

function test_buildLogTextReturnsAnEmptyTextForNoLines(): void {
    // call the function with no lines
    const logText = buildLogText([]);
    // the text is empty
    assert.equal(logText, "");
}

function test_buildLogTextEndsOneLineWithANewline(): void {
    // call the function with one line
    const logText = buildLogText([{ a: 1 }]);
    // the text is the JSON of the line and one newline
    assert.equal(logText, '{"a":1}\n');
}

function test_buildLogTextPutsEachLineOnItsOwnRowInOrder(): void {
    // call the function with two lines
    const logText = buildLogText([{ a: 1 }, { b: 2 }]);
    // the text has the two JSON rows in order
    assert.equal(logText, '{"a":1}\n{"b":2}\n');
}

function test_buildLogTextKeepsANewlineInsideAValueOnOneRow(): void {
    // call the function with a value that holds a newline
    const logText = buildLogText([{ a: "x\ny" }]);
    // the newline is escaped, so the text has one row
    assert.equal(logText.split("\n").length, 2);
}

function test_buildAdditionsMakesOneAdditionForOnePromptOnOneDate(): void {
    // make a log with a title and one typed prompt, and ask for that prompt
    const lines = [createTitleLine("my chat"), createTypedPromptLine(createTimestamp(1, 9, 5), "fix the page")];
    const additions = buildAdditions(lines, ["fix the page"]);
    // there is one addition with the local date of the prompt
    assert.equal(additions.length, 1);
    assert.equal(additions[0].date, "2030-01-01");
}

function test_buildAdditionsUsesTheTitleAsTheSessionName(): void {
    // make a log with a title and one typed prompt, and ask for that prompt
    const lines = [createTitleLine("my chat"), createTypedPromptLine(createTimestamp(1, 9, 5), "fix the page")];
    const additions = buildAdditions(lines, ["fix the page"]);
    // the session holds the fixed session id and the title
    assert.equal(additions[0].session.sessionId, getSessionId());
    assert.equal(additions[0].session.sessionName, "my chat");
}

function test_buildAdditionsMakesAnItemWithTheTimeOfThePrompt(): void {
    // make a log with a title and one typed prompt, and ask for that prompt
    const lines = [createTitleLine("my chat"), createTypedPromptLine(createTimestamp(1, 9, 5), "fix the page")];
    const additions = buildAdditions(lines, ["fix the page"]);
    // the item has the local time of the prompt
    assert.equal(additions[0].session.items[0].time, "09:05");
}

function test_buildAdditionsSplitsPromptsOfTwoDatesIntoTwoAdditions(): void {
    // use the log with one prompt before midnight and one after
    const additions = buildAdditions(createTwoDateLog(), ["late work", "early work"]);
    // there are two additions, one for each date, in prompt order
    assert.deepEqual([additions[0].date, additions[1].date], ["2030-01-01", "2030-01-02"]);
}

function test_buildAdditionsReturnsNoAdditionsForNoPromptStarts(): void {
    // call the function with no prompt starts
    const additions = buildAdditions(createTwoDateLog(), []);
    // there is no addition
    assert.deepEqual(additions, []);
}

function test_buildAdditionsThrowsWhenNoPromptHasTheWantedStart(): void {
    // make a log with one prompt
    const lines = [createTitleLine("my chat"), createTypedPromptLine(createTimestamp(1, 9, 5), "fix the page")];
    // asking for a start that no prompt has throws
    assert.throws(buildAdditions.bind(null, lines, ["something else"]));
}

function test_getFirstItemTimeReturnsTheTimeOfTheWantedPrompt(): void {
    // make one typed prompt at 09:05
    const lines = [createTypedPromptLine(createTimestamp(1, 9, 5), "fix the page")];
    // the time of the first item is 09:05
    assert.equal(getFirstItemTime(lines, "fix the page"), "09:05");
}

function test_getFirstItemTimeKeepsALeadingZeroForMidnight(): void {
    // make one typed prompt at 00:07
    const lines = [createTypedPromptLine(createTimestamp(2, 0, 7), "early work")];
    // the time keeps both leading zeros
    assert.equal(getFirstItemTime(lines, "early work"), "00:07");
}

function test_getFirstItemTimeUsesThePromptThatMatchesNotTheFirstPrompt(): void {
    // make two typed prompts and ask for the second
    const lines = [createTypedPromptLine(createTimestamp(1, 9, 5), "first job"), createTypedPromptLine(createTimestamp(1, 9, 40), "second job")];
    // the time is the time of the second prompt
    assert.equal(getFirstItemTime(lines, "second job"), "09:40");
}

function test_getFirstItemTimeThrowsWhenNoPromptHasTheWantedStart(): void {
    // make one typed prompt
    const lines = [createTypedPromptLine(createTimestamp(1, 9, 5), "fix the page")];
    // asking for a start that no prompt has throws
    assert.throws(getFirstItemTime.bind(null, lines, "something else"));
}

function test_createTwoDateLogHoldsATitleAndTwoPrompts(): void {
    // call the function
    const lines = createTwoDateLog();
    // the log has three lines
    assert.equal(lines.length, 3);
}

function test_createTwoDateLogStartsWithATitleLine(): void {
    // call the function
    const lines = createTwoDateLog() as LogLine[];
    // the first line is the title line
    assert.equal(lines[0].type, "custom-title");
}

function test_createTwoDateLogPutsThePromptsOnBothSidesOfMidnight(): void {
    // call the function
    const lines = createTwoDateLog() as LogLine[];
    const lateMoment = new Date(lines[1].timestamp!);
    const earlyMoment = new Date(lines[2].timestamp!);
    // the first prompt is at 23:50 on day 1 and the second is at 00:20 on day 2
    assert.deepEqual([lateMoment.getDate(), lateMoment.getHours(), lateMoment.getMinutes()], [1, 23, 50]);
    assert.deepEqual([earlyMoment.getDate(), earlyMoment.getHours(), earlyMoment.getMinutes()], [2, 0, 20]);
}

function test_createTwoDateLogGivesThePromptsTheTextsLateWorkAndEarlyWork(): void {
    // call the function
    const lines = createTwoDateLog() as LogLine[];
    // the two prompts hold the texts late work and early work
    assert.equal(lines[1].message?.content, "late work");
    assert.equal(lines[2].message?.content, "early work");
}

function test_createLocalLineIsALocalUserLineWithTheGivenContent(): void {
    // call the function
    const line = createLocalLine("hello") as LogLine;
    // the line is a user line from a local source with that content
    assert.equal(line.type, "user");
    assert.equal(line.rowSource, "local");
    assert.equal(line.message?.content, "hello");
}

function test_createLocalLineHasNoOrigin(): void {
    // call the function
    const line = createLocalLine("hello") as LogLine;
    // a built-in command has no origin
    assert.equal(line.origin, undefined);
}

function test_createLocalLineUsesNineOClockOnDayOne(): void {
    // call the function
    const line = createLocalLine("hello") as LogLine;
    // the timestamp is the same as createTimestamp(1, 9, 0)
    assert.equal(line.timestamp, createTimestamp(1, 9, 0));
}

function test_createLocalLineKeepsEmptyContent(): void {
    // call the function with empty content
    const line = createLocalLine("") as LogLine;
    // the content stays empty
    assert.equal(line.message?.content, "");
}

function test_createPermissionsCommandTextStartsWithTheCommandNameTag(): void {
    // call the function
    const text = createPermissionsCommandText();
    // the text starts with the command-name tag of the permissions command
    assert.equal(text.startsWith("<command-name>/permissions</command-name>"), true);
}

function test_createPermissionsCommandTextHasThreeTagLines(): void {
    // call the function
    const text = createPermissionsCommandText();
    // the text has three rows, one for each tag
    assert.equal(text.split("\n").length, 3);
}

function test_createPermissionsCommandTextEndsWithAnEmptyArgumentsTag(): void {
    // call the function
    const text = createPermissionsCommandText();
    // the last tag is the empty command-args tag
    assert.equal(text.endsWith("<command-args></command-args>"), true);
}

test("getSessionId returns the fixed session id", test_getSessionIdReturnsTheFixedSessionId);
test("getSessionId starts with eight hex characters", test_getSessionIdStartsWithEightHexCharacters);
test("createFolder makes an existing folder", test_createFolderMakesAnExistingFolder);
test("createFolder makes an empty folder", test_createFolderMakesAnEmptyFolder);
test("createFolder returns a path with no symbolic link", test_createFolderReturnsAPathWithNoSymbolicLink);
test("createFolder returns a new folder each call", test_createFolderReturnsANewFolderEachCall);
test("createRepo makes a git repository", test_createRepoMakesAGitRepository);
test("createRepo makes exactly one commit", test_createRepoMakesExactlyOneCommit);
test("createRepo makes a clean working tree", test_createRepoMakesACleanWorkingTree);
test("createWorktree returns a folder named tree", test_createWorktreeReturnsAFolderNamedTree);
test("createWorktree is outside the repository", test_createWorktreeIsOutsideTheRepository);
test("createWorktree checks out the side branch", test_createWorktreeChecksOutTheSideBranch);
test("createWorktree makes a .git file not a .git folder", test_createWorktreeMakesAGitFileNotAGitFolder);
test("createSubmodule returns the lib folder of the parent", test_createSubmoduleReturnsTheLibFolderOfTheParent);
test("createSubmodule writes the .gitmodules file in the parent", test_createSubmoduleWritesTheGitmodulesFileInTheParent);
test("createSubmodule checks out the commit of the source", test_createSubmoduleChecksOutTheCommitOfTheSource);
test("createTimestamp returns an ISO text in universal time", test_createTimestampReturnsAnIsoTextInUniversalTime);
test("createTimestamp keeps the local day, hour and minute", test_createTimestampKeepsTheLocalDayHourAndMinute);
test("createTimestamp uses January of the year 2030", test_createTimestampUsesJanuaryOfTheYearTwoThousandThirty);
test("createTimestamp keeps the last minute of the last day", test_createTimestampKeepsTheLastMinuteOfTheLastDay);
test("createTimestamp keeps midnight of the first day", test_createTimestampKeepsMidnightOfTheFirstDay);
test("createTimestamp moves to the next day when the hour passes 23", test_createTimestampMovesToTheNextDayWhenTheHourPassesTwentyThree);
test("createTimestamp gives a later text for a later minute", test_createTimestampGivesALaterTextForALaterMinute);
test("createTitleLine holds the title and the session id", test_createTitleLineHoldsTheTitleAndTheSessionId);
test("createTitleLine keeps an empty title", test_createTitleLineKeepsAnEmptyTitle);
test("createTypedPromptLine holds the timestamp and text content", test_createTypedPromptLineHoldsTheTimestampAndTextContent);
test("createTypedPromptLine keeps list content as it is", test_createTypedPromptLineKeepsListContentAsItIs);
test("createQueuedPromptLine holds the timestamp and prompt", test_createQueuedPromptLineHoldsTheTimestampAndPrompt);
test("createCrossSessionLine is a meta user line from a peer", test_createCrossSessionLineIsAMetaUserLineFromAPeer);
test("createCrossSessionLine keeps the body in the origin and the content", test_createCrossSessionLineKeepsTheBodyInTheOriginAndTheContent);
test("createCrossSessionLine keeps an empty body", test_createCrossSessionLineKeepsAnEmptyBody);
test("createQueuedCrossSessionLine is a queued attachment from a peer", test_createQueuedCrossSessionLineIsAQueuedAttachmentFromAPeer);
test("createQueuedCrossSessionLine keeps the body in the origin and the prompt", test_createQueuedCrossSessionLineKeepsTheBodyInTheOriginAndThePrompt);
test("createEntry keeps the prompt start", test_createEntryKeepsThePromptStart);
test("createEntry uses a fixed sentence, kind and proof", test_createEntryUsesAFixedSentenceKindAndProof);
test("createState holds the fixed session id", test_createStateHoldsTheFixedSessionId);
test("createState makes one entry for each prompt start in order", test_createStateMakesOneEntryForEachPromptStartInOrder);
test("createState makes an empty journal for no prompt starts", test_createStateMakesAnEmptyJournalForNoPromptStarts);
test("buildLogText returns an empty text for no lines", test_buildLogTextReturnsAnEmptyTextForNoLines);
test("buildLogText ends one line with a newline", test_buildLogTextEndsOneLineWithANewline);
test("buildLogText puts each line on its own row in order", test_buildLogTextPutsEachLineOnItsOwnRowInOrder);
test("buildLogText keeps a newline inside a value on one row", test_buildLogTextKeepsANewlineInsideAValueOnOneRow);
test("buildAdditions makes one addition for one prompt on one date", test_buildAdditionsMakesOneAdditionForOnePromptOnOneDate);
test("buildAdditions uses the title as the session name", test_buildAdditionsUsesTheTitleAsTheSessionName);
test("buildAdditions makes an item with the time of the prompt", test_buildAdditionsMakesAnItemWithTheTimeOfThePrompt);
test("buildAdditions splits prompts of two dates into two additions", test_buildAdditionsSplitsPromptsOfTwoDatesIntoTwoAdditions);
test("buildAdditions returns no additions for no prompt starts", test_buildAdditionsReturnsNoAdditionsForNoPromptStarts);
test("buildAdditions throws when no prompt has the wanted start", test_buildAdditionsThrowsWhenNoPromptHasTheWantedStart);
test("getFirstItemTime returns the time of the wanted prompt", test_getFirstItemTimeReturnsTheTimeOfTheWantedPrompt);
test("getFirstItemTime keeps a leading zero for midnight", test_getFirstItemTimeKeepsALeadingZeroForMidnight);
test("getFirstItemTime uses the prompt that matches, not the first prompt", test_getFirstItemTimeUsesThePromptThatMatchesNotTheFirstPrompt);
test("getFirstItemTime throws when no prompt has the wanted start", test_getFirstItemTimeThrowsWhenNoPromptHasTheWantedStart);
test("createTwoDateLog holds a title and two prompts", test_createTwoDateLogHoldsATitleAndTwoPrompts);
test("createTwoDateLog starts with a title line", test_createTwoDateLogStartsWithATitleLine);
test("createTwoDateLog puts the prompts on both sides of midnight", test_createTwoDateLogPutsThePromptsOnBothSidesOfMidnight);
test("createTwoDateLog gives the prompts the texts late work and early work", test_createTwoDateLogGivesThePromptsTheTextsLateWorkAndEarlyWork);
test("createLocalLine is a local user line with the given content", test_createLocalLineIsALocalUserLineWithTheGivenContent);
test("createLocalLine has no origin", test_createLocalLineHasNoOrigin);
test("createLocalLine uses nine o'clock on day one", test_createLocalLineUsesNineOClockOnDayOne);
test("createLocalLine keeps empty content", test_createLocalLineKeepsEmptyContent);
test("createPermissionsCommandText starts with the command-name tag", test_createPermissionsCommandTextStartsWithTheCommandNameTag);
test("createPermissionsCommandText has three tag lines", test_createPermissionsCommandTextHasThreeTagLines);
test("createPermissionsCommandText ends with an empty arguments tag", test_createPermissionsCommandTextEndsWithAnEmptyArgumentsTag);
