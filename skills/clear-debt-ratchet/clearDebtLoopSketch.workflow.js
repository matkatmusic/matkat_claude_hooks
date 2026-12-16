// Last part of the loop template: the loop of clear-debt-ratchet-sketch.mmd. The programs name the box, this script only routes.
// const stopBlocks = ['B_STOP_NO_DEBT_REMOVED', 'B_RUN_IS_COMPLETE', 'B_STOP_SAME_FULL_SUITE_FAILS', 'B_STOP_NO_TEST_REPAIRED']
const stopBlocks = ['B_RUN_IS_COMPLETE', 'B_STOP_DEBT_IS_STUCK', 'B_STOP_SAME_FULL_SUITE_FAILS', 'B_STOP_NO_TEST_REPAIRED']
// These boxes go to a new debt scan.
const scanAgainBlocks = ['B_DEBT_FIXING_LOOP_START', 'B_FAILING_TESTS_PASS_AGAIN', 'B_RETRY_STUCK_ITEMS']
// async function executeRunStart() {
//     const start = await executeProgram('program:recordTypeBaseline', 'Lap', 'recordTypeBaseline.ts"')
//     if (start === null)
//         return false
//     report.missingTools = start.missingTools
//     return true
// }
// nextScan, formatScanEnd and executeNextScan are in clearDebtLoopPrograms.workflow.js.
// The clear, the baseline and the first scan always follow each other, so one agent runs them.
async function executeRunStart() {
    const baselineNumber = takeCallNumber()
    const scanNumber = takeCallNumber()
    // const commands = [`bun "${skillFolder}/removeProgramAnswers.ts"`, formatProgramCommand(baselineNumber, 'recordTypeBaseline.ts"'), formatProgramCommand(scanNumber, formatScanEnd(scanNumber))]
    const commands = [`bun --cwd=${formatShellText(repoRoot)} "${skillFolder}/removeProgramAnswers.ts"`, formatProgramCommand(baselineNumber, 'recordTypeBaseline.ts"'), formatProgramCommand(scanNumber, formatScanEnd(scanNumber))]
    if (!await executeCommand('program:start', 'Lap', commands.join(' && ')))
        return false
    report.missingTools = (await readAnswer(baselineNumber)).missingTools
    nextScan = { callNumber: scanNumber, hasRun: true }
    return true
}
// The boxes that start with a program: file rename, split and function rename. False ends the run.
async function executeProgramBox(lap) {
    if (lap.fileNameRename)
        return executeFileRename()
    if (lap.renames)
        return executeRenames(lap.renames)
    if (lap.splitFiles) {
        // const split = await executeProgram('program:splitLongFiles', 'Split', `splitLongFiles.ts" ${lap.maxFileLines} ${formatShellText(JSON.stringify(lap.splitFiles))}`)
        const split = await executeProgramThenScan('program:splitLongFiles', 'Split', `splitLongFiles.ts" ${lap.maxFileLines} ${formatShellText(JSON.stringify(lap.splitFiles))}`)
        if (split === null)
            return false
        // await executePool(split.leftFiles, executeSplitJob.bind(null, lap.maxFileLines))
        await executeJobsThenScan(split.leftFiles, executeSplitJob.bind(null, lap.maxFileLines), lap.openPlaces)
    }
    return true
}
// executeJobsThenScan and listSetScanLines are in clearDebtLoopPrograms.workflow.js.
// The boxes that start helpers only.
async function executeHelperBox(lap) {
    if (lap.valueScriptPath)
        // report.filesWithoutReport.push(...(await executeHelperWorkflow(lap.valueScriptPath)).sourcesWithoutReport)
        report.filesWithoutReport.push(...(await executeHelperWorkflow(lap.valueScriptPath, listSetScanLines(lap, lap.fixScriptPath || lap.repairJobs))).sourcesWithoutReport)
    if (lap.fixScriptPath)
        // report.filesWithoutReport.push(...(await executeHelperWorkflow(lap.fixScriptPath)).filesWithoutReport)
        report.filesWithoutReport.push(...(await executeHelperWorkflow(lap.fixScriptPath, listSetScanLines(lap, lap.repairJobs))).filesWithoutReport)
    if (lap.repairJobs)
        // await executePool(lap.repairJobs, executeRepairJob)
        await executeJobsThenScan(lap.repairJobs, executeRepairJob, lap.openPlaces)
    if (lap.openPlaces)
        // report.unrepairedPlaces = await executePlaceRepair(lap.openPlaces)
        report.unrepairedPlaces = [...(lap.stuckPlaces ?? []), ...await executePlaceRepair(lap.openPlaces)]
}
async function executeFixBox(lap) {
    report.lapCount = report.lapCount + 1
    // The box changes code, so an earlier run of the suite does not cover it.
    report.hasSuiteRun = false
    if (!await executeProgramBox(lap))
        return null
    await executeHelperBox(lap)
    return 'B_DEBT_FIXING_LOOP_START'
}
// One scan and its box. Gives the box where it ends, or null when the run cannot go on.
async function executeLap() {
    // A scan that failed in an agent does not run again.
    if (report.failedProgram)
        return null
    // const lap = await executeProgram('program:startSketchLap', 'Lap', `startSketchLap.ts" ${maxHelpers} ${filesPerAgent}`)
    // const lap = await executeProgram('program:startSketchLap', 'Lap', `startSketchLap.ts" ${maxHelpers} ${filesPerAgent} ${formatShellText(JSON.stringify(report.unrepairedPlaces))}`)
    const lap = await executeNextScan()
    if (lap === null)
        return null
    log(lap.block)
    pythonRunnerLines = lap.pythonRunnerLines ?? []
    // Object.assign(report, { reason: lap.reason ?? null, debtCounts: lap.debtCounts })
    Object.assign(report, { reason: lap.reason ?? null, debtCounts: lap.debtCounts, stuckItems: lap.stuckItems ?? [] })
    // if (lap.block === 'B_STOP_NO_DEBT_REMOVED')
    //     return lap.block
    // Taken before the work of the box: each agent that can run the next scan uses this number.
    nextScan.callNumber = takeCallNumber()
    if (lap.block === 'B_EXIT_DEBT_FIXING_LOOP')
        return executeExitBox()
    return executeFixBox(lap)
}
// True means: go to the report step.
async function executeSketchLoop() {
    while (true) {
        const block = await executeLap()
        if (block === null)
            return false
        // if (block === 'B_DEBT_FIXING_LOOP_START')
        //     continue
        // if (block === 'B_REMEMBER_TEST_SUITE_RESULT')
        //     continue
        if (scanAgainBlocks.includes(block))
            continue
        if (!stopBlocks.includes(block))
            throw new Error(`The sketch loop has no branch for the box ${block}`)
        report.stopBlock = block
        return true
    }
}
// async function executeRunReport() {
//     const fields = await executeProgram('program:writeRunReport', 'Check', `writeRunReport.ts" ${formatShellText(JSON.stringify(report.debtCounts))}`)
//     if (fields !== null)
//         Object.assign(report, fields)
// }
// Each end of a run: a test agent can skip the line that closes the tmux server.
async function executeTmuxClose() {
    const { failedProgram, deadAgent } = report
    // await executeCommand('program:closeTmuxFolders', 'Check', `bun "${skillFolder}/tmuxFolders.ts"`)
    await executeCommand('program:closeTmuxFolders', 'Check', `bun --cwd=${formatShellText(repoRoot)} "${skillFolder}/tmuxFolders.ts"`)
    Object.assign(report, { failedProgram: failedProgram ?? report.failedProgram, deadAgent: deadAgent ?? report.deadAgent })
}
// The report and the close follow each other, so one agent runs them. A failed report still closes.
async function executeRunEnd() {
    const reportNumber = takeCallNumber()
    const reportCommand = formatProgramCommand(reportNumber, `writeRunReport.ts" ${formatShellText(JSON.stringify(report.debtCounts))}`)
    // const command = `${reportCommand}; reportCode=$?; bun "${skillFolder}/tmuxFolders.ts" || reportCode=1; exit $reportCode`
    const command = `${reportCommand}; reportCode=$?; bun --cwd=${formatShellText(repoRoot)} "${skillFolder}/tmuxFolders.ts" || reportCode=1; exit $reportCode`
    if (await executeCommand('program:end', 'Check', command)) {
        Object.assign(report, await readAnswer(reportNumber))
        return
    }
    if (report.deadAgent === 'program:end')
        await executeTmuxClose()
}
// if (await executeClearAnswers()) {
//     if (await executeRunStart()) {
//         if (await executeSketchLoop())
//             await executeRunReport()
//         const { failedProgram, deadAgent } = report
//         await executeProgram('program:closeTmuxFolders', 'Check', 'tmuxFolders.ts"')
//         Object.assign(report, { failedProgram: failedProgram ?? report.failedProgram, deadAgent: deadAgent ?? report.deadAgent })
//     }
// }
let hasReachedStopBox = false
if (await executeRunStart())
    hasReachedStopBox = await executeSketchLoop()
if (hasReachedStopBox)
    await executeRunEnd()
else
    await executeTmuxClose()
return report
