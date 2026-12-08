import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import {
    assertProofFails,
    assertProofPasses,
    createCommit,
    createEntry,
    createFolder,
    createHandoff,
    createRepo,
    createRepoWithSubmodule,
    executeCheck,
    executeGit,
} from "./proofTestHelpers.ts";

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

function test_executeGitReturnsTheOutputOfTheCommand(): void {
    // make a repository
    const repo = createRepo();
    // run a command that prints one word
    const output = executeGit(repo, ["rev-parse", "--is-inside-work-tree"]);
    // the output is that word
    assert.equal(output, "true");
}

function test_executeGitTrimsTheNewlineAtTheEndOfTheOutput(): void {
    // make a repository
    const repo = createRepo();
    // run a command whose output ends with a newline
    const output = executeGit(repo, ["rev-parse", "--show-toplevel"]);
    // the returned text has no newline at the end
    assert.equal(output.endsWith("\n"), false);
}

function test_executeGitSendsTheInputTextToTheCommand(): void {
    // make a repository
    const repo = createRepo();
    // hash the text hello and a newline, which git reads from the input
    const hash = executeGit(repo, ["hash-object", "--stdin"], "hello\n");
    // the hash is the known git hash of that text
    assert.equal(hash, "ce013625030ba8dba906f756967f9e9ca394464a");
}

function test_executeGitThrowsWhenTheCommandFails(): void {
    // make a repository
    const repo = createRepo();
    // a git command that does not exist throws
    assert.throws(executeGit.bind(null, repo, ["no-such-command"]));
}

function test_executeGitThrowsInAFolderThatIsNotARepository(): void {
    // make an empty folder
    const folder = createFolder();
    // asking for the head commit there throws
    assert.throws(executeGit.bind(null, folder, ["rev-parse", "HEAD"]));
}

function test_createCommitReturnsASevenCharacterLowercaseHash(): void {
    // make a repository and a commit in it
    const repo = createRepo();
    const hash = createCommit(repo, "work");
    // the hash has seven hex characters
    assert.match(hash, /^[0-9a-f]{7}$/);
}

function test_createCommitReturnsTheHashOfTheHeadCommit(): void {
    // make a repository and a commit in it
    const repo = createRepo();
    const hash = createCommit(repo, "work");
    // the hash is the start of the head commit
    assert.equal(executeGit(repo, ["rev-parse", "HEAD"]).startsWith(hash), true);
}

function test_createCommitStoresTheMessageAsTheSubject(): void {
    // make a repository and a commit in it
    const repo = createRepo();
    createCommit(repo, "my message");
    // the subject of the head commit is the message
    assert.equal(executeGit(repo, ["log", "-1", "--format=%s"]), "my message");
}

function test_createCommitAddsOneCommitToTheHistory(): void {
    // make a repository and count its commits
    const repo = createRepo();
    const countBefore = Number(executeGit(repo, ["rev-list", "--count", "HEAD"]));
    // make a commit
    createCommit(repo, "work");
    // the count is one higher
    assert.equal(Number(executeGit(repo, ["rev-list", "--count", "HEAD"])), countBefore + 1);
}

function test_createCommitGivesADifferentHashForASecondCommit(): void {
    // make a repository and two commits in it
    const repo = createRepo();
    const first = createCommit(repo, "work");
    const second = createCommit(repo, "work");
    // the two hashes differ, even for the same message
    assert.notEqual(first, second);
}

function test_createCommitThrowsForAnEmptyMessage(): void {
    // make a repository
    const repo = createRepo();
    // git refuses an empty message, so the function throws
    assert.throws(createCommit.bind(null, repo, ""));
}

function test_createRepoMakesAGitRepository(): void {
    // call the function
    const repo = createRepo();
    // the folder has a .git folder
    assert.equal(existsSync(join(repo, ".git")), true);
}

function test_createRepoMakesExactlyOneCommitWithTheSubjectFirst(): void {
    // call the function
    const repo = createRepo();
    // the history holds one commit and its subject is first
    assert.equal(executeGit(repo, ["rev-list", "--count", "HEAD"]), "1");
    assert.equal(executeGit(repo, ["log", "-1", "--format=%s"]), "first");
}

function test_createRepoMakesACleanWorkingTree(): void {
    // call the function
    const repo = createRepo();
    // git status shows no change
    assert.equal(executeGit(repo, ["status", "--porcelain"]), "");
}

function test_createRepoWithSubmoduleHoldsTheLibFolderAndTheGitmodulesFile(): void {
    // call the function
    const repo = createRepoWithSubmodule();
    // the repository has the lib folder and the .gitmodules file
    assert.equal(statSync(join(repo, "lib")).isDirectory(), true);
    assert.equal(existsSync(join(repo, ".gitmodules")), true);
}

