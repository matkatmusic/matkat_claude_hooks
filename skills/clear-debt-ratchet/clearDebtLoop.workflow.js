export const meta = {
    name: 'clear-debt-loop',
    description: 'Clear the style debt of the repo in laps, then run the full test suite',
    phases: [{ title: 'Lap' }, { title: 'Split', model: 'sonnet' }, { title: 'Rename', model: 'sonnet' }, { title: 'Check' }, { title: 'Test', model: 'sonnet' }],
}
// This file is a template. writeLoopWorkflow.ts joins it with the Rename and Steps parts and fills each placeholder.
// The loop is debt-clearing-loop.mmd. The programs hold the decisions, this script only routes.
const maxHelpers = __MAX_HELPERS__
const filesPerAgent = __FILES_PER_AGENT__
const skillFolder = __SKILL_FOLDER__
const repoRoot = __REPO_ROOT__
const maxLapCount = __MAX_LAP_COUNT__
const commitRule = 'Do not commit and do not stage.'
const report = { total: null, lapCount: null, action: null, reason: null, filesWithDebt: [], failingTestsOfLastTestRun: [], testNote: null, leftForYou: [], filesWithoutReport: [], failedRenames: [], openProblems: [], hasNoTestRun: true, deadAgent: null }

function buildSchema(properties, required) {
    return { type: 'object', properties, required }
}
const text = { type: 'string' }
const number = { type: 'number' }
const textList = { type: 'array', items: text }
const renameList = { type: 'array', items: buildSchema({ path: text, functionName: text }, ['path', 'functionName']) }
const lapSchema = buildSchema({ action: { enum: ['done', 'stop', 'limit', 'split', 'rename', 'values', 'fix'] }, total: number, leftForYou: textList, reason: text, filesWithDebt: { type: 'array' }, lapCount: number, splitFiles: textList, maxFileLines: number, renames: renameList, valueScriptPath: text, fixScriptPath: text }, ['action', 'total', 'leftForYou'])
const checkSchema = buildSchema({ repairJobs: { type: 'array', items: buildSchema({ filePath: text, problems: textList }, ['filePath', 'problems']) } }, ['repairJobs'])
const failedRenameList = { type: 'array', items: buildSchema({ path: text, functionName: text, error: text }, ['path', 'functionName', 'error']) }
const renameRunSchema = buildSchema({ failedRenames: failedRenameList }, ['failedRenames'])
const nameSchema = buildSchema({ newName: text }, ['newName'])
// const testSchema = buildSchema({ hasPassed: { type: 'boolean' }, failingTests: textList, note: text }, ['hasPassed', 'failingTests'])
// const recordSchema = buildSchema({ isSameAsLastRun: { type: 'boolean' }, failingTests: textList }, ['isSameAsLastRun', 'failingTests'])
const failingTestList = { type: 'array', items: buildSchema({ file: text, name: text }, ['file', 'name']) }
const testRepairBatches = { type: 'array', items: { type: 'array', items: buildSchema({ sourcePath: text, testNames: textList, fileSet: textList }, ['sourcePath', 'testNames', 'fileSet']) } }
const testSchema = buildSchema({ hasPassed: { type: 'boolean' }, failingTests: failingTestList, note: text }, ['hasPassed', 'failingTests'])
const recordSchema = buildSchema({ isSameAsLastRun: { type: 'boolean' }, failingTests: textList, batches: testRepairBatches }, ['isSameAsLastRun', 'failingTests', 'batches'])

function formatShellText(value) {
    return `'${value.replaceAll("'", "'\\''")}'`
}
// A dead runner gives null: the caller then ends the workflow.
async function executeRunner(lines, options) {
    const output = await agent(lines.join('\n'), options)
    if (output === null)
        report.deadAgent = options.label
    return output
}
function executeProgram(label, phaseTitle, commandEnd, schema) {
    const lines = [`Run this command from ${repoRoot}, with a Bash timeout of 600000. Return its JSON output. Do nothing else.`, `bun "${skillFolder}/${commandEnd}`]
    return executeRunner(lines, { label, phase: phaseTitle, schema, model: 'sonnet', effort: 'low' })
}
async function executePool(jobs, executeJob) {
    let nextIndex = 0
    async function executeWorker() {
        while (nextIndex < jobs.length) {
            const job = jobs[nextIndex]
            // No await between these two lines, so two workers never take the same job.
            nextIndex = nextIndex + 1
            await executeJob(job)
        }
    }
    const workers = []
    for (let i = 0; i < maxHelpers; i++)
        workers.push(executeWorker)
    await parallel(workers)
}
async function executeEditor(lines, label, phaseTitle, subject) {
    const result = await agent([...lines, commitRule].join('\n'), { label, phase: phaseTitle, model: 'sonnet' })
    if (result === null)
        report.filesWithoutReport.push(subject)
}
function executeSplitJob(maxFileLines, path) {
    const lines = [`Split the file ${path} into files that each have fewer than ${maxFileLines} lines.`, 'Update every import of the moved code. Find the imports with `rg`.', 'Move or split the tests so that each new file has a test file.', 'Do not run tests.']
    return executeEditor(lines, `split:${path}`, 'Split', path)
}
function executeRepairJob(job) {
    const lines = [`Repair these problems of ${job.filePath}:`, ...job.problems, 'Edit only that file.', 'Do not run tests.']
    return executeEditor(lines, `repair:${job.filePath}`, 'Check', job.filePath)
}
// function executeTestRepairJob(testName) {
//     const lines = [`This test of the project ${repoRoot} fails: ${testName}`, 'Check that the test is correctly written. If it is not, repair the test. Else repair the code that the test uses.', 'Do not run the full test suite.']
//     return executeEditor(lines, `test-repair:${testName}`, 'Test', testName)
// }
// A job is one test file with its failing tests and its file list: the test file and the files that it imports.
function executeTestRepairJob(job) {
    const lines = [`These tests of the project ${repoRoot} fail. They are all in the test file ${job.sourcePath}:`]
    for (const testName of job.testNames)
        lines.push(`- ${testName}`)
    lines.push('Check that each test is correctly written. If it is not, repair the test. Else repair the code that the test uses.', 'Edit only these files:')
    for (const filePath of job.fileSet)
        lines.push(`- ${filePath}`)
    lines.push('If the repair needs another file, do not edit it. Name that file in your report.', 'Do not run the full test suite.')
    return executeEditor(lines, `test-repair:${job.sourcePath}`, 'Test', job.sourcePath)
}
