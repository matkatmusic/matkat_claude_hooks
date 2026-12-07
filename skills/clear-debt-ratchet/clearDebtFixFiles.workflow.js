export const meta = {
    name: 'clear-debt-fix-files',
    description: 'Fix the style debt of each file in fixFiles with one agent per group of filesPerAgent files, a pool of maxHelpers agents at a time',
    phases: [
        { title: 'Fix', detail: 'one agent per group of files, worker pool of maxHelpers', model: 'sonnet' },
    ],
}
// Old meta lines:
//     description: 'Fix the style debt of each file in fixFiles with one agent per file, a pool of maxHelpers agents at a time',
//         { title: 'Fix', detail: 'one agent per file, worker pool of maxHelpers', model: 'sonnet' },
// This file is a template. writeFixWorkflow.ts replaces each placeholder and writes the copy that runs.
// args: { logPath, fixFiles: string[], maxHelpers: number, eslintProgramPath, eslintConfigPath }
// const logPath = args.logPath
// const fixFiles = args.fixFiles
// const maxHelpers = args.maxHelpers
// const eslintProgramPath = args.eslintProgramPath
// const eslintConfigPath = args.eslintConfigPath
// const logPath = LOG_PATH
// const fixFiles = FIX_FILES
// const eslintProgramPath = ESLINT_PROGRAM_PATH
// const eslintConfigPath = ESLINT_CONFIG_PATH
// Each job is [source path, prompt path].
const fixJobs = __FIX_JOBS__
const maxHelpers = __MAX_HELPERS__
const filesPerAgent = __FILES_PER_AGENT__
// const FIX_REPORT_SCHEMA = {
//     type: 'object',
//     properties: {
//         exportedFunctionsToRename: { type: 'array', items: { type: 'string' } },
//         notes: { type: 'string' },
//     },
//     required: ['exportedFunctionsToRename', 'notes'],
// }
// Old prompt lines:
// - Fix each eslint message. Rewrite array calls as a \`for()\` loop with named booleans. Rename functions to start with a verb from FUNCTION_VERBS in ${eslintConfigPath}. Edit only ${path} and its test file. Do not rename an exported function. List each exported function that needs a new name in exportedFunctionsToRename.
// - Run the test file of ${path}. Fix the failures that your changes caused.
// - Put what you did in notes.
// - If missingTest is true, write a test file next to the file, named <name>.test.ts.
// buildFixPrompt.ts now writes the prompt of each file. The old prompt:
/*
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
// function buildFixPrompt(promptPath) {
//     return `Invoke the skill /read-file "${promptPath}" and follow the instructions it gives (the skill name can have a plugin prefix, as in taskTools:read-file). If you have no read-file skill, read "${promptPath}" with the Read tool and follow its instructions.`
// }
function buildFixPrompt(promptPaths) {
    const lines = []
    if (promptPaths.length > 1)
        lines.push('Do the files below one at a time, in this order. The rules of each prompt file apply only to its own file.')
    for (const promptPath of promptPaths)
        lines.push(`Invoke the skill /read-file "${promptPath}" and follow the instructions it gives (the skill name can have a plugin prefix, as in taskTools:read-file). If you have no read-file skill, read "${promptPath}" with the Read tool and follow its instructions.`)
    return lines.join('\n')
}
// const reports = []
const filesWithoutReport = []
let fixedFileCount = 0
let nextIndex = 0
async function runWorker() {
    // while (nextIndex < fixFiles.length) {
    while (nextIndex < fixJobs.length) {
        // const index = nextIndex
        // nextIndex = nextIndex + 1
        // No await between these two lines, so two workers never take the same job.
        const group = fixJobs.slice(nextIndex, nextIndex + filesPerAgent)
        nextIndex = nextIndex + filesPerAgent
        // const path = fixFiles[index]
        // const [path, promptPath] = fixJobs[index]
        const paths = []
        const promptPaths = []
        for (const [path, promptPath] of group) {
            paths.push(path)
            promptPaths.push(promptPath)
        }
        // const report = await agent(buildFixPrompt(path), { label: `fix:${path}`, phase: 'Fix', model: 'sonnet', schema: FIX_REPORT_SCHEMA })
        // reports.push({ path, report })
        // const report = await agent(buildFixPrompt(path), { label: `fix:${path}`, phase: 'Fix', model: 'sonnet' })
        // const report = await agent(buildFixPrompt(promptPath), { label: `fix:${path}`, phase: 'Fix', model: 'sonnet' })
        const report = await agent(buildFixPrompt(promptPaths), { label: `fix:${paths[0]}`, phase: 'Fix', model: 'sonnet' })
        if (report === null) {
            // filesWithoutReport.push(path)
            filesWithoutReport.push(...paths)
            continue
        }
        // fixedFileCount = fixedFileCount + 1
        fixedFileCount = fixedFileCount + group.length
    }
}
const workers = []
for (let i = 0; i < maxHelpers; i++)
    workers.push(runWorker)
phase('Fix')
await parallel(workers)
// const exportedFunctionsToRename = []
// const filesWithoutReport = []
// for (const entry of reports) {
//     if (entry.report === null) {
//         filesWithoutReport.push(entry.path)
//         continue
//     }
//     exportedFunctionsToRename.push(...entry.report.exportedFunctionsToRename)
// }
// log(`done: ${reports.length} of ${fixFiles.length} files, ${filesWithoutReport.length} without a report`)
// return { reports, exportedFunctionsToRename, filesWithoutReport }
// log(`done: ${fixedFileCount} of ${fixFiles.length} files, ${filesWithoutReport.length} without a report`)
log(`done: ${fixedFileCount} of ${fixJobs.length} files, ${filesWithoutReport.length} without a report`)
return { filesWithoutReport, fixedFileCount }
