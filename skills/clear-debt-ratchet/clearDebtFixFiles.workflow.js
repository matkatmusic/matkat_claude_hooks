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
/* Old prompt lines:
- Fix each eslint message. Rewrite array calls as a \`for()\` loop with named booleans.
  Rename functions to start with a verb from FUNCTION_VERBS in ${eslintConfigPath}.
  Edit only ${path} and its test file. Do not rename an exported function.
  List each exported function that needs a new name in exportedFunctionsToRename.
- Run the test file of ${path}. Fix the failures that your changes caused.
- Put what you did in notes.
- If missingTest is true, write a test file next to the file, named <name>.test.ts.
formatFixPrompt.ts now writes the prompt of each file. The old prompt:
function buildFixPrompt(path) {
    return `Fix the style debt of one file: ${path}
- Read details["${path}"] in ${logPath}. It holds eslintLines, longCommentLines, and missingTest.
- To see the eslint messages, run \`"${eslintProgramPath}" --config "${eslintConfigPath}" "${path}"\`.
- Fix each eslint message. Rewrite array calls as a \`for()\` loop with named booleans. Rename functions to start with a verb from FUNCTION_VERBS in ${eslintConfigPath}. Edit only ${path} and its test file. Do not rename an exported function.
- Rewrite each comment on a line in longCommentLines to fewer than 20 words, on one line.
- If missingTest is true, write a test file next to the file, named <name>.test.ts.
  - <name> is the file name without .ts.
  - Name it <name>.spec.ts instead when package.json runs \`claude plugin test\` on a folder above the file.
  - First check the file for work that runs on import, with no import.meta.main guard.
  - If the file does such work, write no test that imports the file.
  - Then write only one comment line in the test file that says so.
  - Write at least one test for each exported function of the file.
  - Name each test test_<behavior being tested>.
  - Test one behavior in each test. Write many small tests, not one large test.
  - Write one plain-language comment for each step in the test body.
  - Call the real function.
  - Read the function body before you write an expected value.
  - Assert on a real value that the function returns or writes.
  - Do not assert on prompt wording or message wording.
  - Some functions cannot start in a plain test. They need tmux, a network, or a live model.
  - Write no test for such a function.
  - Name each such function in one comment line at the top of the test file.
  - Do not change the source file to make it testable.
  - A file may have no exported function. Then write only one comment line that says so.
  - If you can test no function, write only comment lines. Do not add a placeholder test.
- Do not run tests.
- Do not commit and do not stage.`
}
*/
function buildFixPrompt(promptPaths) {
    const lines = []
    if (promptPaths.length > 1)
        lines.push('Do the files below one at a time, in this order. The rules of each prompt file apply only to its own file.')
    // for (const promptPath of promptPaths)
    //     lines.push(`Invoke the skill /read-file "${promptPath}" and follow the instructions it gives (the skill name can have a plugin prefix, as in taskTools:read-file). If you have no read-file skill, read "${promptPath}" with the Read tool and follow its instructions.`)
    // lines.push('For each of the following paths, do the following:')
    // lines.push("Invoke the skill '/read-file <path>' if the skill exists and follow the instructions. The skill name can have a plugin prefix, as in taskTools:read-file. If the skill does not exist, read <path> instead with the Read tool and follow its instructions.")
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
// async function runWorker() {
//     while (nextIndex < fixJobs.length) {
//         // nextIndex = nextIndex + 1
//         // No await between these two lines, so two workers never take the same job.
//         const group = fixJobs.slice(nextIndex, nextIndex + filesPerAgent)
//         nextIndex = nextIndex + filesPerAgent
//         // const [path, promptPath] = fixJobs[index]
//         const paths = []
//         const promptPaths = []
//         for (const [path, promptPath] of group) {
//             paths.push(path)
//             promptPaths.push(promptPath)
//         }
//         const report = await agent(buildFixPrompt(promptPaths), { label: `fix:${paths[0]}`, phase: 'Fix', model: 'sonnet' })
//         if (report === null) {
//             filesWithoutReport.push(...paths)
//             continue
//         }
//         // // The report is not returned: its "left for you" lines go to the run log and to the loop.
//         // for (const line of report.split('\n'))
//         //     if (line.startsWith('left for you:')) {
//         //         log(line)
//         //         leftForYouLines.push(line)
//         //     }
//         // fixedFileCount = fixedFileCount + 1
//         fixedFileCount = fixedFileCount + group.length
//     }
// }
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
