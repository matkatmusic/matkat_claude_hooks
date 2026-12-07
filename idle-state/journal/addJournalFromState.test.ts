import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildJournalAdditions, findMainProjectFolder } from "./addJournalFromState.ts";
import type { HandoffJournalEntry, HandoffState, JournalAddition } from "./addJournalFromState.ts";

function getSessionId(): string {
    return "abcdef12-0000-0000-0000-000000000000";
}

function createFolder(): string {
    const folder = mkdtempSync(join(tmpdir(), "journal-from-state-"));
    return realpathSync(folder);
}

function executeGit(folder: string, args: string[]): void {
    const settings = ["-c", "user.name=test", "-c", "user.email=test@test", "-c", "protocol.file.allow=always"];
    const result = spawnSync("git", ["-C", folder, ...settings, ...args], { encoding: "utf8" });
    if (result.status !== 0)
        throw new Error(`git ${args.join(" ")} failed: ${result.stderr}`);
}

function createRepo(): string {
    const repo = createFolder();
    executeGit(repo, ["init", "-q"]);
    executeGit(repo, ["commit", "-q", "--allow-empty", "-m", "first"]);
    return repo;
}

function createWorktree(repo: string): string {
    const parent = createFolder();
    const worktree = join(parent, "tree");
    executeGit(repo, ["worktree", "add", "-q", "-b", "side", worktree]);
    return worktree;
}

function createSubmodule(parent: string): string {
    const source = createRepo();
    executeGit(parent, ["submodule", "--quiet", "add", source, "lib"]);
    return join(parent, "lib");
}

function createTimestamp(day: number, hour: number, minute: number): string {
    const moment = new Date(2030, 0, day, hour, minute);
    return moment.toISOString();
}

function createTitleLine(customTitle: string): object {
    return { type: "custom-title", customTitle, sessionId: getSessionId() };
}

function createTypedPromptLine(timestamp: string, content: unknown): object {
    return { type: "user", timestamp, origin: { kind: "human" }, message: { role: "user", content } };
}

function createQueuedPromptLine(timestamp: string, prompt: string): object {
    return { type: "attachment", timestamp, attachment: { type: "queued_command", prompt, origin: { kind: "human" } } };
}

function createCrossSessionLine(timestamp: string, body: string): object {
    const content = `Another Claude session sent a message:\n<cross-session-message from="uds:/a">\n${body}\n</cross-session-message>`;
    return { type: "user", isMeta: true, timestamp, origin: { kind: "peer", body }, message: { role: "user", content } };
}

function createQueuedCrossSessionLine(timestamp: string, body: string): object {
    const prompt = `<cross-session-message from="uds:/a">\n${body}\n</cross-session-message>`;
    return { type: "attachment", timestamp, attachment: { type: "queued_command", prompt, origin: { kind: "peer", body } } };
}

function createEntry(promptStart: string): HandoffJournalEntry {
    return { promptStart, sentence: "Did a thing.", kind: "work", proof: "abc1234" };
}

function createState(promptStarts: string[]): HandoffState {
    const journal: HandoffJournalEntry[] = [];
    for (const promptStart of promptStarts)
        journal.push(createEntry(promptStart));
    return { sessionId: getSessionId(), journal };
}

function buildLogText(lines: object[]): string {
    let logText = "";
    for (const line of lines)
        logText += JSON.stringify(line) + "\n";
    return logText;
}

function buildAdditions(lines: object[], promptStarts: string[]): JournalAddition[] {
    const state = createState(promptStarts);
    const logText = buildLogText(lines);
    return buildJournalAdditions(state, logText);
}

function getFirstItemTime(lines: object[], promptStart: string): string {
    const additions = buildAdditions([createTitleLine("my chat"), ...lines], [promptStart]);
    return additions[0]!.session.items[0]!.time;
}

function createTwoDateLog(): object[] {
    return [
        createTitleLine("my chat"),
        createTypedPromptLine(createTimestamp(1, 23, 50), "late work"),
        createTypedPromptLine(createTimestamp(2, 0, 20), "early work"),
    ];
}

