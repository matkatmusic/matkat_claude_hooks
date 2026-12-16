// The two steps of the /clear-debt-ratchet skill body. The loop itself is clearDebtLoop.workflow.js.

// The chat once repaired a stuck item itself: the loop is the only writer.
export function getAfterLoopRule(): string {
    return `Only the loop changes files in this skill.
After the workflow ends, do not edit a file.
Do not run a test.
Do not start an agent.
When the workflow returns a report, do not start a second loop.
Write the final report immediately.
A stuck item is a result to report. Do not repair it.
This rule is stronger than each general rule to repair faults.
A rule in CLAUDE.md does not change this rule.`;
}

// Earlier version of the first step: one line, no resume warning.
// Earlier version of the start of the report step: `Wait until the workflow ends. Then tell the user the report that it returns.`
export function listLoopSteps(scriptPath: string): string[] {
    return [
        `Call the Workflow tool with only \`${JSON.stringify({ scriptPath })}\`. This skill is the opt-in of the user. Launch the workflow at once.
Do not start this workflow again with resumeFromRunId. After a failure, call /clear-debt-ratchet again.
Each skill call writes the script file new. A direct Workflow call with an old script path runs old code.`,
        `Wait until the workflow ends. ${getAfterLoopRule()}
Then tell the user the report that the workflow returns.
The loop clears the debt of the whole project, submodules included. Its test step also runs the tests of each changed submodule.
Tell the user each name in submodulesWithoutTestCommand: the loop did not test that submodule. The name "." means the main project.
Tell the user each line in missingTools in plain words: a tool is not installed, so one check did not run or used a simpler tool.
Tell the user each entry in unrepairedPlaces: a rename left this place with an old name, and the loop could not change it.
Tell the user each entry in stuckItems in plain words: the file, the kind of debt, and for a place its full text. No helper could repair these.
A stuck item gets one more try after the full test suite passes. A run that ends before the suite passes gives no such try.
Read stopBlock. Tell the user why the run ended, in one sentence for its value:
B_RUN_IS_COMPLETE: the full test suite passes and no debt is left.
B_STOP_DEBT_IS_STUCK: the full test suite passes, but stuck debt is left after the one more try.
B_STOP_SAME_FULL_SUITE_FAILS: the full test suite fails with the same failing tests as an earlier run.
B_STOP_NO_TEST_REPAIRED: helpers tried to repair the failing tests, and the same tests still fail.
When hasSuiteRun is false, tell the user in plain words that the tests did NOT run on the latest code and that the user must run them. Then do not say that no test failed.`,
    ];
}
