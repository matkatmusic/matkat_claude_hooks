// The two steps of the /clear-debt-ratchet skill body. The loop itself is clearDebtLoop.workflow.js.
export function listLoopSteps(scriptPath: string): string[] {
    return [
        // Earlier version of the first step: one line, no resume warning.
        `Call the Workflow tool with only \`${JSON.stringify({ scriptPath })}\`. This skill is the opt-in of the user. Launch the workflow at once.
Do not start this workflow again with resumeFromRunId. After a failure, call /clear-debt-ratchet again.
Each skill call writes the script file new. A direct Workflow call with an old script path runs old code.`,
        // `Wait until the workflow ends. Then tell the user the report that it returns.`,
        `Wait until the workflow ends. Then tell the user the report that it returns.
The loop clears the debt of the whole project, submodules included. Its test step also runs the tests of each changed submodule.
Tell the user each name in submodulesWithoutTestCommand: the loop did not test that submodule. The name "." means the main project.
Tell the user each line in missingTools in plain words: a tool is not installed, so one check did not run or used a simpler tool.
Tell the user each entry in unrepairedPlaces: a rename left this place with an old name, and the loop could not change it.
Tell the user each entry in stuckItems in plain words: the file, the kind of debt, and for a place its full text. No helper could repair these.
When hasSuiteRun is false, tell the user in plain words that the tests did NOT run on the latest code and that the user must run them. Then do not say that no test failed.`,
    ];
}
