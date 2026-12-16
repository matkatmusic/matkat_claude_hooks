export const meta = {
    name: 'clear-debt-loop',
    description: 'Clear the style debt of the whole project, submodules included, in laps. Then run the full test suite and the tests of the changed submodules',
    phases: [{ title: 'Lap' }, { title: 'Split', model: 'sonnet' }, { title: 'Rename', model: 'sonnet' }, { title: 'Check' }, { title: 'Test', model: 'sonnet' }],
}
// This file is a template. writeLoopWorkflow.ts joins it with the Rename and Steps parts and fills each placeholder.
// The loop is debt-clearing-loop.mmd. The programs hold the decisions, this script only routes.
const maxHelpers = __MAX_HELPERS__
const filesPerAgent = __FILES_PER_AGENT__
// // The phase word of a phase command, or '' for all phases.
// const onlyPhase = __ONLY_PHASE
const skillFolder = __SKILL_FOLDER__
const repoRoot = __REPO_ROOT__
// const maxLapCount: turned off, the sketch has no lap limit.
const commitRule = 'Do not commit and do not stage.'
// The plugin agent types with short tool lists: agents/program-runner.md and agents/code-fixer.md.
const programAgentType = 'matkat-hooks:program-runner'
const editorAgentType = 'matkat-hooks:code-fixer'
// A test repair can fix a wrong check, so these rules say nothing about what a test checks.
const testKeepRule = [
    'Do not turn a test off. Do not turn a commented-out test on. Do not remove a test.',
    'When you remove a describe block, put its name and one space at the start of each test name in it.',
    // 'When a removed test class gives two tests one name, stop and report it as left for you.',
    'When a removed test class gives two tests one name, stop.',
    // 'When you cannot do your task and obey these rules, stop. Write this one line in your report: left for you: <file>: <reason>',
    'When you cannot do your task and obey these rules, stop.',
].join('\n')
// // A script cannot write files: the next lap check puts these lines in the report file.
// let helperLines = []
// The Python test runner lines of the latest lap. startSketchLap.ts gives them.
let pythonRunnerLines = []
// function logLeftForYou(report) {
//     for (const line of String(report).split('\n'))
//         if (line.startsWith('left for you:')) {
//             log(line)
//             helperLines.push(line)
//         }
// }
// function formatCheckCommand(commandEnd) {
//     const lines = helperLines
//     helperLines = []
//     return lines.length === 0 ? commandEnd : `${commandEnd} ${formatShellText(JSON.stringify(lines))}`
// }
// async function executeHelperWorkflow(scriptPath) {
//     const result = await workflow({ scriptPath })
//     // helperLines.push(...result.leftForYouLines)
//     return result
// }
// The scan lines go in as args: the child workflow gives the scan result back.
async function executeHelperWorkflow(scriptPath, scanLines) {
    const result = await workflow({ scriptPath }, { scanLines, scanSchema })
    if (scanLines.length > 0)
        storeScanResult(result)
    return result
}
const answersFolder = __ANSWERS_FOLDER__
// const leftForYouPath = the LEFT_FOR_YOU_PATH slot, out of use
// let programCallCount: in clearDebtLoopPrograms.workflow.js now.
// const report = { total: null, lapCount: null, action: null, reason: null, filesWithDebt: [], failingTestsOfLastTestRun: [], testNote: null, leftForYou: [], filesWithoutReport: [], failedRenames: [], openProblems: [], hasNoTestRun: true, deadAgent: null, failedProgram: null }
// const report = { total: null, lapCount: null, action: null, reason: null, filesWithDebtCount: 0, debtLogPath: null, failingTestsOfLastTestRun: [], testNote: null, leftForYouCount: 0, leftForYouPath, filesWithoutReport: [], failedRenames: [], openProblemsCount: 0, openProblemsPath: null, typeErrorsBeforeRunCount: null, hasNoTestRun: true, deadAgent: null, failedProgram: null, submodulesWithoutTestCommand: [] }
// const report = { stopBlock: null, reason: null, lapCount: 0, debtCounts: {}, changedFilesCount: 0, changedFilesPath: null, remainingDebtPath: null, lostTests: [], missingTools: [], failingTests: [], filesWithoutReport: [], failedRenames: [], unrepairedPlaces: [], deadAgent: null, failedProgram: null, submodulesWithoutTestCommand: [] }
const report = { stopBlock: null, reason: null, lapCount: 0, debtCounts: {}, stuckItems: [], changedFilesCount: 0, changedFilesPath: null, remainingDebtPath: null, lostTests: [], missingTools: [], hasSuiteRun: false, failingTests: [], filesWithoutReport: [], failedRenames: [], unrepairedPlaces: [], deadAgent: null, failedProgram: null, submodulesWithoutTestCommand: [] }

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
const renameRunSchema = buildSchema({ failedRenames: failedRenameList, leftLines: { type: 'array', items: text } }, ['failedRenames', 'leftLines'])
// const nameSchema = buildSchema({ newName: text }, ['newName'])
const namesSchema = buildSchema({ names: { type: 'array', items: buildSchema({ path: text, functionName: text, newName: text }, ['path', 'functionName', 'newName']) } }, ['names'])
// const nameSchema = buildSchema({ picks: { type: 'array', items: buildSchema({ path: text, functionName: text, newName: text }, ['path', 'functionName', 'newName']) } }, ['picks'])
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
// The program calls are in clearDebtLoopPrograms.workflow.js now.
// // The runner only starts the program. The answer comes from the answer file: a long answer does not pass through a runner.
// // A failed program gives null, like a dead runner: the caller then ends the workflow.
// async function executeProgram(label, phaseTitle, commandEnd) {
//     // Taken before the first await, so two calls never share a number.
//     programCallCount = programCallCount + 1
//     const callNumber = programCallCount
//     const lines = [
//         `Run this command from ${repoRoot}, with a Bash timeout of 600000. Run it one time only. Do not open the answer file. Do nothing else.`,
//         `bun "${skillFolder}/runProgramOnce.ts" ${callNumber} "${skillFolder}/${commandEnd}`,
//         'When the command exits with code 0, set hasProgramFailed to false. Warnings on stderr are not a failure.',
//         'When the command exits with a code that is not 0, set hasProgramFailed to true. Set programError to the text that the command printed.',
//     ]
//     const output = await executeRunner(lines, { label, phase: phaseTitle, schema: programSchema, model: 'sonnet', effort: 'low' })
//     if (output === null)
//         return null
//     if (output.hasProgramFailed) {
//         report.failedProgram = { name: label, error: output.programError }
//         return null
//     }
//     return workflow({ scriptPath: `${answersFolder}/${callNumber}.workflow.js` })
// }
// executeClearAnswers moved there too; the clear runs in program:start now.
// // The first startLap runs eslint --fix, which can add type errors: the baseline is older than that.
// async function executeTypeBaseline() {
//     const baseline = await executeProgram('program:recordTypeBaseline', 'Lap', 'recordTypeBaseline.ts"')
//     if (baseline === null)
//         return false
//     report.typeErrorsBeforeRunCount = baseline.typeErrorsBeforeRunCount
//     report.leftForYouCount += baseline.leftForYouCount ?? 0
//     return true
// }
// executePool, executeEditor and the helper jobs are in clearDebtLoopJobs.workflow.js now.
