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
const report = { total: null, lapCount: null, action: null, reason: null, filesWithDebt: [], failingTestsOfLastTestRun: [], testNote: null, leftForYou: [], filesWithoutReport: [], failedRenames: [], openProblems: [], hasNoTestRun: true, deadAgent: null, failedProgram: null }

function buildSchema(properties, required) {
    return { type: 'object', properties, required }
}
const text = { type: 'string' }
const number = { type: 'number' }
const textList = { type: 'array', items: text }
const renameList = { type: 'array', items: buildSchema({ path: text, functionName: text }, ['path', 'functionName']) }
const fileNameGroupList = { type: 'array', items: buildSchema({ newPaths: textList, listedPaths: textList }, ['newPaths', 'listedPaths']) }
const fileNamePickSchema = buildSchema({ picks: { type: 'array', items: buildSchema({ path: text, newStem: text }, ['path', 'newStem']) } }, ['picks'])
const applyPicksSchema = buildSchema({ leftForYou: textList }, ['leftForYou'])
// const lapSchema = buildSchema({ action: { enum: ['done', 'stop', 'limit', 'split', 'rename', 'values', 'fix'] }, total: number,
const lapSchema = buildSchema({ action: { enum: ['done', 'stop', 'limit', 'split', 'rename', 'values', 'fix', 'nameFiles'] }, fileNameGroups: fileNameGroupList, total: number, leftForYou: textList, reason: text, filesWithDebt: { type: 'array' }, lapCount: number, splitFiles: textList, maxFileLines: number, renames: renameList, valueScriptPath: text, fixScriptPath: text }, ['action', 'total', 'leftForYou'])
const checkSchema = buildSchema({ repairJobs: { type: 'array', items: buildSchema({ filePath: text, problems: textList }, ['filePath', 'problems']) } }, ['repairJobs'])
const failedRenameList = { type: 'array', items: buildSchema({ path: text, functionName: text, error: text }, ['path', 'functionName', 'error']) }
const renameRunSchema = buildSchema({ failedRenames: failedRenameList }, ['failedRenames'])
const nameSchema = buildSchema({ newName: text }, ['newName'])
// const testSchema = buildSchema({ hasPassed: { type: 'boolean' }, failingTests: textList, note: text }, ['hasPassed', 'failingTests'])
// const recordSchema = buildSchema({ isSameAsLastRun: { type: 'boolean' }, failingTests: textList }, ['isSameAsLastRun', 'failingTests'])
const failingTestList = { type: 'array', items: buildSchema({ file: text, name: text }, ['file', 'name']) }
const testRepairBatches = { type: 'array', items: { type: 'array', items: buildSchema({ sourcePath: text, testNames: textList, fileSet: textList }, ['sourcePath', 'testNames', 'fileSet']) } }
const testSchema = buildSchema({ hasPassed: { type: 'boolean' }, failingTests: failingTestList, note: text }, ['hasPassed', 'failingTests'])
// A chunk is the test files of one agent: their jobs and the union of their file lists. The chunks of a group run in order.
const testRepairJob = buildSchema({ sourcePath: text, testNames: textList, fileSet: textList }, ['sourcePath', 'testNames', 'fileSet'])
const testRepairGroups = { type: 'array', items: { type: 'array', items: buildSchema({ jobs: { type: 'array', items: testRepairJob }, fileSet: textList }, ['jobs', 'fileSet']) } }
// const recordSchema = buildSchema({ isSameAsLastRun: { type: 'boolean' }, failingTests: textList, batches: testRepairBatches }, ['isSameAsLastRun', 'failingTests', 'batches'])
const recordSchema = buildSchema({ isSameAsLastRun: { type: 'boolean' }, failingTests: textList, groups: testRepairGroups }, ['isSameAsLastRun', 'failingTests', 'groups'])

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
// The runner reports a failed program in two extra fields, so it never invents a result.
function buildProgramSchema(schema) {
    return buildSchema({ ...schema.properties, hasProgramFailed: { type: 'boolean' }, programError: text }, [...schema.required, 'hasProgramFailed'])
}
// A failed program gives null, like a dead runner: the caller then ends the workflow.
async function executeProgram(label, phaseTitle, commandEnd, schema) {
    const lines = [
        `Run this command from ${repoRoot}, with a Bash timeout of 600000. Return its JSON output. Do nothing else.`,
        `bun "${skillFolder}/${commandEnd}`,
        'When the command exits with code 0 and prints JSON, set hasProgramFailed to false. Warnings on stderr are not a failure.',
        'When the command exits with a code that is not 0, or prints no JSON, set hasProgramFailed to true. Set programError to the text that the command printed. Fill each other field with an empty value. Never write your own result.',
    ]
    const output = await executeRunner(lines, { label, phase: phaseTitle, schema: buildProgramSchema(schema), model: 'sonnet', effort: 'low' })
    if (output === null)
        return null
    if (output.hasProgramFailed) {
        report.failedProgram = { name: label, error: output.programError }
        return null
    }
    return output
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
    if (result === null) {
        // The subject is a path, or a list of paths for a chunk of test files.
        if (Array.isArray(subject))
            report.filesWithoutReport.push(...subject)
        else
            report.filesWithoutReport.push(subject)
    }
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
// A chunk is some test files with their failing tests, and the union of their file lists: each test file and the files that it imports.
function executeTestRepairChunk(chunk) {
    const lines = [`These tests of the project ${repoRoot} fail. Each test file is listed with its failing tests:`]
    const sourcePaths = []
    for (const job of chunk.jobs) {
        sourcePaths.push(job.sourcePath)
        lines.push(`Test file ${job.sourcePath}:`)
        for (const testName of job.testNames)
            lines.push(`- ${testName}`)
    }
    lines.push('Check that each test is correctly written. If it is not, repair the test. Else repair the code that the test uses.', 'Edit only these files:')
    for (const filePath of chunk.fileSet)
        lines.push(`- ${filePath}`)
    lines.push('If the repair needs another file, do not edit it. Name that file in your report.', 'Do not run the full test suite.')
    return executeEditor(lines, `test-repair:${sourcePaths[0]}`, 'Test', sourcePaths)
}
// The chunks of one group share files, so they run one after the other.
async function executeTestRepairGroup(chunks) {
    for (const chunk of chunks)
        await executeTestRepairChunk(chunk)
}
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
