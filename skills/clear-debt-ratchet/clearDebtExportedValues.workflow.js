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
    return `Invoke the skill /read-file "${promptPath}" and follow the instructions it gives (the skill name can have a plugin prefix, as in taskTools:read-file). If you have no read-file skill, read "${promptPath}" with the Read tool and follow its instructions.`
}
const sourcesWithoutReport = []
// const leftForYouLines = []
let fixedSourceCount = 0
let batchJobs = []
let nextIndex = 0
async function runWorker() {
    while (nextIndex < batchJobs.length) {
        // No await between these two lines, so two workers never take the same job.
        const [sourcePath, promptPath] = batchJobs[nextIndex]
        nextIndex = nextIndex + 1
        const report = await agent(buildFixPrompt(promptPath), { label: `value:${sourcePath}`, phase: 'Exported values', model: 'sonnet' })
        if (report === null) {
            sourcesWithoutReport.push(sourcePath)
            continue
        }
        // for (const line of report.split('\n'))
        //     if (line.startsWith('left for you:')) {
        //         log(line)
        //         leftForYouLines.push(line)
        //     }
        fixedSourceCount = fixedSourceCount + 1
    }
}
const workers = []
for (let i = 0; i < maxHelpers; i++)
    workers.push(runWorker)
phase('Exported values')
for (const batch of valueBatches) {
    batchJobs = batch
    nextIndex = 0
    await parallel(workers)
}
log(`done: ${fixedSourceCount} source files, ${sourcesWithoutReport.length} without a report`)
// return { fixedSourceCount, sourcesWithoutReport, leftForYouLines }
return { fixedSourceCount, sourcesWithoutReport }