function test_createRepoWithSubmoduleMakesASecondCommitWithTheSubjectAddLib(): void {
    // call the function
    const repo = createRepoWithSubmodule();
    // the history holds two commits and the head subject is add lib
    assert.equal(executeGit(repo, ["rev-list", "--count", "HEAD"]), "2");
    assert.equal(executeGit(repo, ["log", "-1", "--format=%s"]), "add lib");
}

function test_createRepoWithSubmoduleMakesACleanWorkingTree(): void {
    // call the function
    const repo = createRepoWithSubmodule();
    // git status shows no change
    assert.equal(executeGit(repo, ["status", "--porcelain"]), "");
}

function test_createRepoWithSubmoduleChecksOutACommitInTheLibFolder(): void {
    // call the function
    const repo = createRepoWithSubmodule();
    // the lib folder has a commit of its own
    assert.equal(executeGit(join(repo, "lib"), ["rev-list", "--count", "HEAD"]), "1");
}

function test_createHandoffReturnsAPathToAFileNamedHandoffJson(): void {
    // call the function
    const handoffPath = createHandoff([]);
    // the file exists and has the name handoff.json
    assert.equal(basename(handoffPath), "handoff.json");
    assert.equal(existsSync(handoffPath), true);
}

function test_createHandoffWritesTheFileInANewFolderEachCall(): void {
    // call the function two times
    const first = createHandoff([]);
    const second = createHandoff([]);
    // the two folders differ
    assert.notEqual(dirname(first), dirname(second));
}

function test_createHandoffWritesTheFixedSessionIdAndTheGivenJournal(): void {
    // call the function with one entry
    const entry = createEntry("abc1234");
    const handoffPath = createHandoff([entry]);
    // the file holds the fixed session id and that entry
    const state = JSON.parse(readFileSync(handoffPath, "utf8"));
    assert.equal(state.sessionId, "abcdef12-0000-0000-0000-000000000000");
    assert.deepEqual(state.journal, [entry]);
}

function test_createHandoffWritesAnEmptyJournalForNoEntries(): void {
    // call the function with an empty list
    const handoffPath = createHandoff([]);
    // the journal is an empty list in the file
    assert.deepEqual(JSON.parse(readFileSync(handoffPath, "utf8")).journal, []);
}

function test_createHandoffKeepsAnEntryThatHasOnlySomeKeys(): void {
    // call the function with an entry that has only a proof
    const handoffPath = createHandoff([{ proof: "none" }]);
    // the file holds the entry as it is
    assert.deepEqual(JSON.parse(readFileSync(handoffPath, "utf8")).journal, [{ proof: "none" }]);
}

function test_createEntryKeepsTheProof(): void {
    // call the function
    const entry = createEntry("abc1234");
    // the proof is the same text
    assert.equal(entry.proof, "abc1234");
}

function test_createEntryUsesTheKindFinishedByDefault(): void {
    // call the function with no kind
    const entry = createEntry("abc1234");
    // the kind is finished
    assert.equal(entry.kind, "finished");
}

function test_createEntryKeepsAGivenKind(): void {
    // call the function with the kind distraction
    const entry = createEntry("none", "distraction");
    // the kind is distraction
    assert.equal(entry.kind, "distraction");
}

function test_createEntryKeepsAnEmptyProof(): void {
    // call the function with an empty proof
    const entry = createEntry("");
    // the proof stays empty
    assert.equal(entry.proof, "");
}

function test_createEntryUsesAFixedPromptStartAndSentence(): void {
    // call the function
    const entry = createEntry("abc1234");
    // the other fields are fixed
    assert.equal(entry.promptStart, "do it");
    assert.equal(entry.sentence, "Did a thing.");
}

function test_executeCheckExitsWithZeroForAGoodCommitProof(): void {
    // make a repository with a commit and a handoff file that names the commit
    const repo = createRepo();
    const handoffPath = createHandoff([createEntry(createCommit(repo, "work"))]);
    // run the check
    const result = executeCheck(handoffPath, repo);
    // the exit status is 0
    assert.equal(result.status, 0, result.stdout + result.stderr);
}

function test_executeCheckExitsWithOneForAMissingCommitProof(): void {
    // make a repository and a handoff file that names a commit that does not exist
    const repo = createRepo();
    const handoffPath = createHandoff([createEntry("abcdef1")]);
    // run the check
    const result = executeCheck(handoffPath, repo);
    // the exit status is 1
    assert.equal(result.status, 1, result.stdout + result.stderr);
}

