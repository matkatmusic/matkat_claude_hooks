// Part of the loop template: the program calls. writeLoopWorkflow.ts joins the parts.
let programCallCount = 0
// The script takes a number before it builds the command, so one agent can run several programs.
function takeCallNumber() {
    programCallCount = programCallCount + 1
    return programCallCount
}
// The agent shell can start in another folder, and runProgramOnce.ts finds its answers folder from the folder where it runs.
// A hook blocks cd with &&, and a separate cd call does not carry over: bun --cwd sets the folder in one command.
// function formatProgramCommand(callNumber, commandEnd) {
//     return `bun "${skillFolder}/runProgramOnce.ts" ${callNumber} "${skillFolder}/${commandEnd}`
// }
function formatProgramCommand(callNumber, commandEnd) {
    return `bun --cwd=${formatShellText(repoRoot)} "${skillFolder}/runProgramOnce.ts" ${callNumber} "${skillFolder}/${commandEnd}`
}
function readAnswer(callNumber) {
    return workflow({ scriptPath: `${answersFolder}/${callNumber}.workflow.js` })
}
// False means: the agent died or the command failed.
async function executeCommand(label, phaseTitle, commandLine) {
    const lines = [
        `Run this command from ${repoRoot}, with a Bash timeout of 600000. Run it one time only. Do not open the answer file. Do nothing else.`,
        commandLine,
        'When the command exits with code 0, set hasProgramFailed to false. Warnings on stderr are not a failure.',
        'When the command exits with a code that is not 0, set hasProgramFailed to true. Set programError to the text that the command printed.',
    ]
    const output = await executeRunner(lines, { label, phase: phaseTitle, schema: programSchema, model: 'sonnet', effort: 'low', agentType: programAgentType })
    if (output === null)
        return false
    if (output.hasProgramFailed) {
        report.failedProgram = { name: label, error: output.programError }
        return false
    }
    return true
}
// The runner only starts the program. The answer comes from the answer file: a long answer does not pass through a runner.
// A failed program gives null, like a dead runner: the caller then ends the workflow.
async function executeProgram(label, phaseTitle, commandEnd, callNumber = takeCallNumber()) {
    const hasRun = await executeCommand(label, phaseTitle, formatProgramCommand(callNumber, commandEnd))
    if (!hasRun)
        return null
    return readAnswer(callNumber)
}
// The call number of the next scan. hasRun: an agent ran it, so the script only reads its answer.
let nextScan = { callNumber: undefined, hasRun: false }
// The command ends with its call number: a second scan of one call gives the first answer.
function formatScanEnd(callNumber) {
    return `startSketchLap.ts" ${maxHelpers} ${filesPerAgent} ${formatShellText(JSON.stringify(report.unrepairedPlaces))} ${callNumber}`
}
// Each scan answer is read one time: a second read would run the same box again.
function executeNextScan() {
    const { callNumber, hasRun } = nextScan
    nextScan = { callNumber: undefined, hasRun: false }
    if (hasRun)
        return readAnswer(callNumber)
    return executeProgram('program:startSketchLap', 'Lap', formatScanEnd(callNumber), callNumber)
}
// The program runs the scan in the same call when it leaves no work for an agent.
async function executeProgramThenScan(label, phaseTitle, commandEnd) {
    const { callNumber } = nextScan
    const answer = await executeProgram(label, phaseTitle, `${commandEnd} --then ${callNumber} "${skillFolder}/${formatScanEnd(callNumber)}`)
    if (answer === null)
        return null
    nextScan.hasRun = answer.needsAgent === false
    return answer
}
const scanSchema = buildSchema({ scanResult: { enum: ['ran', 'failed', 'notRun'] }, programError: text }, ['scanResult'])
// The lines of the agent that ends a box: it runs the next scan as its last step.
function listScanLines() {
    const { callNumber } = nextScan
    return [
        'As your last step, run this command one time, with a Bash timeout of 600000. Edit no file after it:',
        // `cd ${formatShellText(repoRoot)} && ${formatProgramCommand(callNumber, formatScanEnd(callNumber))}`,
        formatProgramCommand(callNumber, formatScanEnd(callNumber)),
        "Set scanResult to 'ran' when the command exits with code 0. On another code set it to 'failed', and programError to the text that it printed. Set it to 'notRun' when you did not run it.",
    ]
}
// A dead agent gives null: the script then starts the scan agent with the same number.
function storeScanResult(result) {
    if (result === null)
        return
    if (result.scanResult === 'ran')
        nextScan.hasRun = true
    if (result.scanResult === 'failed')
        report.failedProgram = { name: 'program:startSketchLap', error: result.programError }
}
// The last job starts after the other jobs end and runs the next scan.
// A box with open places scans later: the place repair changes the scan command.
async function executeJobsThenScan(jobs, executeJob, openPlaces) {
    if (openPlaces)
        return executePool(jobs, executeJob)
    if (jobs.length === 0)
        return
    await executePool(jobs.slice(0, -1), executeJob)
    await executeJob(jobs.at(-1), listScanLines())
}
// The scan lines go to the last helper set of the box. A box with open places scans later.
function listSetScanLines(lap, hasLaterSet) {
    if (lap.openPlaces)
        return []
    if (hasLaterSet)
        return []
    return listScanLines()
}
// // A false end means: old answer files can stay, so no program of the loop runs.
// The clear runs in the command of program:start now.
// function executeClearAnswers() {
//     return executeCommand('program:clearAnswers', 'Lap', `bun "${skillFolder}/removeProgramAnswers.ts"`)
// }
// // The body before it moved out of clearDebtLoop.workflow.js:
// async function executeClearAnswers() {
//     const label = 'program:clearAnswers'
//     const lines = [
//         `Run this command from ${repoRoot}. Do nothing else.`,
//         `bun "${skillFolder}/removeProgramAnswers.ts"`,
//         'When the command exits with code 0, set hasProgramFailed to false. Warnings on stderr are not a failure.',
//         'When the command exits with a code that is not 0, set hasProgramFailed to true. Set programError to the text that the command printed.',
//     ]
//     const output = await executeRunner(lines, { label, phase: 'Lap', schema: programSchema, model: 'sonnet', effort: 'low' })
//     if (output === null)
//         return false
//     if (output.hasProgramFailed) {
//         report.failedProgram = { name: label, error: output.programError }
//         return false
//     }
//     return true
// }
