import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { buildJobValueKey } from "./teamText.ts";

function getTeamValues(): Record<string, string | string[]> {
    const dispatchSettings = JSON.parse(readFileSync(`${import.meta.dirname}/../../dispatcher/dispatch.json`, "utf8"));
    return dispatchSettings.values["claude-tmux-team"];
}

// weak test (1): checks only prompt wording

function getRoleModels(): Record<string, string> {
    return { "Read-Find-orchestrator": "sonnet", "Planner": "sonnet", "PlanReviewer": "opus", "PlanAuditor": "opus", "Build-orchestrator": "opus" };
}

function joinTeamValue(valueKey: string): string {
    const teamValues = getTeamValues();
    return [teamValues[valueKey]].flat().join("\n");
}

function test_assert_teamValues_name_the_five_roles_of_the_drawing() {
    // Scenario: roles use the drawing names. Step: read the director role and role list. Check both.
    const teamValues = getTeamValues();
    assert.equal(teamValues["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_JOB"], "Director");
    assert.equal(teamValues["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_JOBS"], Object.keys(getRoleModels()).join(","));
}
test("test_assert_teamValues_name_the_five_roles_of_the_drawing", test_assert_teamValues_name_the_five_roles_of_the_drawing);

function test_assert_teamValues_have_model_and_prompt_for_each_role() {
    // Scenario: each role has its own model and prompt. Step: check each model and that each prompt exists.
    const teamValues = getTeamValues();
    for (const [role, model] of Object.entries(getRoleModels())) {
        assert.equal(teamValues[buildJobValueKey(role, "MODEL")], model);
        assert.notEqual(teamValues[buildJobValueKey(role, "PROMPT")], undefined);
    }
}
test("test_assert_teamValues_have_model_and_prompt_for_each_role", test_assert_teamValues_have_model_and_prompt_for_each_role);

function test_dispatch_json_gives_the_teamleader_job_the_opus_model() {
    // Scenario: the TeamLeader job has its own opus model. Step: read the job name, check its model value.
    const teamValues = getTeamValues();
    const teamLeaderJob = teamValues["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TEAMLEADER_JOB"] as string;
    assert.equal(teamValues[buildJobValueKey(teamLeaderJob, "MODEL")], "opus");
}
test("test_dispatch_json_gives_the_teamleader_job_the_opus_model", test_dispatch_json_gives_the_teamleader_job_the_opus_model);

// function test_assert_teamValues_have_no_keys_of_the_old_job_names() {
//     // Scenario: the old job names are gone. Step: collect keys with an old job name. Expect none.
//     const teamValues = getTeamValues();
//     const oldJobNamePattern = /READERS|VERIFIER|ADVERSARY|(^|_)BUILDER_(MODEL|PROMPT)/;
//     const oldKeys: string[] = [];
//     for (const valueKey of Object.keys(teamValues)) {
//         const holdsOldJobName = oldJobNamePattern.test(valueKey);
//         if (holdsOldJobName)
//             oldKeys.push(valueKey);
//     }
//     assert.deepEqual(oldKeys, []);
// }
// test("test_assert_teamValues_have_no_keys_of_the_old_job_names", test_assert_teamValues_have_no_keys_of_the_old_job_names);

function test_assert_teamValues_have_team_and_round_limits() {
    // Scenario: the Director text uses two limits. Step: check team limit 2 and round limit 3.
    const teamValues = getTeamValues();
    assert.equal(teamValues["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_MAX_TEAMS"], "2");
    assert.equal(teamValues["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_MAX_REVIEW_ROUNDS"], "3");
}
test("test_assert_teamValues_have_team_and_round_limits", test_assert_teamValues_have_team_and_round_limits);

function test_assert_teamValues_hold_one_line_in_each_string() {
    // Scenario: each string holds one line. Step: collect strings with a line break. Expect none.
    const teamValues = getTeamValues();
    const stringsWithLineBreak: string[] = [];
    for (const value of Object.values(teamValues)) {
        for (const line of [value].flat()) {
            const holdsLineBreak = line.includes("\n");
            if (holdsLineBreak)
                stringsWithLineBreak.push(line);
        }
    }
    assert.deepEqual(stringsWithLineBreak, []);
}
test("test_assert_teamValues_hold_one_line_in_each_string", test_assert_teamValues_hold_one_line_in_each_string);

// function test_assert_worktree_values_are_set() {
//     // Scenario: the worktree folder and the setup command come from values.  Step: read both values. Check the text.
//     const teamValues = getTeamValues();
//     assert.equal(teamValues["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_WORKTREE_DIRECTORY"], ".claude/worktrees");
//     assert.equal(joinTeamValue("CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_WORKTREE_SETUP_COMMANDS"), "git submodule update --init --recursive");
//     assert.equal(teamValues["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TEAMLEADER_JOB"], "TeamLeader");
// }
// test("test_assert_worktree_values_are_set", test_assert_worktree_values_are_set);

function test_assert_teamValues_set_the_window_layout() {
    // Scenario: team window panes sit side by side. Step: check the layout name. HELPER_WINDOWS replaces PANES_PER_WINDOW.
    const teamValues = getTeamValues();
    assert.equal(teamValues["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_WINDOW_LAYOUT"], "even-horizontal");
}
test("test_assert_teamValues_set_the_window_layout", test_assert_teamValues_set_the_window_layout);

function test_assert_teamValues_put_each_helper_role_in_one_window() {
    // Scenario: each string is one window with one role. Step 1: check one window per role, no comma.
    const teamValues = getTeamValues();
    const helperWindows = [teamValues["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_HELPER_WINDOWS"]].flat();
    // One chat for each window replaces the two window groups.
    assert.equal(helperWindows.length, String(teamValues["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_JOBS"]).split(",").length);
    for (const helperWindow of helperWindows) {
        assert.equal(helperWindow.includes(","), false, helperWindow);
    }
    // Step 2: join the windows in order. The role names must equal the job list.
    assert.deepEqual(helperWindows.join(",").split(","), String(teamValues["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_JOBS"]).split(","));
}
test("test_assert_teamValues_put_each_helper_role_in_one_window", test_assert_teamValues_put_each_helper_role_in_one_window);

function test_assert_teamValues_have_no_angle_brackets() {
    // Scenario: a shell hook blocks commands with < or >. Step: collect team values holding them. Expect none.
    const teamValues = getTeamValues();
    const angleBracketPattern = /[<>]/;
    const valueKeysWithAngleBrackets: string[] = [];
    for (const [valueKey, value] of Object.entries(teamValues)) {
        const valueText = [value].flat().join("\n");
        const holdsAngleBracket = angleBracketPattern.test(valueText);
        if (holdsAngleBracket)
            valueKeysWithAngleBrackets.push(valueKey);
    }
    assert.deepEqual(valueKeysWithAngleBrackets, []);
}
test("test_assert_teamValues_have_no_angle_brackets", test_assert_teamValues_have_no_angle_brackets);

// function test_assert_teamValues_handoff_command_tells_no_session_id() {
//     // Scenario: the handoff command tells no session id. Step: check it has no session id field.
//     const handoffCommand = joinTeamValue("CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_HANDOFF_COMMAND");
//     assert.equal(handoffCommand.includes("{sessionId}"), false);
// }
// test("test_assert_teamValues_handoff_command_tells_no_session_id", test_assert_teamValues_handoff_command_tells_no_session_id);
