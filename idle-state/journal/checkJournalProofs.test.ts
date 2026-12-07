import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { HandoffJournalEntry } from "./addJournalFromState.ts";

function createFolder(): string {
    const folder = mkdtempSync(join(tmpdir(), "journal-proofs-"));
    return realpathSync(folder);
}

function executeGit(folder: string, args: string[], input?: string): string {
    const settings = ["-c", "user.name=test", "-c", "user.email=test@test", "-c", "protocol.file.allow=always"];
    const result = spawnSync("git", ["-C", folder, ...settings, ...args], { encoding: "utf8", input });
    if (result.status !== 0)
        throw new Error(`git ${args.join(" ")} failed: ${result.stderr}`);
    return result.stdout.trim();
}

function createCommit(repo: string, message: string): string {
    executeGit(repo, ["commit", "-q", "--allow-empty", "-m", message]);
    return executeGit(repo, ["rev-parse", "--short=7", "HEAD"]);
}

function createRepo(): string {
    const repo = createFolder();
    executeGit(repo, ["init", "-q"]);
    createCommit(repo, "first");
    return repo;
}

function createRepoWithSubmodule(): string {
    const repo = createRepo();
    executeGit(repo, ["submodule", "--quiet", "add", createRepo(), "lib"]);
    executeGit(repo, ["commit", "-q", "-m", "add lib"]);
    return repo;
}

function createHandoff(journal: Partial<HandoffJournalEntry>[]): string {
    const handoffPath = join(createFolder(), "handoff.json");
    writeFileSync(handoffPath, JSON.stringify({ sessionId: "abcdef12-0000-0000-0000-000000000000", journal }));
    return handoffPath;
}

function createEntry(proof: string, kind: string = "finished"): HandoffJournalEntry {
    return { promptStart: "do it", sentence: "Did a thing.", kind, proof };
}

function executeCheck(handoffPath: string, projectRoot: string, extraArgs: string[] = [], configFolder: string = createFolder()) {
    const scriptPath = join(import.meta.dirname, "checkJournalProofs.ts");
    const env = { ...process.env, CLAUDE_CONFIG_DIR: configFolder };
    return spawnSync(process.execPath, [scriptPath, handoffPath, projectRoot, ...extraArgs], { env, encoding: "utf8" });
}

function assertProofPasses(proof: string, projectRoot: string, kind: string = "finished"): void {
    const result = executeCheck(createHandoff([createEntry(proof, kind)]), projectRoot);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /all journal proofs are good/);
}

function assertProofFails(proof: string, projectRoot: string, reason: RegExp, kind: string = "finished"): void {
    const result = executeCheck(createHandoff([createEntry(proof, kind)]), projectRoot);
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stdout, reason);
}

function getCommitHashStart(body: string): string {
    const hasher = createHash("sha1");
    hasher.update(`commit ${Buffer.byteLength(body)}\0${body}`);
    const hash = hasher.digest("hex");
    return hash.slice(0, 7);
}

function createTwoCommitsWithOneShortHash(repo: string): string {
    const tree = executeGit(repo, ["hash-object", "-t", "tree", "-w", "--stdin"], "");
    const bodiesByStart = new Map<string, string>();
    for (let number = 0; ; number++) {
        const body = `tree ${tree}\nauthor t <t@t> 0 +0000\ncommitter t <t@t> 0 +0000\n\n${number}\n`;
        const start = getCommitHashStart(body);
        const firstBody = bodiesByStart.get(start);
        if (firstBody !== undefined) {
            executeGit(repo, ["hash-object", "-t", "commit", "-w", "--stdin"], firstBody);
            executeGit(repo, ["hash-object", "-t", "commit", "-w", "--stdin"], body);
            return start;
        }
        bodiesByStart.set(start, body);
    }
}

function assertCommitInTheProjectPasses(): void {
    const repo = createRepo();
    assertProofPasses(createCommit(repo, "work"), repo);
}

function assertCommitOnlyInASubmodulePasses(): void {
    const repo = createRepoWithSubmodule();
    assertProofPasses(createCommit(join(repo, "lib"), "inside lib"), repo);
}

function assertCommitInASubmoduleOfALinkedWorktreePasses(): void {
    const repo = createRepoWithSubmodule();
    const worktree = join(createFolder(), "tree");
    executeGit(repo, ["worktree", "add", "-q", "-b", "side", worktree]);
    executeGit(worktree, ["submodule", "--quiet", "update", "--init"]);
    assertProofPasses(createCommit(join(worktree, "lib"), "inside the tree lib"), worktree);
}