function test_executeCheckStoresACorrectionRoundInTheHandoffFileForABadProof(): void {
    // make a repository and a handoff file with a bad proof
    const repo = createRepo();
    const handoffPath = createHandoff([createEntry("abcdef1")]);
    // run the check
    executeCheck(handoffPath, repo);
    // the handoff file holds one correction round
    assert.equal(JSON.parse(readFileSync(handoffPath, "utf8")).proofCorrectionRounds, 1);
}

function test_executeCheckMarksABadEntryWhenTheFinalArgumentIsGiven(): void {
    // make a repository and a handoff file with a bad proof
    const repo = createRepo();
    const handoffPath = createHandoff([createEntry("abcdef1")]);
    // run the check with the final argument
    const result = executeCheck(handoffPath, repo, ["--final"]);
    // the exit status is 0 and the entry has a notVerified text
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.equal(typeof JSON.parse(readFileSync(handoffPath, "utf8")).journal[0].notVerified, "string");
}

function test_executeCheckAcceptsAGivenConfigFolder(): void {
    // make a repository, a handoff file with a good proof, and a config folder
    const repo = createRepo();
    const handoffPath = createHandoff([createEntry(createCommit(repo, "work"))]);
    const configFolder = createFolder();
    // run the check with that config folder
    const result = executeCheck(handoffPath, repo, [], configFolder);
    // the exit status is 0
    assert.equal(result.status, 0, result.stdout + result.stderr);
}

function test_executeCheckLeavesAGoodEntryWithoutNotVerified(): void {
    // make a repository and a handoff file with a good proof
    const repo = createRepo();
    const handoffPath = createHandoff([createEntry(createCommit(repo, "work"))]);
    // run the check with the final argument
    executeCheck(handoffPath, repo, ["--final"]);
    // the entry has no notVerified key
    assert.equal(JSON.parse(readFileSync(handoffPath, "utf8")).journal[0].notVerified, undefined);
}

function test_assertProofPassesAcceptsAGoodCommitHash(): void {
    // make a repository with a commit
    const repo = createRepo();
    const hash = createCommit(repo, "work");
    // the function does not throw for that hash
    assert.doesNotThrow(assertProofPasses.bind(null, hash, repo));
}

function test_assertProofPassesAcceptsNoneForTheKindDistraction(): void {
    // make a repository
    const repo = createRepo();
    // the function does not throw for none with the kind distraction
    assert.doesNotThrow(assertProofPasses.bind(null, "none", repo, "distraction"));
}

function test_assertProofPassesThrowsForAMissingCommitHash(): void {
    // make a repository
    const repo = createRepo();
    // the function throws for a hash that no commit has
    assert.throws(assertProofPasses.bind(null, "abcdef1", repo));
}

function test_assertProofPassesThrowsForNoneWithTheDefaultKind(): void {
    // make a repository
    const repo = createRepo();
    // the function throws, because none is not allowed for the kind finished
    assert.throws(assertProofPasses.bind(null, "none", repo));
}

function test_assertProofFailsAcceptsAMissingCommitHash(): void {
    // make a repository
    const repo = createRepo();
    // the function does not throw for a hash that no commit has
    assert.doesNotThrow(assertProofFails.bind(null, "abcdef1", repo, /./));
}

function test_assertProofFailsAcceptsNoneWithTheDefaultKind(): void {
    // make a repository
    const repo = createRepo();
    // the function does not throw, because none is not allowed for the kind finished
    assert.doesNotThrow(assertProofFails.bind(null, "none", repo, /./));
}

function test_assertProofFailsThrowsForAGoodCommitHash(): void {
    // make a repository with a commit
    const repo = createRepo();
    const hash = createCommit(repo, "work");
    // the function throws, because the check passes for that hash
    assert.throws(assertProofFails.bind(null, hash, repo, /./));
}

function test_assertProofFailsThrowsForNoneWithTheKindDistraction(): void {
    // make a repository
    const repo = createRepo();
    // the function throws, because none is allowed for the kind distraction
    assert.throws(assertProofFails.bind(null, "none", repo, /./, "distraction"));
}

function test_assertProofFailsThrowsWhenTheReasonDoesNotMatchTheOutput(): void {
    // make a repository
    const repo = createRepo();
    // the function throws when the pattern matches nothing in the output
    assert.throws(assertProofFails.bind(null, "abcdef1", repo, /^no output has this text$/));
}