function executeScript(projectRoot: string, state: HandoffState) {
    const folder = createFolder();
    const handoffPath = join(folder, "handoff.json");
    const chatLogPath = join(folder, "chat.jsonl");
    writeFileSync(handoffPath, JSON.stringify(state));
    writeFileSync(chatLogPath, buildLogText(createTwoDateLog()));
    const scriptPath = join(import.meta.dirname, "addJournalFromState.ts");
    // bun test sets its own time zone: the script must read the clock in that zone too
    const env = { ...process.env, TZ: Intl.DateTimeFormat().resolvedOptions().timeZone };
    // the current folder is not the project, so journal paths must come from the project root
    return spawnSync(process.execPath, [scriptPath, handoffPath, chatLogPath, projectRoot], { cwd: folder, env, encoding: "utf8" });
}

function readJournalDiagrams(projectRoot: string): string {
    const journalFolder = join(projectRoot, ".claude_hooks", "journal");
    const names = readdirSync(journalFolder, { recursive: true, encoding: "utf8" });
    let diagrams = "";
    for (const name of names) {
        const isDiagram = name.endsWith(".mmd");
        if (isDiagram)
            diagrams += readFileSync(join(journalFolder, name), "utf8");
    }
    return diagrams;
}

function assertScriptAddsTheEntriesOfEachDate(): void {
    // a chat that crossed midnight, run from another folder
    const repo = createRepo();
    const result = executeScript(repo, createState(["late work", "early work"]));
    assert.equal(result.status, 0, result.stderr);
    // both entry times are in the journal diagrams of the project
    const diagrams = readJournalDiagrams(repo);
    assert.match(diagrams, /23:50 Did a thing\./);
    assert.match(diagrams, /00:20 Did a thing\./);
}

function assertScriptInAWorktreeWritesTheMainJournal(): void {
    const repo = createRepo();
    const worktree = createWorktree(repo);
    const result = executeScript(worktree, createState(["late work"]));
    assert.equal(result.status, 0, result.stderr);
    assert.match(readJournalDiagrams(repo), /23:50 Did a thing\./);
    assert.equal(existsSync(join(worktree, ".claude_hooks")), false);
}

function assertScriptWithAnEmptyJournalWritesNothing(): void {
    const repo = createRepo();
    const result = executeScript(repo, createState([]));
    assert.equal(result.status, 0, result.stderr);
    assert.equal(existsSync(join(repo, ".claude_hooks")), false);
}

function assertScriptFailsWhenTheJournalUpdateFails(): void {
    // the journal script rejects an unknown kind
    const state: HandoffState = { sessionId: getSessionId(), journal: [{ ...createEntry("late work"), kind: "unknown" }] };
    const result = executeScript(createRepo(), state);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /kind/);
}

function assertEntryGetsTheLocalTimeOfItsTypedPrompt(): void {
    // the log holds one typed prompt at 09:05
    const lines = [createTypedPromptLine(createTimestamp(1, 9, 5), "please fix the login page now")];
    // the entry names the first 6 words, so it gets 09:05
    assert.equal(getFirstItemTime(lines, "please fix the login page now"), "09:05");
}

function assertPromptWithTextPartsIsMatched(): void {
    // a prompt with an image is stored as a list of parts
    const parts = [{ type: "image" }, { type: "text", text: "look at this broken page please" }];
    const lines = [createTypedPromptLine(createTimestamp(1, 9, 6), parts)];
    assert.equal(getFirstItemTime(lines, "look at this broken page please"), "09:06");
}

function assertQueuedTypedPromptIsMatched(): void {
    // a prompt typed while the chat works is stored only as a queued line
    const lines = [createQueuedPromptLine(createTimestamp(1, 9, 7), "also check the second page too")];
    assert.equal(getFirstItemTime(lines, "also check the second page too"), "09:07");
}

function assertMessageFromAnotherChatIsMatchedByItsInnerText(): void {
    // a helper chat gets its job from another chat
    const lines = [createCrossSessionLine(createTimestamp(1, 9, 8), "Job: gather the facts of each chat")];
    assert.equal(getFirstItemTime(lines, "Job: gather the facts of each"), "09:08");
}

function assertQueuedMessageFromAnotherChatIsMatched(): void {
    const lines = [createQueuedCrossSessionLine(createTimestamp(1, 9, 9), "Next job: gather one more day")];
    assert.equal(getFirstItemTime(lines, "Next job: gather one more day"), "09:09");
}