function assertMissingCommitFails(): void {
    assertProofFails("abcdef1", createRepo(), /no commit with this hash/);
}

function assertShortHashOfTwoCommitsFails(): void {
    const repo = createRepo();
    assertProofFails(createTwoCommitsWithOneShortHash(repo), repo, /longer hash/);
}

function assertHashOfAFileObjectFails(): void {
    const repo = createRepo();
    const blob = executeGit(repo, ["hash-object", "-w", "--stdin"], "text");
    assertProofFails(blob, repo, /no commit with this hash/);
}

function assertCommitOutsideARepositoryFails(): void {
    assertProofFails("abcdef1", createFolder(), /not a git repository/);
}

function assertAnotherGitErrorThrows(): void {
    const result = executeCheck(createHandoff([createEntry("abcdef1")]), join(createFolder(), "missing"));
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /error: git/);
}

function createProjectWithTaskList(listId: string): string {
    const repo = createRepo();
    mkdirSync(join(repo, ".claude"));
    writeFileSync(join(repo, ".claude", "settings.json"), JSON.stringify({ env: { CLAUDE_CODE_TASK_LIST_ID: listId } }));
    return repo;
}

function createConfigFolderWithTask(listId: string, taskNumber: number): string {
    const configFolder = createFolder();
    mkdirSync(join(configFolder, "tasks", listId), { recursive: true });
    writeFileSync(join(configFolder, "tasks", listId, `${taskNumber}.json`), "{}");
    return configFolder;
}

function assertTaskProofPasses(proof: string, taskNumber: number): void {
    const configFolder = createConfigFolderWithTask("proj", taskNumber);
    const handoffPath = createHandoff([createEntry(proof)]);
    const result = executeCheck(handoffPath, createProjectWithTaskList("proj"), [], configFolder);
    assert.equal(result.status, 0, result.stdout + result.stderr);
}

function assertTaskWithTheWordTaskPasses(): void {
    assertTaskProofPasses("task 172", 172);
}

function assertTaskWithANumberSignPasses(): void {
    assertTaskProofPasses("#671", 671);
}

function assertBareTaskNumberPasses(): void {
    assertTaskProofPasses("188", 188);
}

function assertTaskProofIsReadWithoutCaseAndOuterSpaces(): void {
    assertTaskProofPasses(" Task 12 ", 12);
}

function assertTaskNotInTheListFails(): void {
    const configFolder = createConfigFolderWithTask("proj", 1);
    const handoffPath = createHandoff([createEntry("task 2")]);
    const result = executeCheck(handoffPath, createProjectWithTaskList("proj"), [], configFolder);
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stdout, /not in the task list/);
}

function assertProjectWithoutATaskListUsesTheSessionList(): void {
    const configFolder = createConfigFolderWithTask("abcdef12-0000-0000-0000-000000000000", 3);
    const result = executeCheck(createHandoff([createEntry("task 3")]), createRepo(), [], configFolder);
    assert.equal(result.status, 0, result.stdout + result.stderr);
}

function assertWorktreeUsesTheTaskListOfTheMainFolder(): void {
    // the settings file is only in the main folder
    const repo = createProjectWithTaskList("proj");
    const worktree = join(createFolder(), "tree");
    executeGit(repo, ["worktree", "add", "-q", "-b", "side", worktree]);
    const result = executeCheck(createHandoff([createEntry("task 4")]), worktree, [], createConfigFolderWithTask("proj", 4));
    assert.equal(result.status, 0, result.stdout + result.stderr);
}

function writeTaskListId(folder: string, listId: string): void {
    mkdirSync(join(folder, ".claude"));
    writeFileSync(join(folder, ".claude", "settings.json"), JSON.stringify({ env: { CLAUDE_CODE_TASK_LIST_ID: listId } }));
}

function assertSubmoduleUsesTheTaskListOfTheSuperproject(): void {
    // only the superproject sets a task list
    const repo = createRepoWithSubmodule();
    writeTaskListId(repo, "proj");
    // the handoff root is the submodule
    const handoffPath = createHandoff([createEntry("task 5")]);
    const result = executeCheck(handoffPath, join(repo, "lib"), [], createConfigFolderWithTask("proj", 5));
    assert.equal(result.status, 0, result.stdout + result.stderr);
}

