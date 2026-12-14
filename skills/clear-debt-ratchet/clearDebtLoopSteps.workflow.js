// Turned off as a whole: clearDebtLoopSketch.workflow.js is the last part of the loop template now.
/*
// Last part of the loop template: the check step, the test step and the loop. The rename phase is in clearDebtLoopRename.workflow.js.
// 2 repair rounds at most. False means: the workflow ends.
async function executeCheck(label, commandEnd) {
    for (let round = 0; ; round++) {
        const check = await executeProgram(label, 'Check', formatCheckCommand(commandEnd))
        if (check === null)
            return false
        // The check wrote its lines to the "left for you" file. The test fakes give no count.
        report.leftForYouCount += check.leftForYouCount ?? 0
        if (check.repairJobs.length === 0)
            return true
        if (round === 2) {
            // The list is long: the report holds its count and the answer file of this check.
            Object.assign(report, { action: 'stop', reason: 'problems are left after 2 repair rounds', openProblemsCount: check.repairJobs.length, openProblemsPath: `${answersFolder}/${programCallCount}.workflow.js` })
            return false
        }
        await executePool(check.repairJobs, executeRepairJob)
    }
}
async function executeLapWork(lap) {
    // The names are applied before the first check: the next lap starts from the renamed files.
    if (lap.action === 'nameFiles')
        return executeFileNames(lap.fileNameGroups)
    // A program cuts first. An agent gets only a file that the program cannot cut.
    // if (lap.action === 'split')
    //     await executePool(lap.splitFiles, executeSplitJob.bind(null, lap.maxFileLines))
    if (lap.action === 'split') {
        const split = await executeProgram('program:splitLongFiles', 'Split', `splitLongFiles.ts" ${lap.maxFileLines} ${formatShellText(JSON.stringify(lap.splitFiles))}`)
        if (split === null)
            return false
        await executePool(split.leftFiles, executeSplitJob.bind(null, lap.maxFileLines))
    }
    if (lap.action === 'rename') {
        const hasRun = await executeRenames(lap.renames)
        if (!hasRun)
            return false
    }
    if (lap.action === 'values')
        report.filesWithoutReport.push(...(await executeHelperWorkflow(lap.valueScriptPath)).sourcesWithoutReport)
    if (lap.action === 'fix') {
        if (lap.fixScriptPath)
            report.filesWithoutReport.push(...(await executeHelperWorkflow(lap.fixScriptPath)).filesWithoutReport)
    }
    return executeCheck('program:checkLap', 'checkLap.ts"')
}
// 'lap' starts a new lap, 'last' goes to the last step, 'end' means a runner died.
async function executeTestStep(testStepLines) {
    const lines = [
        `Run the tests of ${repoRoot} one time.`,
        'Run `npm test` in the repo root only when the package.json there has a `test` script.',
        // 'Also run `npm test` in each folder below the root that meets both conditions: it has its own package.json with a `test` script, and it holds files that changed in the working tree.',
        'Also run `npm test` in each folder below the root that meets all conditions: it has its own package.json with a `test` script, it holds changed files, and it is not a git submodule folder.',
        // 'Find the changed files with `git status`. Run `git status` inside each submodule too.',
        'Find the changed files with `git status`. The commands for the changed submodules, when there are some, are at the end of these instructions.',
        // 'Never run a bare `bun test` with no path.',
        'Never run a bare `bun test` with no path: it runs every test file below the folder with Bun, also the files that need another runner and the files of submodules, and shows failures that are not real.',
        'When a hook blocks the test command and gives a monitor command, run the monitor command and read the log.',
        'In note, give the pass count and fail count of EACH test block that the log prints, and the sum. Search the whole log for the count lines with `rg`. Do not read only its end.',
        'hasPassed is true only when each run passes.',
        'When no `test` script exists in the root and in no changed folder: set hasPassed to true, return an empty failingTests, and write in note that the project has no test script.',
        // 'Report the name of each failing test exactly as the test runner prints it. Repair nothing.',
        'Report each failing test as two fields. file: the absolute path of its test file. If the runner prints a path relative to the folder where you ran it, join it with that folder. name: the name exactly as the test runner prints it, without the time after the name. Repair nothing.',
    ]
    lines.push(...testStepLines)
    const run = await executeRunner(lines, { label: 'test-run', phase: 'Test', schema: testSchema, model: 'sonnet' })
    if (run === null)
        return 'end'
    report.hasNoTestRun = false
    report.testNote = run.note
    if (run.hasPassed) {
        report.failingTestsOfLastTestRun = []
        return 'last'
    }
    if (run.failingTests.length === 0) {
        report.failingTestsOfLastTestRun = []
        Object.assign(report, run.startError ? { hasNoTestRun: true, reason: `the test command did not start: ${run.startError}` } : { reason: 'the test suite failed with no test name' }) // was: report.reason = 'the test suite failed with no test name'
        return 'last'
    }
    // const quotedNames = []
    // for (const testName of run.failingTests)
    //     quotedNames.push(formatShellText(testName))
    // const record = await executeProgram('program:recordFailingTests', 'Test', `recordFailingTests.ts" ${quotedNames.join(' ')}`, recordSchema)
    const record = await executeProgram('program:recordFailingTests', 'Test', `recordFailingTests.ts" ${formatShellText(JSON.stringify(run.failingTests))}`)
    if (record === null)
        return 'end'
    report.failingTestsOfLastTestRun = record.failingTests
    if (record.isSameAsLastRun)
        return 'last'
    // // One at a time: two agents can edit the same file.
    // for (const testName of record.failingTests)
    //     await executeTestRepairJob(testName)
    // await executePool(record.failingTests, executeTestRepairJob)
    // The jobs of one batch share no file. The batches run one after the other.
    // for (const batch of record.batches)
    //     await executePool(batch, executeTestRepairJob)
    // The groups run at the same time, at most maxHelpers of them. Each pool job works through the chunks of its group in order.
    await executePool(record.groups, executeTestRepairGroup)
    return 'lap'
}
// True means: go to the last step.
async function executeLoop() {
    // A jump from the test step back to the loop counts as a lap start, when no lap starts after it.
    let jumpCount = 0
    let isAfterJump = false
    while (true) {
        const phaseArgument = onlyPhase && ` ${onlyPhase}`
        const lap = await executeProgram('program:startLap', 'Lap', `startLap.ts" ${maxHelpers} ${filesPerAgent}${phaseArgument}`)
        if (lap === null)
            return false
        pythonRunnerLines = lap.pythonRunnerLines ?? []
        report.leftForYouCount += lap.leftForYouCount
        report.total = lap.total
        if (!['done', 'stop', 'limit'].includes(lap.action)) {
            isAfterJump = false
            if (await executeLapWork(lap))
                continue
            return false
        }
        Object.assign(report, { action: lap.action, reason: lap.reason, lapCount: lap.lapCount, filesWithDebtCount: lap.filesWithDebtCount, debtLogPath: lap.debtLogPath })
        if (lap.action === 'limit') {
            // report.hasNoTestRun = true
            return true
        }
        if (isAfterJump)
            jumpCount = jumpCount + 1
        report.submodulesWithoutTestCommand = lap.submodulesWithoutTestCommand
        const nextStep = await executeTestStep(lap.testStepLines)
        if (nextStep === 'last')
            return true
        if (nextStep === 'end')
            return false
        // startLap limits the laps of each phase. This limits the jumps that start no lap.
        if (jumpCount >= maxLapCount) {
            Object.assign(report, { action: 'limit', reason: `the test step already went back ${maxLapCount} times with no new lap` })
            return true
        }
        // jumpCount = jumpCount + 1
        isAfterJump = true
    }
}
if (await executeClearAnswers()) {
    if (await executeTypeBaseline()) {
        if (await executeLoop())
            await executeCheck('program:checkLapLast', 'checkLap.ts" --last')
        // Each end of a run: a test agent can skip the line that closes the tmux server.
        const { failedProgram, deadAgent } = report
        await executeProgram('program:closeTmuxFolders', 'Check', 'tmuxFolders.ts"')
        Object.assign(report, { failedProgram: failedProgram ?? report.failedProgram, deadAgent: deadAgent ?? report.deadAgent })
    }
}
return report
*/
