export const meta = {
    name: 'clear-debt-fix-files',
    description: 'Fix the style debt of each file in fixFiles with one agent per group of filesPerAgent files, a pool of maxHelpers agents at a time',
    phases: [
        { title: 'Fix', detail: 'one agent per group of files, worker pool of maxHelpers', model: 'sonnet' },
    ],
}
// This file is a template. writeFixWorkflow.ts replaces each placeholder and writes the copy that runs.

// Each job is [source path, prompt path].
const fixJobs = __FIX_JOBS__
const maxHelpers = __MAX_HELPERS__
const filesPerAgent = __FILES_PER_AGENT__

function buildFixPrompt(promptPaths) {
    const lines = []
    if (promptPaths.length > 1)
        lines.push('Do the files below one at a time, in this order. The rules of each prompt file apply only to its own file.')
    
    lines.push('Read each path below with the Read tool, 200 lines at a time: give offset and limit, to the end of the file. Then follow its instructions.')
    lines.push('Paths:')
    lines.push(...promptPaths)
    return lines.join('\n')
}
const filesWithoutReport = []
// const leftForYouLines = []
let fixedFileCount = 0
let nextIndex = 0
// The sketch loop gives the lines of the next scan. The last group runs alone after the others and runs them.
const scanLines = args?.scanLines ?? []
const isScanRun = scanLines.length > 0 && fixJobs.length > 0
const poolEnd = isScanRun ? Math.floor((fixJobs.length - 1) / filesPerAgent) * filesPerAgent : fixJobs.length
async function executeGroup(group, extraLines, schema) {
    const paths = []
    const promptPaths = []
    for (const [path, promptPath] of group) {
        paths.push(path)
        promptPaths.push(promptPath)
    }
    const report = await agent([buildFixPrompt(promptPaths), ...extraLines].join('\n'), { label: `fix:${paths[0]}`, phase: 'Fix', schema, model: 'sonnet', agentType: 'matkat-hooks:code-fixer' })
    if (report === null) {
        filesWithoutReport.push(...paths)
        return null
    }
    fixedFileCount = fixedFileCount + group.length
    return report
}
async function runWorker() {
    while (nextIndex < poolEnd) {
        // No await between these two lines, so two workers never take the same job.
        const group = fixJobs.slice(nextIndex, nextIndex + filesPerAgent)
        nextIndex = nextIndex + filesPerAgent
        await executeGroup(group, [], undefined)
    }
}

const workers = []
for (let i = 0; i < maxHelpers; i++)
    workers.push(runWorker)
phase('Fix')
await parallel(workers)
let scan = {}
if (isScanRun) {
    const report = await executeGroup(fixJobs.slice(poolEnd), scanLines, args.scanSchema)
    if (report !== null)
        scan = { scanResult: report.scanResult, programError: report.programError }
}
log(`done: ${fixedFileCount} of ${fixJobs.length} files, ${filesWithoutReport.length} without a report`)
// return { filesWithoutReport, fixedFileCount, leftForYouLines }
// return { filesWithoutReport, fixedFileCount }
return { filesWithoutReport, fixedFileCount, ...scan }
