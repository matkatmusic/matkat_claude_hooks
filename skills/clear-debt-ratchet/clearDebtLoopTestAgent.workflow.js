// Part of the loop template: the test agents. writeLoopWorkflow.ts joins the parts.
// const testAgentSchema = buildSchema({ hasProgramFailed: { type: 'boolean' }, programError: text, outcome: { enum: ['recorded', 'complete'] } }, ['hasProgramFailed', 'outcome'])
// The full suite always runs, so the outcome 'complete' is off.
const testAgentSchema = buildSchema({ hasProgramFailed: { type: 'boolean' }, programError: text, outcome: { enum: ['recorded'] } }, ['hasProgramFailed', 'outcome'])
const testFailureLine = 'When a program command still exits with a code that is not 0, set hasProgramFailed to true and programError to the text that it printed. Otherwise set hasProgramFailed to false.'
// The test result goes to the record program as a file, and the program checks each field.
function listRecordLines(kind, recordNumber) {
    const runPath = `${answersFolder}/${recordNumber}.testRun.json`
    return [
        `Then write the result of the test run to the file ${runPath} with the Write tool, as one JSON object with these fields: kind ("${kind}"), hasPassed (true or false), failingTests (a list of objects with the fields file and name), note (text) and startError (text).`,
        'startError: when a test command exits with an error and its log holds no pass line and no fail line, no test ran: give the first line of that log. Give empty text when tests ran.',
        'Then run this command, with a Bash timeout of 600000:',
        // formatProgramCommand(recordNumber, `recordFailingTests.ts" ${formatShellText(runPath)}`),
        // `cd ${formatShellText(repoRoot)} && ${formatProgramCommand(recordNumber, `recordFailingTests.ts" ${formatShellText(runPath)}`)}`,
        // The agent shell can start in another folder, and the answer file goes to the folder where the command runs.
        // A hook blocks cd with &&, and a separate cd call does not carry over: bun --cwd sets the folder in one command.
        // formatProgramCommand(recordNumber, `recordFailingTests.ts" ${formatShellText(runPath)}`).replace('bun ', `bun --cwd=${formatShellText(repoRoot)} `),
        formatProgramCommand(recordNumber, `recordFailingTests.ts" ${formatShellText(runPath)}`),
        'When the program rejects the file, correct the file and run the command again. Then set outcome to recorded.',
        testFailureLine,
    ]
}
// function listSuiteLines(skipWhenComplete, checkNumber, recordNumber) {
//     const skipLines = skipWhenComplete ? ['When the block of the answer file is B_RUN_IS_COMPLETE, set outcome to complete, run nothing more and stop.'] : []
function listSuiteLines(checkNumber, recordNumber) {
    return [
        `Run this command from ${repoRoot}, with a Bash timeout of 600000:`,
        formatProgramCommand(checkNumber, 'checkCodeChange.ts"'),
        'Then open the answer file that it prints.',
        // ...skipLines,
        ...testRunLines,
        'The commands for the changed submodules are the testStepLines of the answer file. Follow each of them and each line of its pythonRunnerLines.',
        ...listRecordLines('suite', recordNumber),
    ]
}
// Gives the answer of a test agent, or null when the run cannot go on.
async function executeTestAgent(label, lines) {
    const output = await executeRunner(lines, { label, phase: 'Test', schema: testAgentSchema, model: 'sonnet', agentType: editorAgentType })
    if (output === null)
        return null
    if (output.hasProgramFailed) {
        report.failedProgram = { name: label, error: output.programError }
        return null
    }
    return output
}
// The next box with what the fix step needs.
async function executeReadRecord(recordNumber, testStepLines) {
    const record = await readAnswer(recordNumber)
    report.failingTests = record.failingTests
    return { ...record, testStepLines }
}
// The code check, the suite and the record follow each other, so one agent runs them.
// async function executeSuiteRun(skipWhenComplete) {
async function executeSuiteRun() {
    const checkNumber = takeCallNumber()
    const recordNumber = takeCallNumber()
    // const run = await executeTestAgent('test-run', listSuiteLines(skipWhenComplete, checkNumber, recordNumber))
    const run = await executeTestAgent('test-run', listSuiteLines(checkNumber, recordNumber))
    if (run === null)
        return null
    const check = await readAnswer(checkNumber)
    pythonRunnerLines = check.pythonRunnerLines ?? []
    report.submodulesWithoutTestCommand = check.submodulesWithoutTestCommand
    // if (run.outcome === 'complete')
    //     return { block: check.block }
    report.hasSuiteRun = true
    return executeReadRecord(recordNumber, check.testStepLines)
}
