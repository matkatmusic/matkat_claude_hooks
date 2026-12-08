import { test } from "node:test";
import { strict as assert } from "node:assert";
import { getNewChatDirectory } from "./swapChatSteps.ts";
import type { SwapRequest } from "./swapChatSteps.ts";

function buildDirectoryRequest(job: string, worktreePath: string | undefined): SwapRequest {
    return { job, directorJob: "Director", team: { teamName: "feature X", workDirectory: "/work", worktreePath, chats: [] } } as unknown as SwapRequest;
}

function assertNewChatDirectoryWithoutWorktreeIsWorkDirectory() {
    // Scenario: the team has no worktree.  Step: get the directory for planner. Check the work directory.
    assert.equal(getNewChatDirectory(buildDirectoryRequest("planner", undefined)), "/work");
}
test("test_getNewChatDirectory_without_worktree_is_work_directory", assertNewChatDirectoryWithoutWorktreeIsWorkDirectory);

function assertNewChatDirectoryOfWorkerIsWorktree() {
    // Scenario: the team has a worktree.  Step: get the directory for planner. Check the worktree.
    assert.equal(getNewChatDirectory(buildDirectoryRequest("planner", "/worktree")), "/worktree");
}
test("test_getNewChatDirectory_of_worker_is_worktree", assertNewChatDirectoryOfWorkerIsWorktree);

function assertNewChatDirectoryOfDirectorIsWorkDirectory() {
    // Scenario: the Director stays out of the worktree.  Step: get the directory for Director. Check the work directory.
    assert.equal(getNewChatDirectory(buildDirectoryRequest("Director", "/worktree")), "/work");
}
test("test_getNewChatDirectory_of_director_is_work_directory", assertNewChatDirectoryOfDirectorIsWorkDirectory);