function assertSlashCommandIsMatchedByItsStoredText(): void {
    const content = "<command-message>handoff-state</command-message> <command-name>/handoff-state</command-name>";
    const lines = [createTypedPromptLine(createTimestamp(1, 9, 10), content)];
    assert.equal(getFirstItemTime(lines, "<command-message>handoff-state</command-message>"), "09:10");
}

function assertExtraSpacesDoNotChangeTheMatch(): void {
    // the log holds runs of spaces and a line break; the entry holds single spaces
    const lines = [createTypedPromptLine(createTimestamp(1, 9, 11), "Step 1 is wrong.   In\nfact, replace it")];
    assert.equal(getFirstItemTime(lines, "Step 1 is wrong. In fact,"), "09:11");
}

function createLinesThatAreNotPrompts(text: string): object[] {
    const timestamp = createTimestamp(1, 8, 0);
    return [
        { type: "user", timestamp, origin: { kind: "plugin" }, message: { content: text } },
        { type: "user", timestamp, isMeta: true, message: { content: text } },
        { type: "user", timestamp, isMeta: true, origin: { kind: "peer", body: text, senderTaskId: "a1" }, message: { content: text } },
    ];
}

function assertLinesThatAreNotPromptsAreNotMatched(): void {
    // a plugin line, a meta line without origin and a subagent report hold the same words
    const text = "same words in every line here";
    const lines = [...createLinesThatAreNotPrompts(text), createTypedPromptLine(createTimestamp(1, 9, 12), text)];
    // only the typed prompt counts
    assert.equal(getFirstItemTime(lines, text), "09:12");
}

function assertLaterEntrySearchesForward(): void {
    // two prompts hold the same words; an entry between them moves the search forward
    const lines = [
        createTypedPromptLine(createTimestamp(1, 9, 0), "run it again"),
        createTypedPromptLine(createTimestamp(1, 10, 0), "now change the color"),
        createTypedPromptLine(createTimestamp(1, 11, 0), "run it again"),
    ];
    const additions = buildAdditions(lines, ["now change the color", "run it again"]);
    // the second entry gets the later prompt
    assert.equal(additions[0]!.session.items[1]!.time, "11:00");
}

function assertTwoEntriesWithOnePromptStartShareTheFirstMatch(): void {
    // two prompts hold the same words; both entries name them
    const lines = [
        createTypedPromptLine(createTimestamp(1, 10, 23), "split the papercuts log"),
        createTypedPromptLine(createTimestamp(1, 10, 25), "split the papercuts log"),
    ];
    const additions = buildAdditions(lines, ["split the papercuts log", "split the papercuts log"]);
    const items = additions[0]!.session.items;
    // both entries get the time of the first prompt
    assert.equal(items[0]!.time, "10:23");
    assert.equal(items[1]!.time, "10:23");
}

function createThreePromptLog(): object[] {
    return [
        createTypedPromptLine(createTimestamp(1, 9, 0), "add the button"),
        createTypedPromptLine(createTimestamp(1, 10, 0), "change the color"),
        createTypedPromptLine(createTimestamp(1, 11, 0), "write the notes"),
    ];
}

function assertEntryWithAnEarlierPromptGetsItsTime(): void {
    // the second entry names a prompt before the prompt of the first entry
    const additions = buildAdditions(createThreePromptLog(), ["change the color", "add the button"]);
    assert.equal(additions[0]!.session.items[1]!.time, "09:00");
}

function assertEntryAfterABackwardMatchGetsTheLaterPrompt(): void {
    // the second entry goes back; the third entry names a later prompt
    const additions = buildAdditions(createThreePromptLog(), ["change the color", "add the button", "write the notes"]);
    assert.equal(additions[0]!.session.items[2]!.time, "11:00");
}

function createQuotePrompt(timestamp: string): object {
    return createTypedPromptLine(timestamp, "<!-- attach -->\n> quoted text\n\nThis assumption is wrong.");
}

function assertPromptWithAQuoteFirstIsMatched(): void {
    // the wanted words are after a quote block
    const lines = [createTypedPromptLine(createTimestamp(1, 9, 0), "hello"), createQuotePrompt(createTimestamp(1, 9, 30))];
    assert.equal(getFirstItemTime(lines, "This assumption is wrong."), "09:30");
}

