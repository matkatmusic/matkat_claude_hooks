import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { assertBlocksWithCommit, findTopLevelFolder, makeCommit, makeCommitInChat, readReason, recordEditInChat, runGit, runHook, setUpFixture, writeTranscript } from "./committedTaskCheckFixture.ts";

function assertSubmoduleCommitIsCaught() {
    // Scenario: the repo holds a submodule, and the transcript is created after the submodule is added.
    const fixture = setUpFixture("pending");
    const submoduleSource = `${fixture.repo}-submodule-source`;
    mkdirSync(submoduleSource);
    runGit(submoduleSource, ["init", "-q", "-b", "main"]);
    makeCommit(submoduleSource, "inner.txt");
    runGit(fixture.repo, ["submodule", "add", "-q", submoduleSource, "libs/inner"]);
    runGit(fixture.repo, ["commit", "-q", "-m", "add submodule"]);
    writeTranscript(fixture);
    // A commit is made inside the submodule only.
    const commitHash = makeCommitInChat(fixture, `${fixture.repo}/libs/inner`, "inner-two.txt");
    // The stop blocks and names the submodule commit.
    assertBlocksWithCommit(runHook(fixture), commitHash);
}

function assertCommitOfAnotherChatIsDropped() {
    // Scenario: a quiet chat. Another chat makes a commit.
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    makeCommit(fixture.repo, "second.txt");
    // The stop prints nothing.
    assert.equal(runHook(fixture), "");
}

function assertOnlyTheChatsOwnCommitIsListed() {
    // Scenario: one commit of this chat and one commit of another chat.
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    const ownHash = makeCommitInChat(fixture, fixture.repo, "own.txt");
    const otherHash = makeCommit(fixture.repo, "other.txt");
    const reason = readReason(runHook(fixture));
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
    runGit(submoduleSource, ["init", "-q", "-b", "main"]);
    makeCommit(submoduleSource, "inner.txt");
    runGit(fixture.repo, ["submodule", "add", "-q", submoduleSource, "libs/inner"]);
    runGit(fixture.repo, ["commit", "-q", "-m", "add submodule"]);
    writeTranscript(fixture);
    recordEditInChat(fixture.transcriptPath, `${findTopLevelFolder(fixture.repo)}/libs/inner/inner-two.txt`);
    const commitHash = makeCommit(`${fixture.repo}/libs/inner`, "inner-two.txt");
    assertBlocksWithCommit(runHook(fixture), commitHash);
}

test("test_submodule_commit_is_caught", assertSubmoduleCommitIsCaught);

test("test_commit_of_another_chat_is_dropped", assertCommitOfAnotherChatIsDropped);

test("test_only_the_chats_own_commit_is_listed", assertOnlyTheChatsOwnCommitIsListed);

test("test_hand_commit_in_a_submodule_of_a_changed_file_is_kept", assertHandCommitInSubmoduleOfChangedFileIsKept);
