export const meta = {
    name: 'clear-debt-loop',
    description: 'Clear the style debt of the whole project, submodules included, in laps. Then run the full test suite and the tests of the changed submodules',
    phases: [{ title: 'Lap' }, { title: 'Split', model: 'sonnet' }, { title: 'Rename', model: 'sonnet' }, { title: 'Check' }, { title: 'Test', model: 'sonnet' }],
}
// This file is a template. writeLoopWorkflow.ts joins it with the Rename and Steps parts and fills each placeholder.
// The loop is debt-clearing-loop.mmd. The programs hold the decisions, this script only routes.
const maxHelpers = __MAX_HELPERS__
const filesPerAgent = __FILES_PER_AGENT__
// The phase word of a phase command, or '' for all phases.
const onlyPhase = __ONLY_PHASE__
const skillFolder = __SKILL_FOLDER__
const repoRoot = __REPO_ROOT__
// const maxLapCount: turned off, the sketch has no lap limit.
const commitRule = 'Do not commit and do not stage.'
// A test repair can fix a wrong check, so these rules say nothing about what a test checks.
const testKeepRule = [
    'Do not turn a test off. Do not turn a commented-out test on. Do not remove a test.',
    'When you remove a describe block, put its name and one space at the start of each test name in it.',
    'When a removed test class gives two tests one name, stop and report it as left for you.',
    'When you cannot do your task and obey these rules, stop. Write this one line in your report: left for you: <file>: <reason>',
].join('\n')
// A script cannot write files: the next lap check puts these lines in the report file.
let helperLines = []
// The Python test runner lines of the latest lap. startLap.ts gives them.
let pythonRunnerLines = []
function logLeftForYou(report) {
    for (const line of String(report).split('\n'))
        if (line.startsWith('left for you:')) {
            log(line)
            helperLines.push(line)
        }
}
function formatCheckCommand(commandEnd) {
    const lines = helperLines
    helperLines = []
    return lines.length === 0 ? commandEnd : `${commandEnd} ${formatShellText(JSON.stringify(lines))}`
}
async function executeHelperWorkflow(scriptPath) {
    const result = await workflow({ scriptPath })
    helperLines.push(...result.leftForYouLines)
    return result
}
const answersFolder = __ANSWERS_FOLDER__
// const leftForYouPath = __LEFT_FOR_YOU_PATH__
let programCallCount = 0
// const report = { total: null, lapCount: null, action: null, reason: null, filesWithDebt: [], failingTestsOfLastTestRun: [], testNote: null, leftForYou: [], filesWithoutReport: [], failedRenames: [], openProblems: [], hasNoTestRun: true, deadAgent: null, failedProgram: null }
// const report = { total: null, lapCount: null, action: null, reason: null, filesWithDebtCount: 0, debtLogPath: null, failingTestsOfLastTestRun: [], testNote: null, leftForYouCount: 0, leftForYouPath, filesWithoutReport: [], failedRenames: [], openProblemsCount: 0, openProblemsPath: null, typeErrorsBeforeRunCount: null, hasNoTestRun: true, deadAgent: null, failedProgram: null, submodulesWithoutTestCommand: [] }
const report = { stopBlock: null, reason: null, lapCount: 0, debtCounts: {}, changedFilesCount: 0, changedFilesPath: null, remainingDebtPath: null, lostTests: [], missingTools: [], failingTests: [], filesWithoutReport: [], failedRenames: [], deadAgent: null, failedProgram: null, submodulesWithoutTestCommand: [] }