function assertEntryWithAnEarlierQuotePromptGetsItsTime(): void {
    // the second entry names a quote prompt before the prompt of the first entry
    const lines = [createQuotePrompt(createTimestamp(1, 9, 0)), createTypedPromptLine(createTimestamp(1, 10, 0), "change the color")];
    const additions = buildAdditions(lines, ["change the color", "This assumption is wrong."]);
    assert.equal(additions[0]!.session.items[1]!.time, "09:00");
}

function assertLaterQuotePromptWinsOverAnEarlierOne(): void {
    // two quote prompts hold the wanted words; an entry between them moves the search forward
    const lines = [
        createQuotePrompt(createTimestamp(1, 9, 0)),
        createTypedPromptLine(createTimestamp(1, 10, 0), "change the color"),
        createQuotePrompt(createTimestamp(1, 11, 0)),
    ];
    const additions = buildAdditions(lines, ["change the color", "This assumption is wrong."]);
    assert.equal(additions[0]!.session.items[1]!.time, "11:00");
}

function assertPromptThatStartsWithTheWordsWins(): void {
    // an earlier prompt only includes the words; a later prompt starts with them
    const lines = [
        createQuotePrompt(createTimestamp(1, 9, 0)),
        createTypedPromptLine(createTimestamp(1, 10, 0), "This assumption is wrong. Fix it."),
    ];
    assert.equal(getFirstItemTime(lines, "This assumption is wrong."), "10:00");
}

function createPluginPromptLine(timestamp: string, content: string, asUser?: boolean): object {
    return { type: "user", timestamp, origin: { kind: "plugin", name: "x", asUser }, message: { role: "user", content } };
}

function assertPluginPromptSentAsUserIsMatched(): void {
    // a plugin sends the prompt as the user
    const lines = [createPluginPromptLine(createTimestamp(1, 9, 40), "check the open tasks", true)];
    assert.equal(getFirstItemTime(lines, "check the open tasks"), "09:40");
}

function assertPluginPromptWithoutAsUserIsNotMatched(): void {
    // the plugin line has no asUser key
    const lines = [createPluginPromptLine(createTimestamp(1, 9, 40), "check the open tasks")];
    function buildWithPluginStart(): void {
        buildAdditions(lines, ["check the open tasks"]);
    }
    assert.throws(buildWithPluginStart, /check the open tasks/);
}

function assertPluginPromptWithAsUserFalseIsNotMatched(): void {
    // the plugin says the prompt is not from the user
    const lines = [createPluginPromptLine(createTimestamp(1, 9, 40), "check the open tasks", false)];
    function buildWithPluginStart(): void {
        buildAdditions(lines, ["check the open tasks"]);
    }
    assert.throws(buildWithPluginStart, /check the open tasks/);
}

function assertChatWithoutANameIsNamedByItsFirstPrompt(): void {
    // the log has no custom title line
    const lines = [createTypedPromptLine(createTimestamp(1, 9, 0), "please  fix the login page now today")];
    const additions = buildAdditions(lines, ["please fix the"]);
    // the name is the first 6 words of the first prompt
    assert.equal(additions[0]!.session.sessionName, "please fix the login page now");
}

function assertMainProjectFolderOfAMainFolderIsItself(): void {
    // the root is already the main folder
    const repo = createRepo();
    assert.equal(findMainProjectFolder(repo), repo);
}

function assertMainProjectFolderOfAWorktreeIsTheMainFolder(): void {
    // the root is a worktree of a repository
    const repo = createRepo();
    const worktree = createWorktree(repo);
    assert.equal(findMainProjectFolder(worktree), repo);
}

function assertMainProjectFolderOfASubmoduleIsTheSubmoduleFolder(): void {
    // a submodule keeps its git data inside the parent repository
    const submodule = createSubmodule(createRepo());
    assert.equal(findMainProjectFolder(submodule), submodule);
}

function assertMainProjectFolderOfASubmoduleWorktreeIsTheSubmoduleFolder(): void {
    const submodule = createSubmodule(createRepo());
    const worktree = createWorktree(submodule);
    assert.equal(findMainProjectFolder(worktree), submodule);
}

