/* Out of use: the loop is now clearDebtLoop.workflow.js.
import { formatProgramCommand } from "./formatProgramCommand.ts";
import type { SkillBodySettings } from "./skillBodySteps.ts";

function formatTestRepairPart(settings: SkillBodySettings): string {
    return `Else use one helper for each failing test. Do not run more than ${settings.maxHelpers} helpers at the same time. Give each helper this job:
- Check that the test is correct.
- If the test is not correct, repair the test.
- If the test is correct, repair the code that the test uses.
- Do not run the full test suite.
- Do not commit and do not stage.

When all helpers end, go to step 1. The repairs can add style debt.`;
}

export function formatTestStep(settings: SkillBodySettings): string {
    return `Run the full test suite one time.
If all tests pass, go to step 6.
If a test fails, run this command with the name of each failing test. Put each name in quotes.
\`\`\`bash
${formatProgramCommand("recordFailingTests.ts")} '{"kind":"suite","hasPassed":false,"failingTests":[{"file":"<test file>","name":"<test name>"}],"note":""}'
\`\`\`
If \`isSameAsLastRun\` is true, the helpers cannot repair these tests. Go to step 6.
${formatTestRepairPart(settings)}`;
}

export function formatLastStep(): string {
    return `Run:
\`\`\`bash
${formatProgramCommand("checkLap.ts")} --last
\`\`\`
If \`repairJobs\` is not empty, use one helper for each repair job as in step 4. Then run the same command again. If a problem is still there after 2 repair rounds, stop and tell the user the problem. Do not start a new lap.
Tell the user these items:
- The last \`total\`.
- The \`lapCount\`.
- The \`reason\` of a \`stop\` or a \`limit\`.
- Each file of \`filesWithDebt\`.
- Each failing test that is left.

For \`limit\`, tell the user that no full test run was made.`;
}
*/
