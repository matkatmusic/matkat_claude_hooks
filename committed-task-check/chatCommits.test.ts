import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { appendEditToChat, assertBlocksWithCommit, createCommit, createCommitInChat, executeGit, executeHook, findTopLevelFolder, readReason, setUpFixture, writeTranscript } from "./committedTaskCheckFixture.ts";

function assertSubmoduleCommitIsCaught() {
    // Scenario: the repo holds a submodule, and the transcript is created after the submodule is added.
    const fixture = setUpFixture("pending");
    const submoduleSource = `${fixture.repo}-submodule-source`;
    mkdirSync(submoduleSource);
    executeGit(submoduleSource, ["init", "-q", "-b", "main"]);
    createCommit(submoduleSource, "inner.txt");
    executeGit(fixture.repo, ["submodule", "add", "-q", submoduleSource, "libs/inner"]);
    executeGit(fixture.repo, ["commit", "-q", "-m", "add submodule"]);
    writeTranscript(fixture);
    // A commit is made inside the submodule only.
    const commitHash = createCommitInChat(fixture, `${fixture.repo}/libs/inner`, "inner-two.txt");
    // The stop blocks and names the submodule commit.
    assertBlocksWithCommit(executeHook(fixture), commitHash);
}

function assertCommitOfAnotherChatIsDropped() {
    // Scenario: a quiet chat. Another chat makes a commit.
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    createCommit(fixture.repo, "second.txt");
    // The stop prints nothing.
    assert.equal(executeHook(fixture), "");
}

function assertOnlyTheChatsOwnCommitIsListed() {
    // Scenario: one commit of this chat and one commit of another chat.
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    const ownHash = createCommitInChat(fixture, fixture.repo, "own.txt");
    const otherHash = createCommit(fixture.repo, "other.txt");
    const reason = readReason(executeHook(fixture));
    // The list holds the own commit with its file, and not the other commit.
    assert.ok(reason.includes(ownHash));
    assert.ok(reason.includes("own.txt"));
    assert.ok(!reason.includes(otherHash));
    assert.ok(!reason.includes("other.txt"));
}

function assertHandCommitInSubmoduleOfChangedFileIsKept() {
    const fixture = setUpFixture("pending");
    const submoduleSource = `${fixture.repo}-submodule-source`;
    mkdirSync(submoduleSource);
    executeGit(submoduleSource, ["init", "-q", "-b", "main"]);
    createCommit(submoduleSource, "inner.txt");
    executeGit(fixture.repo, ["submodule", "add", "-q", submoduleSource, "libs/inner"]);
    executeGit(fixture.repo, ["commit", "-q", "-m", "add submodule"]);
    writeTranscript(fixture);
    appendEditToChat(fixture.transcriptPath, `${findTopLevelFolder(fixture.repo)}/libs/inner/inner-two.txt`);
    const commitHash = createCommit(`${fixture.repo}/libs/inner`, "inner-two.txt");
    assertBlocksWithCommit(executeHook(fixture), commitHash);
}

test("test_submodule_commit_is_caught", assertSubmoduleCommitIsCaught);

test("test_commit_of_another_chat_is_dropped", assertCommitOfAnotherChatIsDropped);

test("test_only_the_chats_own_commit_is_listed", assertOnlyTheChatsOwnCommitIsListed);

test("test_hand_commit_in_a_submodule_of_a_changed_file_is_kept", assertHandCommitInSubmoduleOfChangedFileIsKept);