function buildSchema(properties, required) {
    return { type: 'object', properties, required }
}
const text = { type: 'string' }
// const number = { type: 'number' }
// const textList = { type: 'array', items: text }
// A program answer comes from its answer file, so the schemas of the program answers are out of use.
// const renameList = { type: 'array', items: buildSchema({ path: text, functionName: text }, ['path', 'functionName']) }
// const fileNameGroupList = { type: 'array', items: buildSchema({ newPaths: textList, listedPaths: textList }, ['newPaths', 'listedPaths']) }
const fileNamePickSchema = buildSchema({ picks: { type: 'array', items: buildSchema({ path: text, newStem: text }, ['path', 'newStem']) } }, ['picks'])
// const applyPicksSchema = buildSchema({ leftForYou: textList }, ['leftForYou'])
// const lapSchema = buildSchema({ action: { enum: ['done', 'stop', 'limit', 'split', 'rename', 'values', 'fix'] }, total: number,
// const lapSchema = buildSchema({ action: { enum: ['done', 'stop', 'limit', 'split', 'rename', 'values', 'fix', 'nameFiles'] }, fileNameGroups: fileNameGroupList, total: number, leftForYou: textList, reason: text, filesWithDebt: { type: 'array' }, lapCount: number, splitFiles: textList, maxFileLines: number, renames: renameList, valueScriptPath: text, fixScriptPath: text }, ['action', 'total', 'leftForYou'])
// const checkSchema = buildSchema({ repairJobs: { type: 'array', items: buildSchema({ filePath: text, problems: textList }, ['filePath', 'problems']) } }, ['repairJobs'])
const failedRenameList = { type: 'array', items: buildSchema({ path: text, functionName: text, error: text }, ['path', 'functionName', 'error']) }
// const renameRunSchema = buildSchema({ failedRenames: failedRenameList }, ['failedRenames'])
const renameRunSchema = buildSchema({ failedRenames: failedRenameList, leftLines: { type: 'array', items: text } }, ['failedRenames'])
const nameSchema = buildSchema({ newName: text }, ['newName'])
// const testSchema = buildSchema({ hasPassed: { type: 'boolean' }, failingTests: textList, note: text }, ['hasPassed', 'failingTests'])
// const recordSchema = buildSchema({ isSameAsLastRun: { type: 'boolean' }, failingTests: textList }, ['isSameAsLastRun', 'failingTests'])
const failingTestList = { type: 'array', items: buildSchema({ file: text, name: text }, ['file', 'name']) }
// const testRepairBatches = { type: 'array', items: { type: 'array', items: buildSchema({ sourcePath: text, testNames: textList, fileSet: textList }, ['sourcePath', 'testNames', 'fileSet']) } }
// const testSchema = buildSchema({ hasPassed: { type: 'boolean' }, failingTests: failingTestList, note: text }, ['hasPassed', 'failingTests'])
const startError = { type: 'string', description: 'When a test command exits with an error and its log holds no pass line and no fail line, no test ran: give the first line of that log. Give empty text when tests ran.' }
const testSchema = buildSchema({ hasPassed: { type: 'boolean' }, failingTests: failingTestList, note: text, startError }, ['hasPassed', 'failingTests', 'startError'])
// A chunk is the test files of one agent: their jobs and the union of their file lists. The chunks of a group run in order.
// const testRepairJob = buildSchema({ sourcePath: text, testNames: textList, fileSet: textList }, ['sourcePath', 'testNames', 'fileSet'])
// const testRepairGroups = { type: 'array', items: { type: 'array', items: buildSchema({ jobs: { type: 'array', items: testRepairJob }, fileSet: textList }, ['jobs', 'fileSet']) } }
// const recordSchema = buildSchema({ isSameAsLastRun: { type: 'boolean' }, failingTests: textList, batches: testRepairBatches }, ['isSameAsLastRun', 'failingTests', 'batches'])
// const recordSchema = buildSchema({ isSameAsLastRun: { type: 'boolean' }, failingTests: textList, groups: testRepairGroups }, ['isSameAsLastRun', 'failingTests', 'groups'])
const programSchema = buildSchema({ hasProgramFailed: { type: 'boolean' }, programError: text }, ['hasProgramFailed'])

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
// The runner only starts the program. The answer comes from the answer file: a long answer does not pass through a runner.
// A failed program gives null, like a dead runner: the caller then ends the workflow.
async function executeProgram(label, phaseTitle, commandEnd) {
    // Taken before the first await, so two calls never share a number.
    programCallCount = programCallCount + 1
    const callNumber = programCallCount
    const lines = [
        `Run this command from ${repoRoot}, with a Bash timeout of 600000. Run it one time only. Do not open the answer file. Do nothing else.`,
        `bun "${skillFolder}/runProgramOnce.ts" ${callNumber} "${skillFolder}/${commandEnd}`,
        'When the command exits with code 0, set hasProgramFailed to false. Warnings on stderr are not a failure.',
        'When the command exits with a code that is not 0, set hasProgramFailed to true. Set programError to the text that the command printed.',
    ]
    const output = await executeRunner(lines, { label, phase: phaseTitle, schema: programSchema, model: 'sonnet', effort: 'low' })
    if (output === null)
        return null
    if (output.hasProgramFailed) {
        report.failedProgram = { name: label, error: output.programError }
        return null
    }
    return workflow({ scriptPath: `${answersFolder}/${callNumber}.workflow.js` })
}
// A false end means: old answer files can stay, so no program of the loop runs.
async function executeClearAnswers() {
    const label = 'program:clearAnswers'
    const lines = [
        `Run this command from ${repoRoot}. Do nothing else.`,
        `bun "${skillFolder}/removeProgramAnswers.ts"`,
        'When the command exits with code 0, set hasProgramFailed to false. Warnings on stderr are not a failure.',
        'When the command exits with a code that is not 0, set hasProgramFailed to true. Set programError to the text that the command printed.',
    ]
    const output = await executeRunner(lines, { label, phase: 'Lap', schema: programSchema, model: 'sonnet', effort: 'low' })
    if (output === null)
        return false
    if (output.hasProgramFailed) {
        report.failedProgram = { name: label, error: output.programError }
        return false
    }
    return true
}
// // The first startLap runs eslint --fix, which can add type errors: the baseline is older than that.
// async function executeTypeBaseline() {
//     const baseline = await executeProgram('program:recordTypeBaseline', 'Lap', 'recordTypeBaseline.ts"')
//     if (baseline === null)
//         return false
//     report.typeErrorsBeforeRunCount = baseline.typeErrorsBeforeRunCount
//     report.leftForYouCount += baseline.leftForYouCount ?? 0
//     return true
// }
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
    // const result = await agent([...lines, testKeepRule, commitRule].join('\n'), { label, phase: phaseTitle, model: 'sonnet' })
    let runnerLines = []
    for (const path of [subject].flat())
        if (path.endsWith('.py'))
            runnerLines = pythonRunnerLines
    const result = await agent([...lines, ...runnerLines, testKeepRule, commitRule].join('\n'), { label, phase: phaseTitle, model: 'sonnet' })
    logLeftForYou(result)
    if (result === null) {
        // The subject is a path, or a list of paths for a chunk of test files.
        if (Array.isArray(subject))
            report.filesWithoutReport.push(...subject)
        else
            report.filesWithoutReport.push(subject)
    }
}
function executeSplitJob(maxFileLines, path) {
    // const lines = [`Split the file ${path} into files that each have fewer than ${maxFileLines} lines.`, 'Update every import of the moved code. Find the imports with `rg`.', 'Move or split the tests so that each new file has a test file.', 'Do not run tests.']
    const lines = [
        `Split the file ${path} into files that each have fewer than ${maxFileLines} lines.`,
        'Obey each rule below.',
        'Rules for all files:',
        '- Move code only. Do not change what the code does.',
        '- You can add an export or an import that the move needs.',
        '- Do not write a new test.',
        '- Do not change a check of a test. Do not remove a check of a test.',
        '- Before the split, write a list of each function name and each test name in the old file.',
        '- After the split, make sure that each name on the list is in exactly one file.',
        `- Count the lines of each new file with \`wc -l\`. Each new file must have fewer than ${maxFileLines} lines.`,
        '- Update every import of the moved code. Find the imports with `rg`.',
        'Rules when the file is not a test file:',
        '- Keep each test in the old test file, or move the test to the test file of the part that holds the code it checks.',
        '- Do not make a test file for a part that has no test.',
        'Rules when the file is a test file:',
        '- Each new test file must pass when it runs alone.',
        '- Each new test file must pass when all new test files run at the same time.',
        '- Give each new test file the setup that its tests need: the imports, the page setup and the loaded state.',
        '- A test can need setup that an earlier test did. Add that setup to the new file of the test. Setup code has no check.',
        '- The old file can use one folder name, one lock file or one container name for all tests. Give each new file its own name.',
        '- A test can find folders or containers by the first part of a name. Give each new file its own first part.',
        'Test run:',
        '- Run only the test files that you made or changed. Run each of these files alone.',
        '- Use the command that the project uses to run one test file.',
        '- When a hook blocks the test command and gives a monitor command, run the monitor command. Then read the log.',
        '- When a test file fails, repair its setup. Then run the file again. Do this until the file passes.',
        '- Then run all new test files at the same time, in one command. Do this one time.',
        // '- Do not run the full test suite.',
        '- Do not run other test files.',
        '- When the project has no way to run one test file, run no test. Say this in your report.',
        'When you cannot split the file and obey these rules, leave the file unchanged. Say why in your report.',
    ]
    const isPythonFile = path.endsWith('.py')
    if (isPythonFile)
        lines.splice(lines.indexOf('Test run:'), 0,
            'Rules for Python files:',
            '- Give each new file a camelCase name, like parseDebtLog.py.',
            '- The test file of <name>.py is test_<name>.py.',
            '- A test file holds only imports and test_ functions. Helpers go in a file whose first line is # test-helpers.',
            '- Do not import or run a new source file to check it.',
            '- When the old test file holds no test after the split and no other code, remove the old test file.')
    return executeEditor(lines, `split:${path}`, 'Split', path)
}
function executeRepairJob(job) {
    // const lines = [`Repair these problems of ${job.filePath}:`, ...job.problems, 'Edit only that file.', 'Do not run tests.']
    const lines = [
        `Repair these problems of ${job.filePath}:`,
        ...job.problems,
        'Edit only that file.',
        'Do not run tests.',
        'Then run this command. Exit code 1 means that it printed messages:',
        `    bun "${skillFolder}/checkDebt.ts" --kind typeError ${formatShellText(job.filePath)}`,
        'Repair each problem that it prints. Run the command again.',
        'Stop when the command prints nothing, or when two runs in sequence print the same text.',
        'On exit code 3, stop and report the output.',
    ]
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