// function assertMainProjectFolderOutsideARepositoryThrows(): void {
//     // the error of git reaches the caller
//     const folder = createFolder();
//     function findOutsideRepository(): void {
//         findMainProjectFolder(folder);
//     }
//     assert.throws(findOutsideRepository, /not a git repository/);
// }

function assertMainProjectFolderOutsideARepositoryIsTheFolderItself(): void {
    // the root is a folder with no git data
    const folder = createFolder();
    assert.equal(findMainProjectFolder(folder), folder);
}

function assertScriptOutsideARepositoryWritesTheJournalInTheFolder(): void {
    // the project is a folder with no git data
    const folder = createFolder();
    const result = executeScript(folder, createState(["late work"]));
    assert.equal(result.status, 0, result.stderr);
    // the journal is in the folder itself
    assert.match(readJournalDiagrams(folder), /23:50 Did a thing\./);
}

function assertMainProjectFolderOfAMissingFolderThrows(): void {
    // git fails for a reason that is not "no repository": the error reaches the caller
    const missingFolder = join(createFolder(), "missing");
    function findInMissingFolder(): void {
        findMainProjectFolder(missingFolder);
    }
    assert.throws(findInMissingFolder, /cannot change to/);
}

function assertEntryWithoutAMatchingPromptThrows(): void {
    const lines = [createTypedPromptLine(createTimestamp(1, 9, 0), "hello there")];
    function buildWithUnknownStart(): void {
        buildAdditions(lines, ["no such prompt"]);
    }
    assert.throws(buildWithUnknownStart, /no such prompt/);
}

function assertMissingJournalKeyThrows(): void {
    function buildWithoutJournalKey(): void {
        buildJournalAdditions({ sessionId: getSessionId() }, "");
    }
    assert.throws(buildWithoutJournalKey, /journal/);
}

function assertEmptyJournalGivesNoAdditions(): void {
    assert.deepEqual(buildAdditions([], []), []);
}

function assertAdditionHoldsTheChatFactsAndTheEntryFields(): void {
    // the chat was renamed once: the newest name counts
    const prompt = createTypedPromptLine(createTimestamp(1, 9, 0), "start the work");
    const lines = [createTitleLine("old name"), prompt, createTitleLine("new name")];
    const additions = buildAdditions(lines, ["start the work"]);
    const item = { time: "09:00", sentence: "Did a thing.", kind: "work", proof: "abc1234" };
    const session = { sessionId: getSessionId(), sessionName: "new name", startTime: "09:00", items: [item] };
    assert.deepEqual(additions, [{ date: "2030-01-01", session }]);
}

function assertChatAcrossMidnightGivesOneAdditionForEachDate(): void {
    const additions = buildAdditions(createTwoDateLog(), ["late work", "early work"]);
    assert.equal(additions.length, 2);
    assert.equal(additions[0]!.date, "2030-01-01");
    assert.equal(additions[1]!.date, "2030-01-02");
}

function assertStartTimeIsTheFirstLogLineOfTheDate(): void {
    // an answer line at 00:05 comes before the first prompt of the second date
    const lines = [
        createTitleLine("my chat"),
        createTypedPromptLine(createTimestamp(1, 23, 50), "late work"),
        { type: "assistant", timestamp: createTimestamp(2, 0, 5) },
        createTypedPromptLine(createTimestamp(2, 0, 20), "early work"),
    ];
    const additions = buildAdditions(lines, ["early work"]);
    assert.equal(additions[0]!.session.startTime, "00:05");
}

function createLocalLine(content: string): object {
    return { type: "user", timestamp: createTimestamp(1, 9, 0), rowSource: "local", message: { role: "user", content } };
}

function createPermissionsCommandText(): string {
    return "<command-name>/permissions</command-name>\n            <command-message>permissions</command-message>\n            <command-args></command-args>";
}

function assertLineIsNotMatched(line: object, promptStart: string): void {
    function getTimeOfTheLine(): string {
        return getFirstItemTime([line], promptStart);
    }
    assert.throws(getTimeOfTheLine, /no prompt in the chat log/);
}

function assertLocalCommandLineIsMatchedByItsCommandMessage(): void {
    // a built-in command has no origin, and the handoff names its command-message tag
    const line = createLocalLine(createPermissionsCommandText());
    assert.equal(getFirstItemTime([line], "<command-message>permissions</command-message>"), "09:00");
}

