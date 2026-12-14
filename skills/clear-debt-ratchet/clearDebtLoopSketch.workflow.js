// Last part of the loop template: the loop of clear-debt-ratchet-sketch.mmd. The programs name the box, this script only routes.
const stopBlocks = ['B_STOP_NO_DEBT_REMOVED', 'B_RUN_IS_COMPLETE', 'B_STOP_SAME_FULL_SUITE_FAILS', 'B_STOP_NO_TEST_REPAIRED']
async function executeRunStart() {
    const start = await executeProgram('program:recordTypeBaseline', 'Lap', 'recordTypeBaseline.ts"')
    if (start === null)
        return false
    report.missingTools = start.missingTools
    return true
}
// The boxes that start with a program: file rename, split and function rename. False ends the run.
async function executeProgramBox(lap) {
    if (lap.fileNameRename)
        return executeFileRename()
    if (lap.renames)
        return executeRenames(lap.renames)
    if (lap.splitFiles) {
        const split = await executeProgram('program:splitLongFiles', 'Split', `splitLongFiles.ts" ${lap.maxFileLines} ${formatShellText(JSON.stringify(lap.splitFiles))}`)
        if (split === null)
            return false
        await executePool(split.leftFiles, executeSplitJob.bind(null, lap.maxFileLines))
    }
    return true
}
// The boxes that start helpers only.
async function executeHelperBox(lap) {
    if (lap.valueScriptPath)
        report.filesWithoutReport.push(...(await executeHelperWorkflow(lap.valueScriptPath)).sourcesWithoutReport)
    if (lap.fixScriptPath)
        report.filesWithoutReport.push(...(await executeHelperWorkflow(lap.fixScriptPath)).filesWithoutReport)
    if (lap.repairJobs)
        await executePool(lap.repairJobs, executeRepairJob)
    if (lap.openPlaces)
        report.unrepairedPlaces = await executePlaceRepair(lap.openPlaces)
}
async function executeFixBox(lap) {
    report.lapCount = report.lapCount + 1
    if (!await executeProgramBox(lap))
        return null
    await executeHelperBox(lap)
    return 'B_DEBT_FIXING_LOOP_START'
}
// One scan and its box. Gives the box where it ends, or null when the run cannot go on.
async function executeLap() {
    // const lap = await executeProgram('program:startSketchLap', 'Lap', `startSketchLap.ts" ${maxHelpers} ${filesPerAgent}`)
    const lap = await executeProgram('program:startSketchLap', 'Lap', `startSketchLap.ts" ${maxHelpers} ${filesPerAgent} ${formatShellText(JSON.stringify(report.unrepairedPlaces))}`)
    if (lap === null)
        return null
    log(lap.block)
    pythonRunnerLines = lap.pythonRunnerLines ?? []
    Object.assign(report, { reason: lap.reason ?? null, debtCounts: lap.debtCounts })
    if (lap.block === 'B_STOP_NO_DEBT_REMOVED')
        return lap.block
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
        if (block === 'B_DEBT_FIXING_LOOP_START')
            continue
        if (block === 'B_REMEMBER_TEST_SUITE_RESULT')
            continue
        if (!stopBlocks.includes(block))
            throw new Error(`The sketch loop has no branch for the box ${block}`)
        report.stopBlock = block
        return true
    }
}
async function executeRunReport() {
    const fields = await executeProgram('program:writeRunReport', 'Check', `writeRunReport.ts" ${formatShellText(JSON.stringify(report.debtCounts))}`)
    if (fields !== null)
        Object.assign(report, fields)
}
if (await executeClearAnswers()) {
    if (await executeRunStart()) {
        if (await executeSketchLoop())
            await executeRunReport()
        // Each end of a run: a test agent can skip the line that closes the tmux server.
        const { failedProgram, deadAgent } = report
        await executeProgram('program:closeTmuxFolders', 'Check', 'tmuxFolders.ts"')
        Object.assign(report, { failedProgram: failedProgram ?? report.failedProgram, deadAgent: deadAgent ?? report.deadAgent })
    }
}
return report
