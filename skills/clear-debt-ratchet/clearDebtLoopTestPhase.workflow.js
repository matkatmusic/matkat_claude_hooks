// Part of the loop template: the code check and the test phase of clear-debt-ratchet-sketch.mmd.
const testRunLines = [
    `Run the tests of ${repoRoot} one time.`,
    'Run `npm test` in the repo root only when the package.json there has a `test` script.',
    'Also run `npm test` in each folder below the root that meets all conditions: it has its own package.json with a `test` script, it holds changed files, and it is not a git submodule folder.',
    // 'Find the changed files with `git status`. The commands for the changed submodules, when there are some, are at the end of these instructions.',
    'Find the changed files with `git status`. When there are commands for the changed submodules, these instructions give them or say where to read them.',
    'Never run a bare `bun test` with no path: it runs every test file below the folder with Bun, also the files that need another runner and the files of submodules, and shows failures that are not real.',
    'When a hook blocks the test command and gives a monitor command, run the monitor command and read the log.',
    'In note, give the pass count and fail count of EACH test block that the log prints, and the sum. Search the whole log for the count lines with `rg`. Do not read only its end.',
    'hasPassed is true only when each run passes.',
    'When no `test` script exists in the root and in no changed folder: set hasPassed to true, return an empty failingTests, and write in note that the project has no test script.',
    'Report each failing test as two fields. file: the absolute path of its test file. If the runner prints a path relative to the folder where you ran it, join it with that folder. name: the name exactly as the test runner prints it, without the time after the name. Repair nothing.',
]
// executeSuiteRun is in clearDebtLoopTestAgent.workflow.js now.
// // Stores one test run. Gives the next box with what the fix step needs, or null when the run cannot go on.
// async function executeRecord(kind, run, testStepLines) {
//     if (run === null)
//         return null
//     const testRun = { kind, hasPassed: run.hasPassed, failingTests: run.failingTests, note: run.startError || run.note }
//     const record = await executeProgram('program:recordFailingTests', 'Test', `recordFailingTests.ts" ${formatShellText(JSON.stringify(testRun))}`)
//     if (record === null)
//         return null
//     report.failingTests = record.failingTests
//     return { ...record, testStepLines, note: testRun.note }
// }
// async function executeSuiteRun(testStepLines) {
//     const run = await executeRunner([...testRunLines, ...testStepLines], { label: 'test-run', phase: 'Test', schema: testSchema, model: 'sonnet' })
//     return executeRecord('suite', run, testStepLines)
// }
// With no group, a test has no name or no file: the agent runs the whole test step again.
function listRerunLines(record) {
    if (record.groups.length === 0)
        return [...testRunLines, ...record.testStepLines]
    const lines = [`These tests of the project ${repoRoot} failed. Run each of these test files with the test command of the project. Run no other test.`]
    for (const test of record.failingTests)
        lines.push(`- ${test.file}: ${test.name}`)
    lines.push('In failingTests, give only the tests of this list that still fail: file and name, as in the list. hasPassed is true only when none fails.')
    lines.push('When a hook blocks the test command and gives a monitor command, run the monitor command and read the log.')
    return [...lines, ...pythonRunnerLines]
}
// Agents repair the code of the failing tests. With no group, one agent works from the note of the test run.
function executeFailFix(record) {
    if (record.groups.length > 0)
        return executePool(record.groups, executeTestRepairGroup)
    const lines = [`The test suite of ${repoRoot} fails and no test has a name. The test run says:`, record.note, 'Repair the cause.', 'Do not run the full test suite.', ...pythonRunnerLines]
    return executeEditor(lines, 'test-repair:suite', 'Test', 'the failing test suite')
}
async function executeFixAndRerun(record) {
    await executeFailFix(record)
    // A test repair changes code after the suite.
    report.hasSuiteRun = false
    // const run = await executeRunner(listRerunLines(record), { label: 'test-rerun', phase: 'Test', schema: testSchema, model: 'sonnet' })
    // return executeRecord('rerun', run, record.testStepLines)
    const recordNumber = takeCallNumber()
    const run = await executeTestAgent('test-rerun', [...listRerunLines(record), ...listRecordLines('rerun', recordNumber)])
    if (run === null)
        return null
    return executeReadRecord(recordNumber, record.testStepLines)
}
// async function executeCodeCheck() {
//     const check = await executeProgram('program:checkCodeChange', 'Test', 'checkCodeChange.ts"')
//     if (check === null)
//         return null
//     pythonRunnerLines = check.pythonRunnerLines ?? []
//     report.submodulesWithoutTestCommand = check.submodulesWithoutTestCommand
//     return check
// }
// // Once each failing test passes again, the full suite runs with fresh test step lines. The block of this check does not count.
// async function executeSuiteAgain() {
//     const check = await executeCodeCheck()
//     if (check === null)
//         return null
//     return executeSuiteRun(check.testStepLines)
// }
// async function executeTestPhase(testStepLines) {
//     let record = await executeSuiteRun(testStepLines)
//     while (record !== null) {
//         if (record.block === 'B_FIX_CODE_OF_FAILING_TESTS')
//             record = await executeFixAndRerun(record)
//         else if (record.block === 'B_FAILING_TESTS_PASS_AGAIN')
//             record = await executeSuiteAgain()
//         else
//             return record.block
//     }
//     return null
// }
// async function executeExitBox() {
//     const check = await executeCodeCheck()
//     if (check === null)
//         return null
//     if (check.block === 'B_RUN_IS_COMPLETE')
//         return check.block
//     return executeTestPhase(check.testStepLines)
// }
// // Runs the fixes until a box leaves the test phase. Gives that box, or null.
// // The full suite runs again once each failing test passes; the block of that code check does not count.
// async function executeTestPhase(firstRecord) {
//     let record = firstRecord
//     while (record !== null) {
//         if (record.block === 'B_FIX_CODE_OF_FAILING_TESTS')
//             record = await executeFixAndRerun(record)
//         else if (record.block === 'B_FAILING_TESTS_PASS_AGAIN')
//             record = await executeSuiteRun(false)
//         else
//             return record.block
//     }
//     return null
// }
// Fixes and reruns while the box is B_FIX_CODE_OF_FAILING_TESTS. Gives the box that leaves the test phase, or null.
// B_FAILING_TESTS_PASS_AGAIN and B_RETRY_STUCK_ITEMS go to a new debt scan in executeSketchLoop.
async function executeTestPhase(firstRecord) {
    let record = firstRecord
    while (record !== null) {
        if (record.block !== 'B_FIX_CODE_OF_FAILING_TESTS')
            return record.block
        record = await executeFixAndRerun(record)
    }
    return null
}
// // After the exit box: the code check, then the test phase when the code changed.
// async function executeExitBox() {
//     return executeTestPhase(await executeSuiteRun(true))
// }
// After the exit box: the full suite always runs, then the test phase.
async function executeExitBox() {
    return executeTestPhase(await executeSuiteRun())
}