function assertSubmoduleAndSuperprojectWithoutATaskListUseTheSessionList(): void {
    const repo = createRepoWithSubmodule();
    const configFolder = createConfigFolderWithTask("abcdef12-0000-0000-0000-000000000000", 6);
    const result = executeCheck(createHandoff([createEntry("task 6")]), join(repo, "lib"), [], configFolder);
    assert.equal(result.status, 0, result.stdout + result.stderr);
}

function assertSubmoduleKeepsItsOwnTaskList(): void {
    // both folders set a task list, and only the list of the submodule holds the task
    const repo = createRepoWithSubmodule();
    writeTaskListId(repo, "proj");
    writeTaskListId(join(repo, "lib"), "own");
    const handoffPath = createHandoff([createEntry("task 7")]);
    const result = executeCheck(handoffPath, join(repo, "lib"), [], createConfigFolderWithTask("own", 7));
    assert.equal(result.status, 0, result.stdout + result.stderr);
}

function assertFolderOutsideARepositoryUsesTheSessionList(): void {
    const configFolder = createConfigFolderWithTask("abcdef12-0000-0000-0000-000000000000", 8);
    const result = executeCheck(createHandoff([createEntry("task 8")]), createFolder(), [], configFolder);
    assert.equal(result.status, 0, result.stdout + result.stderr);
}

function assertNoneFailsForWork(): void {
    assertProofFails("none", createRepo(), /not allowed for the kind work/, "work");
}

function assertNoneFailsForFinished(): void {
    assertProofFails("none", createRepo(), /not allowed for the kind finished/, "finished");
}

function assertNonePassesForDistraction(): void {
    assertProofPasses("none", createRepo(), "distraction");
}

function assertNonePassesForBlocked(): void {
    assertProofPasses("none", createRepo(), "blocked");
}

function assertNonePassesForDropped(): void {
    assertProofPasses("none", createRepo(), "dropped");
}

function assertNoneIsReadWithoutCase(): void {
    assertProofFails("None", createRepo(), /not allowed for the kind work/, "work");
}

function assertEmptyProofFails(): void {
    assertProofFails("", createRepo(), /the proof is empty/);
}

function assertFileProofIsNotChecked(): void {
    assertProofPasses("no-such-file.ts", createRepo());
}

function assertEmptyJournalPasses(): void {
    const result = executeCheck(createHandoff([]), createRepo());
    assert.equal(result.status, 0, result.stdout + result.stderr);
}

function assertMissingJournalKeyThrows(): void {
    const handoffPath = join(createFolder(), "handoff.json");
    writeFileSync(handoffPath, JSON.stringify({ sessionId: "abc" }));
    const result = executeCheck(handoffPath, createRepo());
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /no journal key/);
}

function readHandoff(handoffPath: string) {
    return JSON.parse(readFileSync(handoffPath, "utf8"));
}

function setProof(handoffPath: string, entryIndex: number, proof: string): void {
    const state = readHandoff(handoffPath);
    state.journal[entryIndex].proof = proof;
    writeFileSync(handoffPath, JSON.stringify(state));
}

// entry 1 is good (a file name), entry 2 is bad ("none" for finished work)
function createHandoffWithOneBadEntry(): string {
    return createHandoff([createEntry("a.ts"), createEntry("none")]);
}

function assertFirstBadRunCountsOneRound(): void {
    const handoffPath = createHandoffWithOneBadEntry();
    const result = executeCheck(handoffPath, createRepo());
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stdout, /journal entry 2 is not good/);
    const state = readHandoff(handoffPath);
    assert.equal(state.proofCorrectionRounds, 1);
    assert.equal(state.journal[1].notVerified, undefined);
}

function assertSecondRunAfterACorrectionPasses(): void {
    const handoffPath = createHandoffWithOneBadEntry();
    const repo = createRepo();
    executeCheck(handoffPath, repo);
    setProof(handoffPath, 1, "b.ts");
    const result = executeCheck(handoffPath, repo);
    assert.equal(result.status, 0, result.stdout + result.stderr);
}

function assertThirdBadRunMarksTheBadEntry(): void {
    const handoffPath = createHandoffWithOneBadEntry();
    const repo = createRepo();
    assert.equal(executeCheck(handoffPath, repo).status, 1);
    assert.equal(executeCheck(handoffPath, repo).status, 1);
    const result = executeCheck(handoffPath, repo);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    const state = readHandoff(handoffPath);
    assert.match(state.journal[1].notVerified, /not allowed for the kind finished/);
    assert.equal(state.journal[0].notVerified, undefined);
}

