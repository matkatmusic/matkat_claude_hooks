export const meta = {
    name: 'clear-debt-exported-values',
    description: 'Fix the debt on exported values with one agent per source file, batch after batch, a pool of maxHelpers agents at a time',
    phases: [
        { title: 'Exported values', detail: 'one agent per source file, batches run one after the other', model: 'sonnet' },
    ],
}
// This file is a template. writeExportedValueWorkflow.ts replaces each placeholder and writes the copy that runs.
// Each batch is a list of [source path, prompt path]. Two jobs of one batch share no file.
const valueBatches = __VALUE_BATCHES__
const maxHelpers = __MAX_HELPERS__
function buildFixPrompt(promptPath) {
    // return `Invoke the skill /read-file "${promptPath}" and follow the instructions it gives (the skill name can have a plugin prefix, as in taskTools:read-file). If you have no read-file skill, read "${promptPath}" with the Read tool and follow its instructions.`
    return `Read "${promptPath}" with the Read tool, 200 lines at a time: give offset and limit, to the end of the file. Then follow its instructions.`
}
const sourcesWithoutReport = []
// const leftForYouLines = []
let fixedSourceCount = 0
let batchJobs = []
let nextIndex = 0
// The sketch loop gives the lines of the next scan. The last job of the last batch runs them.
const scanLines = args?.scanLines ?? []
let scan = {}
async function executeValueJob([sourcePath, promptPath], extraLines, schema) {
    const report = await agent([buildFixPrompt(promptPath), ...extraLines].join('\n'), { label: `value:${sourcePath}`, phase: 'Exported values', schema, model: 'sonnet', agentType: 'matkat-hooks:code-fixer' })
    if (report === null) {
        sourcesWithoutReport.push(sourcePath)
        return null
    }
    fixedSourceCount = fixedSourceCount + 1
    return report
}
async function runWorker() {
    while (nextIndex < batchJobs.length) {
        // No await between these two lines, so two workers never take the same job.
        const job = batchJobs[nextIndex]
        nextIndex = nextIndex + 1
        await executeValueJob(job, [], undefined)
    }
}
// async function runWorker() {
//     while (nextIndex < batchJobs.length) {
//         // No await between these two lines, so two workers never take the same job.
//         const [sourcePath, promptPath] = batchJobs[nextIndex]
//         nextIndex = nextIndex + 1
//         const report = await agent(buildFixPrompt(promptPath), { label: `value:${sourcePath}`, phase: 'Exported values', model: 'sonnet' })
//         if (report === null) {
//             sourcesWithoutReport.push(sourcePath)
//             continue
//         }
//         // for (const line of report.split('\n'))
//         //     if (line.startsWith('left for you:')) {
//         //         log(line)
//         //         leftForYouLines.push(line)
//         //     }
//         fixedSourceCount = fixedSourceCount + 1
//     }
// }
const workers = []
for (let i = 0; i < maxHelpers; i++)
    workers.push(runWorker)
phase('Exported values')
async function executeScanJob(job) {
    const report = await executeValueJob(job, scanLines, args.scanSchema)
    if (report !== null)
        scan = { scanResult: report.scanResult, programError: report.programError }
}
for (const [index, batch] of valueBatches.entries()) {
    const isScanBatch = scanLines.length > 0 && index === valueBatches.length - 1
    batchJobs = isScanBatch ? batch.slice(0, -1) : batch
    nextIndex = 0
    await parallel(workers)
    if (isScanBatch)
        await executeScanJob(batch.at(-1))
}
log(`done: ${fixedSourceCount} source files, ${sourcesWithoutReport.length} without a report`)
// return { fixedSourceCount, sourcesWithoutReport, leftForYouLines }
// return { fixedSourceCount, sourcesWithoutReport }
return { fixedSourceCount, sourcesWithoutReport, ...scan }
