import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Team } from "./teamFile.ts";
import { buildTranscriptDirectory, findSessionIdOfChat, listIdleStateDirectories } from "./teamFolders.ts";
import { buildSampleTeam } from "./teamTestHelpers.ts";

function assertProjectFolderOnlyWhenNoWorktree() {
    // Scenario: no worktree. Step: list folders for "/p". Check that only the project folder comes back.
    assert.deepEqual(listIdleStateDirectories(buildSampleTeam(), "/p"), ["/p/.idleState"]);
}
test("test_listIdleStateDirectories_returns_the_project_folder_when_the_team_has_no_worktree", assertProjectFolderOnlyWhenNoWorktree);

function assertWorktreeFolderAddedAfterProjectFolder() {
    // Scenario: worktree "/wt" is not the project root. Step: list folders for "/p". Check both come back, project first.
    const team: Team = { ...buildSampleTeam(), worktreePath: "/wt" };
    assert.deepEqual(listIdleStateDirectories(team, "/p"), ["/p/.idleState", "/wt/.idleState"]);
}
test("test_listIdleStateDirectories_adds_the_worktree_folder_of_the_team", assertWorktreeFolderAddedAfterProjectFolder);

function assertOneFolderWhenWorktreeIsProjectRoot() {
    // Scenario: worktree "/p" equals the project root. Step: list folders for "/p". Check the folder is listed once.
    const team: Team = { ...buildSampleTeam(), worktreePath: "/p" };
    assert.deepEqual(listIdleStateDirectories(team, "/p"), ["/p/.idleState"]);
}
test("test_listIdleStateDirectories_gives_one_folder_when_the_worktree_is_the_project_root", assertOneFolderWhenWorktreeIsProjectRoot);

function assertEveryNonAlphanumericCharacterBecomesDash() {
    // Scenario: a path has spaces, dots and slashes. Step: build the folder. Check each non-alphanumeric character is a dash.
    assert.equal(
        buildTranscriptDirectory("/home/u/.claude/projects", "/Users/u/Desktop/claude code src/RevEng/.claude/worktrees/run-jfred-roadmap-2-page"),
        "/home/u/.claude/projects/-Users-u-Desktop-claude-code-src-RevEng--claude-worktrees-run-jfred-roadmap-2-page",
    );
}
test("test_buildTranscriptDirectory_replaces_every_other_character_with_a_dash", assertEveryNonAlphanumericCharacterBecomesDash);

function assertSessionIdOfMatchingFileComesBack() {
    // Scenario: two files hold two chat names. Step: ask for "T page TeamLeader 1". Check its id comes back.
    const directory = mkdtempSync(join(tmpdir(), "transcripts-"));
    writeFileSync(join(directory, "aaa.jsonl"), '{"type":"custom-title","customTitle":"T page TeamLeader 1","sessionId":"aaa"}\n');
    writeFileSync(join(directory, "bbb.jsonl"), '{"type":"custom-title","customTitle":"T page Planner 1","sessionId":"bbb"}\n');
    assert.equal(findSessionIdOfChat(directory, "T page TeamLeader 1"), "aaa");
}
test("test_findSessionIdOfChat_returns_the_session_id_of_the_matching_file", assertSessionIdOfMatchingFileComesBack);

function assertLongerChatNameDoesNotMatch() {
    // Scenario: the only file holds "T page TeamLeader 10". Step: ask for "T page TeamLeader 1". Check for undefined.
    const directory = mkdtempSync(join(tmpdir(), "transcripts-"));
    writeFileSync(join(directory, "ccc.jsonl"), '{"type":"custom-title","customTitle":"T page TeamLeader 10","sessionId":"ccc"}\n');
    assert.equal(findSessionIdOfChat(directory, "T page TeamLeader 1"), undefined);
}
test("test_findSessionIdOfChat_does_not_match_a_longer_chat_name", assertLongerChatNameDoesNotMatch);

function assertNewestFileWins() {
    // Scenario: two files share a chat name, one an hour newer. Step: ask for it. Check the newer id.
    const directory = mkdtempSync(join(tmpdir(), "transcripts-"));
    writeFileSync(join(directory, "new.jsonl"), '{"type":"custom-title","customTitle":"T page TeamLeader 1","sessionId":"new"}\n');
    writeFileSync(join(directory, "old.jsonl"), '{"type":"custom-title","customTitle":"T page TeamLeader 1","sessionId":"old"}\n');
    const nowSeconds = Date.now() / 1000;
    utimesSync(join(directory, "old.jsonl"), nowSeconds - 7200, nowSeconds - 7200);
    utimesSync(join(directory, "new.jsonl"), nowSeconds - 3600, nowSeconds - 3600);
    assert.equal(findSessionIdOfChat(directory, "T page TeamLeader 1"), "new");
}
test("test_findSessionIdOfChat_returns_the_file_that_changed_last", assertNewestFileWins);

function assertUndefinedWhenNoFileMatches() {
    // Scenario: the only file holds another chat name. Step: ask for "T page TeamLeader 1". Check for undefined.
    const directory = mkdtempSync(join(tmpdir(), "transcripts-"));
    writeFileSync(join(directory, "eee.jsonl"), '{"type":"custom-title","customTitle":"T page Planner 1","sessionId":"eee"}\n');
    assert.equal(findSessionIdOfChat(directory, "T page TeamLeader 1"), undefined);
}
test("test_findSessionIdOfChat_undefined_when_no_file_matches", assertUndefinedWhenNoFileMatches);

function assertFileThatIsNotJsonlIsIgnored() {
    // Scenario: the only file ends with .json. Step: ask for "T page TeamLeader 1". Check for undefined.
    const directory = mkdtempSync(join(tmpdir(), "transcripts-"));
    writeFileSync(join(directory, "ddd.json"), '{"type":"custom-title","customTitle":"T page TeamLeader 1","sessionId":"ddd"}\n');
    assert.equal(findSessionIdOfChat(directory, "T page TeamLeader 1"), undefined);
}
test("test_findSessionIdOfChat_ignores_files_that_are_not_jsonl", assertFileThatIsNotJsonlIsIgnored);