function assertFinalRunMarksAtOnce(): void {
    const handoffPath = createHandoffWithOneBadEntry();
    const result = executeCheck(handoffPath, createRepo(), ["--final"]);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(readHandoff(handoffPath).journal[1].notVerified, /not allowed/);
}

function assertCorrectedEntryLosesItsMark(): void {
    const handoffPath = createHandoffWithOneBadEntry();
    const repo = createRepo();
    executeCheck(handoffPath, repo, ["--final"]);
    setProof(handoffPath, 1, "b.ts");
    executeCheck(handoffPath, repo);
    assert.equal(readHandoff(handoffPath).journal[1].notVerified, undefined);
}

function assertEntryWithoutAProofKeyFails(): void {
    const handoffPath = createHandoff([{ promptStart: "do it", sentence: "Did a thing.", kind: "work" }]);
    const result = executeCheck(handoffPath, createRepo());
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stdout, /no "proof" key/);
}

function assertProofThatIsANumberFails(): void {
    const handoffPath = createHandoff([{ promptStart: "do it", sentence: "Did a thing.", kind: "work", proof: 172 as unknown as string }]);
    const result = executeCheck(handoffPath, createRepo());
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stdout, /no "proof" key with text/);
}

test("test_proof_that_is_a_number_fails", assertProofThatIsANumberFails);
test("test_entry_without_a_proof_key_fails", assertEntryWithoutAProofKeyFails);
test("test_first_bad_run_counts_one_round", assertFirstBadRunCountsOneRound);
test("test_second_run_after_a_correction_passes", assertSecondRunAfterACorrectionPasses);
test("test_third_bad_run_marks_the_bad_entry", assertThirdBadRunMarksTheBadEntry);
test("test_final_run_marks_at_once", assertFinalRunMarksAtOnce);
test("test_corrected_entry_loses_its_mark", assertCorrectedEntryLosesItsMark);
test("test_task_with_the_word_task_passes", assertTaskWithTheWordTaskPasses);
test("test_task_with_a_number_sign_passes", assertTaskWithANumberSignPasses);
test("test_bare_task_number_passes", assertBareTaskNumberPasses);
test("test_task_proof_is_read_without_case_and_outer_spaces", assertTaskProofIsReadWithoutCaseAndOuterSpaces);
test("test_task_not_in_the_list_fails", assertTaskNotInTheListFails);
test("test_project_without_a_task_list_uses_the_session_list", assertProjectWithoutATaskListUsesTheSessionList);
test("test_worktree_uses_the_task_list_of_the_main_folder", assertWorktreeUsesTheTaskListOfTheMainFolder);
test("test_submodule_uses_the_task_list_of_the_superproject", assertSubmoduleUsesTheTaskListOfTheSuperproject);
test("test_submodule_and_superproject_without_a_task_list_use_the_session_list", assertSubmoduleAndSuperprojectWithoutATaskListUseTheSessionList);
test("test_submodule_keeps_its_own_task_list", assertSubmoduleKeepsItsOwnTaskList);
test("test_folder_outside_a_repository_uses_the_session_list", assertFolderOutsideARepositoryUsesTheSessionList);
test("test_none_fails_for_work", assertNoneFailsForWork);
test("test_none_fails_for_finished", assertNoneFailsForFinished);
test("test_none_passes_for_distraction", assertNonePassesForDistraction);
test("test_none_passes_for_blocked", assertNonePassesForBlocked);
test("test_none_passes_for_dropped", assertNonePassesForDropped);
test("test_none_is_read_without_case", assertNoneIsReadWithoutCase);
test("test_empty_proof_fails", assertEmptyProofFails);
test("test_file_proof_is_not_checked", assertFileProofIsNotChecked);
test("test_empty_journal_passes", assertEmptyJournalPasses);
test("test_missing_journal_key_throws", assertMissingJournalKeyThrows);
test("test_commit_in_the_project_passes", assertCommitInTheProjectPasses);
test("test_commit_only_in_a_submodule_passes", assertCommitOnlyInASubmodulePasses);
test("test_commit_in_a_submodule_of_a_linked_worktree_passes", assertCommitInASubmoduleOfALinkedWorktreePasses);
test("test_missing_commit_fails", assertMissingCommitFails);
test("test_short_hash_of_two_commits_fails", assertShortHashOfTwoCommitsFails);
test("test_hash_of_a_file_object_fails", assertHashOfAFileObjectFails);
test("test_commit_outside_a_repository_fails", assertCommitOutsideARepositoryFails);
test("test_another_git_error_throws", assertAnotherGitErrorThrows);