function assertLocalCommandOutputIsNotMatched(): void {
    assertLineIsNotMatched(createLocalLine("<local-command-stdout>Set model to Opus</local-command-stdout>"), "<local-command-stdout>");
}

function assertPluginCommandLineIsNotMatched(): void {
    const line = { ...createLocalLine(createPermissionsCommandText()), origin: { kind: "plugin", name: "idle-state" } };
    assertLineIsNotMatched(line, "<command-message>permissions</command-message>");
}

function assertCommandLineWithoutRowSourceIsNotMatched(): void {
    const line = { ...createLocalLine(createPermissionsCommandText()), rowSource: undefined };
    assertLineIsNotMatched(line, "<command-message>permissions</command-message>");
}

function assertChatNameSkipsACommandPrompt(): void {
    const lines = [createLocalLine(createPermissionsCommandText()), createTypedPromptLine(createTimestamp(1, 9, 5), "one two three four five six seven")];
    const additions = buildAdditions(lines, ["one two"]);
    assert.equal(additions[0]!.session.sessionName, "one two three four five six");
}

function assertChatWithOnlyCommandPromptsIsNamedByItsId(): void {
    const additions = buildAdditions([createLocalLine(createPermissionsCommandText())], ["<command-message>permissions</command-message>"]);
    assert.equal(additions[0]!.session.sessionName, "chat abcdef12");
}

function assertLogWithoutPromptsStillThrows(): void {
    function buildTheAdditions(): void {
        buildAdditions([], ["hello"]);
    }
    assert.throws(buildTheAdditions, /no prompt in the chat log/);
}

function assertCustomTitleStaysWithACommandFirst(): void {
    const lines = [createTitleLine("my chat"), createLocalLine(createPermissionsCommandText())];
    const additions = buildAdditions(lines, ["<command-message>permissions</command-message>"]);
    assert.equal(additions[0]!.session.sessionName, "my chat");
}

test("test_chat_name_skips_a_command_prompt", assertChatNameSkipsACommandPrompt);
test("test_chat_with_only_command_prompts_is_named_by_its_id", assertChatWithOnlyCommandPromptsIsNamedByItsId);
test("test_log_without_prompts_still_throws", assertLogWithoutPromptsStillThrows);
test("test_custom_title_stays_with_a_command_first", assertCustomTitleStaysWithACommandFirst);
test("test_local_command_line_is_matched_by_its_command_message", assertLocalCommandLineIsMatchedByItsCommandMessage);
test("test_local_command_output_is_not_matched", assertLocalCommandOutputIsNotMatched);
test("test_plugin_command_line_is_not_matched", assertPluginCommandLineIsNotMatched);
test("test_command_line_without_row_source_is_not_matched", assertCommandLineWithoutRowSourceIsNotMatched);
function buildMarkedAdditions(): JournalAddition[] {
    const entry = { ...createEntry("late work"), notVerified: "no commit with this hash" };
    const state = { sessionId: getSessionId(), journal: [entry], proofCorrectionRounds: 2 };
    return buildJournalAdditions(state, buildLogText(createTwoDateLog()));
}

function assertTheNotVerifiedMarkReachesTheJournalItem(): void {
    const item = buildMarkedAdditions()[0]!.session.items[0]!;
    assert.equal((item as { notVerified?: string }).notVerified, "no commit with this hash");
}

function assertTheRoundCountDoesNotReachTheJournal(): void {
    assert.doesNotMatch(JSON.stringify(buildMarkedAdditions()), /proofCorrectionRounds/);
}

