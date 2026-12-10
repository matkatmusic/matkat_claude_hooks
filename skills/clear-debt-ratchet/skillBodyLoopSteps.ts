// The two steps of the /clear-debt-ratchet skill body. The loop itself is clearDebtLoop.workflow.js.
export function listLoopSteps(scriptPath: string): string[] {
    return [
        // `Call the Workflow tool with only \`${JSON.stringify({ scriptPath })}\`. This skill is the opt-in of the user. Launch the workflow at once.`,
        `Call the Workflow tool with only \`${JSON.stringify({ scriptPath })}\`. This skill is the opt-in of the user. Launch the workflow at once.
Do not start this workflow again with resumeFromRunId. After a failure, call /clear-debt-ratchet again.
Each skill call writes the script file new. A direct Workflow call with an old script path runs old code.`,
        `Wait until the workflow ends. Then tell the user the report that it returns.`,
    ];
}
