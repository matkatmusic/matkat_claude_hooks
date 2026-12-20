// Second part of the loop template: the rename phase. writeLoopWorkflow.ts joins the parts.
// The words around the rename commands: { before: [...], after: [...] }.
const renameWordLines = __RENAME_WORD_LINES__
// One agent for each function cost about 20,000 tokens at its start: a group of filesPerAgent files shares one agent.
// async function executeNamePick(entry) {
//     const lines = [`Read the function ${entry.functionName} in ${entry.path}.`, `Pick a new name that starts with a verb of FUNCTION_VERBS. The list is in ${skillFolder}/../../debt-ratchet/eslint.config.js.`, 'Return only the new name. Do not edit any file.']
//     const pick = await agent(lines.join('\n'), { label: `name:${entry.functionName}`, phase: 'Rename', schema: nameSchema, model: 'sonnet', agentType: editorAgentType })
//     if (pick !== null)
//         entry.newName = pick.newName
// }
// Puts the entries of filesPerAgent files in one group, in the order of the list.
function groupRenamesByFiles(renames) {
    const groups = []
    const groupIndexByPath = {}
    let fileCount = 0
    for (const entry of renames) {
        if (groupIndexByPath[entry.path] === undefined) {
            groupIndexByPath[entry.path] = Math.floor(fileCount / filesPerAgent)
            fileCount = fileCount + 1
        }
        const groupIndex = groupIndexByPath[entry.path]
        if (groups[groupIndex] === undefined)
            groups[groupIndex] = []
        groups[groupIndex].push(entry)
    }
    return groups
}
// A dead agent gives no names. A name that was not asked for or is empty is left out.
async function executeNamePickGroup(group) {
    const lines = ['Read each function below in its file. Pick a new name for each function.']
    for (const entry of group)
        lines.push(`- ${entry.functionName} in ${entry.path}`)
    lines.push(
        `Each new name starts with a verb of FUNCTION_VERBS. The list is in ${skillFolder}/../../debt-ratchet/eslint.config.js.`,
        'Two functions of one file never get the same new name. A name that the file already uses is taken.',
        'Return each function with its path and its new name. Do not edit any file.',
    )
    const pick = await agent(lines.join('\n'), { label: `names:${group[0].path}`, phase: 'Rename', schema: namesSchema, model: 'sonnet', agentType: editorAgentType })
    if (pick === null)
        return
    for (const entry of group) {
        for (const picked of pick.names) {
            if (picked.path === entry.path) {
                if (picked.functionName === entry.functionName) {
                    if (picked.newName.trim() !== '')
                        entry.newName = picked.newName
                }
            }
        }
    }
}
// Commit a0b05e5 made one agent for all functions: the filesPerAgent groups above replace it.
// // One agent picks the names of all functions of the lap: each agent has a fixed start cost. A dead agent gives no picks.
// async function executeNamePicks(job) {
//     const lines = ['Read each function below. Each line is a path and a function name.']
//     for (const entry of job.entries)
//         lines.push(`- ${entry.path}: ${entry.functionName}`)
//     lines.push(
//         `Pick a new name for each function. Each new name starts with a verb of FUNCTION_VERBS. The list is in ${skillFolder}/../../debt-ratchet/eslint.config.js.`,
//         'Two new names in one file differ from each other and from each name that the file already has.',
//         'Return each function of the list with its path, its old name and its new name. Do not edit any file.',
//     )
//     const answer = await agent(lines.join('\n'), { label: 'name-picks', phase: 'Rename', schema: nameSchema, model: 'sonnet', agentType: editorAgentType })
//     if (answer !== null)
//         job.picks = answer.picks
// }
// // A function with no pick would come back in the next lap for ever.
// function assignNamePicks(entries, picks) {
//     for (const entry of entries) {
//         let newName = null
//         for (const pick of picks)
//             if (pick.path === entry.path)
//                 if (pick.functionName === entry.functionName)
//                     newName = pick.newName
//         if (newName === null)
//             throw new Error(`The agent picked no name for ${entry.functionName} in ${entry.path}`)
//         entry.newName = newName
//     }
// }
// Files that share a new name: one agent per group picks the names. A dead agent gives no picks.
async function executeFileNameGroup(group) {
    const lines = [`These files of the project ${repoRoot} would all get the same new name: ${group.newPaths.join(', ')}`]
    for (const listedPath of group.listedPaths)
        lines.push(`- ${listedPath}`)
    lines.push(
        'Read each file. Pick a different new name for each file. The name says what the file holds.',
        'Two files of this list never get the same name. A name that a file in the same folder already has is taken. Compare without letter case.',
    )
    // a group never mixes .ts and .py
    const isPythonGroup = group.listedPaths[0].endsWith('.py')
    if (isPythonGroup) {
        lines.push(
            'Give only the part of the name before .py. It starts with a lowercase letter and has only letters and digits, like parseDebtLog.',
            'A Python keyword or a standard library module name, such as types, copy or logging, is refused.',
            'Every file of the list gets a name, a test file too. For test_parseDebtLog.py give only parseDebtLog. Test files that are not in the list follow by themselves.',
        )
    } else {
        lines.push(
            'Give only the part of the name before the first dot. It starts with a lowercase letter and has only letters and digits, like parseDebtLog.',
            // 'A test file follows its file: do not pick a name for a test file.',
            'Every file of the list gets a name, a test file too. Give a test file only the part before the first dot, like parseDebtLog for parseDebtLog.test.ts. Test files that are not in the list follow by themselves.',
        )
    }
    lines.push('Return each file of the list with its new name part. Do not edit or move any file.')
    const pick = await executeRunner(lines, { label: `file-names:${group.listedPaths[0]}`, phase: 'Rename', schema: fileNamePickSchema, model: 'sonnet', agentType: editorAgentType })
    if (pick !== null)
        group.picks = pick.picks
}
// A file with no pick would come back in the next lap for ever.
function validatePicksCoverGroup(group) {
    const pickedPaths = []
    for (const pick of group.picks)
        pickedPaths.push(pick.path)
    for (const listedPath of group.listedPaths) {
        if (!pickedPaths.includes(listedPath))
            throw new Error(`The agent picked no name for ${listedPath}`)
    }
}
async function executeFileNames(groups) {
    await executePool(groups, executeFileNameGroup)
    const picks = []
    for (const group of groups) {
        if (!group.picks)
            return false
        validatePicksCoverGroup(group)
        picks.push(...group.picks)
    }
    return executeFileNameApply(picks)
}
async function executeFileNameApply(picks) {
    const applied = await executeProgram('program:applyFileNamePicks', 'Rename', `applyFileNamePicks.ts" ${formatShellText(JSON.stringify(picks))}`)
    if (applied === null)
        return false
    // report.leftForYouCount += applied.leftForYouCount
    // if (applied.leftoverLines.length > 0)
    //     await executeLeftoverRepair(applied.leftoverLines)
    await executeRenameRepair(applied)
    return true
}
// executeLeftoverRepair is in clearDebtLoopPlaces.workflow.js now.
// function executeLeftoverRepair(leftoverLines) {
//     const lines = [`The rename program renamed files of the project ${repoRoot}. It could not change the places below. Update each of these places.`, ...leftoverLines]
//     return executeEditor(lines, 'rename-leftovers', 'Rename', 'the leftover lines of the file rename')
// }
// The program renames the files. Agents pick the names that clash and update the places that the program cannot change.
async function executeFileRename() {
    // const renamed = await executeProgram('program:renameDebtFiles', 'Rename', 'renameDebtFiles.ts"')
    const renamed = await executeProgramThenScan('program:renameDebtFiles', 'Rename', 'renameDebtFiles.ts"')
    if (renamed === null)
        return false
    if (renamed.nameGroups.length > 0) {
        const hasNames = await executeFileNames(renamed.nameGroups)
        if (!hasNames)
            return false
    }
    // if (renamed.leftoverLines.length > 0)
    //     await executeLeftoverRepair(renamed.leftoverLines)
    await executeRenameRepair(renamed)
    return true
}
async function executeRenames(renames) {
    // await executePool(renames, executeNamePick)
    await executePool(groupRenamesByFiles(renames), executeNamePickGroup)
    // // The pool runs one job: a throwing agent call gives no picks, as a dead agent does.
    // const nameJob = { entries: renames }
    // if (renames.length > 0)
    //     await executePool([nameJob], executeNamePicks)
    // if (nameJob.picks)
    //     assignNamePicks(renames, nameJob.picks)
    const commands = []
    for (const entry of renames) {
        // // No name: the pick agent died or its call threw.
        // No name: the pick agent died or its call threw. The run agent then picks the name.
        const newName = entry.newName ? formatShellText(entry.newName) : 'NEW_NAME'
        // commands.push(`bun "${skillFolder}/renameExportedFunction.ts" ${formatShellText(entry.path)} ${formatShellText(entry.functionName)} ${newName}`)
        commands.push(`bun --cwd=${formatShellText(repoRoot)} "${skillFolder}/renameExportedFunction.ts" ${formatShellText(entry.path)} ${formatShellText(entry.functionName)} ${newName}`)
    }
    if (commands.length === 0)
        return true
    // The words around the commands are in buildRenameJobLines.ts. The walker uses the same words.
    const lines = [
        ...renameWordLines.before,
        ...commands,
        ...renameWordLines.after,
        'Add a command to failedRenames only when the hand rename also fails, with the error text. Return an empty list when no rename fails.',
        'Return in leftLines each place that still needs a change and that you could not change, as the command printed it or as path:line: text. A place that needs no change is done.',
        commitRule,
    ]
    // Turned off: the words are in buildRenameJobLines.ts now.
    // const lines = [
    //     `Run these commands from ${repoRoot}, one at a time, in this order. Two runs at the same time can overwrite each other.`,
    //     `A command that ends with NEW_NAME has no name yet. Do not run it as it is. Read the function, pick a name that starts with a verb of FUNCTION_VERBS, and write it in place of NEW_NAME. The list is in ${skillFolder}/../../debt-ratchet/eslint.config.js.`,
    //     ...commands,
    //     'When the program refuses the new name, pick a different name and run the program again.',
    //     'When a command fails, rename the function by hand before you run the next command. Change the name in its file and in each file that imports or uses the old name. Find these files with `rg` in the repo.',
    //     'In a hand rename, change log text and test names too.',
    //     'Add a command to failedRenames only when the hand rename also fails, with the error text. Return an empty list when no rename fails.',
    //     'A command prints a line for each place that it cannot change. Update each of these places.',
    //     'A command on a .py file does not follow getattr, strings, importlib or entry points. Search for each old name of a .py function with `rg` and update each use.',
    //     'Return in leftLines each place that still needs a change and that you could not change, as the command printed it or as path:line: text. A place that needs no change is done.',
    //     commitRule,
    // ]
    const run = await executeRunner(lines, { label: 'rename-run', phase: 'Rename', schema: renameRunSchema, model: 'sonnet', agentType: editorAgentType })
    if (run === null)
        return false
    report.failedRenames.push(...run.failedRenames)
    addOpenPlaces(removeLeftoverPrefix(run.leftLines))
    // logLeftForYou((run.leftLines ?? []).join('\n'))
    // if (run.failedRenames.length === 0)
    //     return true
    // // A failed rename counts as given up: the loop goes on, and the file is left for the user.
    // // Only the paths go on the command line: a long error text can break it.
    // const failedPaths = []
    // for (const failedRename of run.failedRenames)
    //     failedPaths.push(failedRename.path)
    // const record = await executeProgram('program:failedRenames', 'Rename', `failedRenames.ts" ${formatShellText(JSON.stringify(failedPaths))}`)
    // return record !== null
    // The next scan counts a failed rename again, so no program records it.
    return true
}