test("test_not_verified_mark_reaches_the_journal_item", assertTheNotVerifiedMarkReachesTheJournalItem);
test("test_round_count_does_not_reach_the_journal", assertTheRoundCountDoesNotReachTheJournal);
test("test_script_adds_the_entries_of_each_date_to_the_journal", assertScriptAddsTheEntriesOfEachDate);
test("test_script_in_a_worktree_writes_the_journal_of_the_main_folder", assertScriptInAWorktreeWritesTheMainJournal);
test("test_script_with_an_empty_journal_writes_nothing", assertScriptWithAnEmptyJournalWritesNothing);
test("test_script_fails_when_the_journal_update_fails", assertScriptFailsWhenTheJournalUpdateFails);
test("test_entry_gets_the_local_time_of_its_typed_prompt", assertEntryGetsTheLocalTimeOfItsTypedPrompt);
test("test_prompt_with_text_parts_is_matched", assertPromptWithTextPartsIsMatched);
test("test_queued_typed_prompt_is_matched", assertQueuedTypedPromptIsMatched);
test("test_message_from_another_chat_is_matched_by_its_inner_text", assertMessageFromAnotherChatIsMatchedByItsInnerText);
test("test_queued_message_from_another_chat_is_matched", assertQueuedMessageFromAnotherChatIsMatched);
test("test_slash_command_is_matched_by_its_stored_text", assertSlashCommandIsMatchedByItsStoredText);
test("test_extra_spaces_do_not_change_the_match", assertExtraSpacesDoNotChangeTheMatch);
test("test_lines_that_are_not_prompts_are_not_matched", assertLinesThatAreNotPromptsAreNotMatched);
test("test_later_entry_searches_forward", assertLaterEntrySearchesForward);
test("test_two_entries_with_one_prompt_start_share_the_first_match", assertTwoEntriesWithOnePromptStartShareTheFirstMatch);
test("test_entry_with_an_earlier_prompt_gets_its_time", assertEntryWithAnEarlierPromptGetsItsTime);
test("test_entry_after_a_backward_match_gets_the_later_prompt", assertEntryAfterABackwardMatchGetsTheLaterPrompt);
test("test_prompt_with_a_quote_first_is_matched", assertPromptWithAQuoteFirstIsMatched);
test("test_entry_with_an_earlier_quote_prompt_gets_its_time", assertEntryWithAnEarlierQuotePromptGetsItsTime);
test("test_later_quote_prompt_wins_over_an_earlier_one", assertLaterQuotePromptWinsOverAnEarlierOne);
test("test_prompt_that_starts_with_the_words_wins", assertPromptThatStartsWithTheWordsWins);
test("test_plugin_prompt_sent_as_user_is_matched", assertPluginPromptSentAsUserIsMatched);
test("test_plugin_prompt_without_as_user_is_not_matched", assertPluginPromptWithoutAsUserIsNotMatched);
test("test_plugin_prompt_with_as_user_false_is_not_matched", assertPluginPromptWithAsUserFalseIsNotMatched);
test("test_chat_without_a_name_is_named_by_its_first_prompt", assertChatWithoutANameIsNamedByItsFirstPrompt);
test("test_main_project_folder_of_a_main_folder_is_itself", assertMainProjectFolderOfAMainFolderIsItself);
test("test_main_project_folder_of_a_worktree_is_the_main_folder", assertMainProjectFolderOfAWorktreeIsTheMainFolder);
test("test_main_project_folder_of_a_submodule_is_the_submodule_folder", assertMainProjectFolderOfASubmoduleIsTheSubmoduleFolder);
test("test_main_project_folder_of_a_submodule_worktree_is_the_submodule_folder", assertMainProjectFolderOfASubmoduleWorktreeIsTheSubmoduleFolder);
// test("test_main_project_folder_outside_a_repository_throws", assertMainProjectFolderOutsideARepositoryThrows);
test("test_main_project_folder_outside_a_repository_is_the_folder_itself", assertMainProjectFolderOutsideARepositoryIsTheFolderItself);
test("test_script_outside_a_repository_writes_the_journal_in_the_folder", assertScriptOutsideARepositoryWritesTheJournalInTheFolder);
test("test_main_project_folder_of_a_missing_folder_throws", assertMainProjectFolderOfAMissingFolderThrows);
test("test_entry_without_a_matching_prompt_throws", assertEntryWithoutAMatchingPromptThrows);
test("test_missing_journal_key_throws", assertMissingJournalKeyThrows);
test("test_empty_journal_gives_no_additions", assertEmptyJournalGivesNoAdditions);
test("test_addition_holds_the_chat_facts_and_the_entry_fields", assertAdditionHoldsTheChatFactsAndTheEntryFields);
test("test_chat_across_midnight_gives_one_addition_for_each_date", assertChatAcrossMidnightGivesOneAdditionForEachDate);
test("test_start_time_is_the_first_log_line_of_the_date", assertStartTimeIsTheFirstLogLineOfTheDate);