test("createFolder makes an existing folder", test_createFolderMakesAnExistingFolder);
test("createFolder makes an empty folder", test_createFolderMakesAnEmptyFolder);
test("createFolder returns a path with no symbolic link", test_createFolderReturnsAPathWithNoSymbolicLink);
test("createFolder returns a new folder each call", test_createFolderReturnsANewFolderEachCall);
test("executeGit returns the output of the command", test_executeGitReturnsTheOutputOfTheCommand);
test("executeGit trims the newline at the end of the output", test_executeGitTrimsTheNewlineAtTheEndOfTheOutput);
test("executeGit sends the input text to the command", test_executeGitSendsTheInputTextToTheCommand);
test("executeGit throws when the command fails", test_executeGitThrowsWhenTheCommandFails);
test("executeGit throws in a folder that is not a repository", test_executeGitThrowsInAFolderThatIsNotARepository);
test("createCommit returns a seven character lowercase hash", test_createCommitReturnsASevenCharacterLowercaseHash);
test("createCommit returns the hash of the head commit", test_createCommitReturnsTheHashOfTheHeadCommit);
test("createCommit stores the message as the subject", test_createCommitStoresTheMessageAsTheSubject);
test("createCommit adds one commit to the history", test_createCommitAddsOneCommitToTheHistory);
test("createCommit gives a different hash for a second commit", test_createCommitGivesADifferentHashForASecondCommit);
test("createCommit throws for an empty message", test_createCommitThrowsForAnEmptyMessage);
test("createRepo makes a git repository", test_createRepoMakesAGitRepository);
test("createRepo makes exactly one commit with the subject first", test_createRepoMakesExactlyOneCommitWithTheSubjectFirst);
test("createRepo makes a clean working tree", test_createRepoMakesACleanWorkingTree);
test("createRepoWithSubmodule holds the lib folder and the .gitmodules file", test_createRepoWithSubmoduleHoldsTheLibFolderAndTheGitmodulesFile);
test("createRepoWithSubmodule makes a second commit with the subject add lib", test_createRepoWithSubmoduleMakesASecondCommitWithTheSubjectAddLib);
test("createRepoWithSubmodule makes a clean working tree", test_createRepoWithSubmoduleMakesACleanWorkingTree);
test("createRepoWithSubmodule checks out a commit in the lib folder", test_createRepoWithSubmoduleChecksOutACommitInTheLibFolder);
test("createHandoff returns a path to a file named handoff.json", test_createHandoffReturnsAPathToAFileNamedHandoffJson);
test("createHandoff writes the file in a new folder each call", test_createHandoffWritesTheFileInANewFolderEachCall);
test("createHandoff writes the fixed session id and the given journal", test_createHandoffWritesTheFixedSessionIdAndTheGivenJournal);
test("createHandoff writes an empty journal for no entries", test_createHandoffWritesAnEmptyJournalForNoEntries);
test("createHandoff keeps an entry that has only some keys", test_createHandoffKeepsAnEntryThatHasOnlySomeKeys);
test("createEntry keeps the proof", test_createEntryKeepsTheProof);
test("createEntry uses the kind finished by default", test_createEntryUsesTheKindFinishedByDefault);
test("createEntry keeps a given kind", test_createEntryKeepsAGivenKind);
test("createEntry keeps an empty proof", test_createEntryKeepsAnEmptyProof);
test("createEntry uses a fixed prompt start and sentence", test_createEntryUsesAFixedPromptStartAndSentence);
test("executeCheck exits with 0 for a good commit proof", test_executeCheckExitsWithZeroForAGoodCommitProof);
test("executeCheck exits with 1 for a missing commit proof", test_executeCheckExitsWithOneForAMissingCommitProof);
test("executeCheck stores a correction round in the handoff file for a bad proof", test_executeCheckStoresACorrectionRoundInTheHandoffFileForABadProof);
test("executeCheck marks a bad entry when the final argument is given", test_executeCheckMarksABadEntryWhenTheFinalArgumentIsGiven);
test("executeCheck accepts a given config folder", test_executeCheckAcceptsAGivenConfigFolder);
test("executeCheck leaves a good entry without notVerified", test_executeCheckLeavesAGoodEntryWithoutNotVerified);
test("assertProofPasses accepts a good commit hash", test_assertProofPassesAcceptsAGoodCommitHash);
test("assertProofPasses accepts none for the kind distraction", test_assertProofPassesAcceptsNoneForTheKindDistraction);
test("assertProofPasses throws for a missing commit hash", test_assertProofPassesThrowsForAMissingCommitHash);
test("assertProofPasses throws for none with the default kind", test_assertProofPassesThrowsForNoneWithTheDefaultKind);
test("assertProofFails accepts a missing commit hash", test_assertProofFailsAcceptsAMissingCommitHash);
test("assertProofFails accepts none with the default kind", test_assertProofFailsAcceptsNoneWithTheDefaultKind);
test("assertProofFails throws for a good commit hash", test_assertProofFailsThrowsForAGoodCommitHash);
test("assertProofFails throws for none with the kind distraction", test_assertProofFailsThrowsForNoneWithTheKindDistraction);
test("assertProofFails throws when the reason does not match the output", test_assertProofFailsThrowsWhenTheReasonDoesNotMatchTheOutput);
