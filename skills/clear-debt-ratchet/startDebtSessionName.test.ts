import { test } from "node:test";
import { strict as assert } from "node:assert";
import { launchAndReadSessionNameOfRepo } from "./startDebtSessionTestHelpers.ts";

test("test_launchDebtSession_gives_two_repos_two_session_names", () => {
    // Scenario: two repos have the same folder name.  Step 1: launch for each repo.
    const firstSessionName = launchAndReadSessionNameOfRepo("/one/my.repo");
    const secondSessionName = launchAndReadSessionNameOfRepo("/two/my.repo");
    // Step 2: the session names differ.
    assert.notEqual(firstSessionName, secondSessionName);
});

test("test_launchDebtSession_gives_one_repo_the_same_session_name_each_time", () => {
    // Scenario: one repo launches twice.  Step 1: launch twice.
    const firstSessionName = launchAndReadSessionNameOfRepo("/one/my.repo");
    const secondSessionName = launchAndReadSessionNameOfRepo("/one/my.repo");
    // Step 2: the session names are equal.
    assert.equal(firstSessionName, secondSessionName);
});

test("test_launchDebtSession_session_name_has_no_dot_or_colon", () => {
    // Scenario: the folder name holds a dot and a colon.  Step 1: launch.
    const sessionName = launchAndReadSessionNameOfRepo("/one/my.repo:v2");
    // Step 2: the session name holds neither.
    assert.equal(/[.:]/.test(sessionName), false);
});

test("test_launchDebtSession_session_name_holds_the_folder_name", () => {
    // Scenario: the folder name is myrepo.  Step 1: launch.
    const sessionName = launchAndReadSessionNameOfRepo("/one/myrepo");
    // Step 2: the session name holds the folder name.
    assert.ok(sessionName.includes("myrepo"));
});
