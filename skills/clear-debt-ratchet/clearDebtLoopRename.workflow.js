// Second part of the loop template: the rename phase. writeLoopWorkflow.ts joins the parts.
async function executeNamePick(entry) {
    const lines = [`Read the function ${entry.functionName} in ${entry.path}.`, `Pick a new name that starts with a verb of FUNCTION_VERBS. The list is in ${skillFolder}/../../debt-ratchet/eslint.config.js.`, 'Return only the new name. Do not edit any file.']
    const pick = await agent(lines.join('\n'), { label: `name:${entry.functionName}`, phase: 'Rename', schema: nameSchema, model: 'sonnet' })
    if (pick !== null)
        entry.newName = pick.newName
}
async function executeRenames(renames) {
    await executePool(renames, executeNamePick)
    const commands = []
    for (const entry of renames) {
        // // No name: the pick agent died or its call threw.
        // if (!entry.newName) {
        //     report.filesWithoutReport.push(entry.path)
        //     continue
        // }
        // commands.push(`bun "${skillFolder}/renameExportedFunction.ts" ${formatShellText(entry.path)} ${formatShellText(entry.functionName)} ${formatShellText(entry.newName)}`)
        // No name: the pick agent died or its call threw. The run agent then picks the name.
        const newName = entry.newName ? formatShellText(entry.newName) : 'NEW_NAME'
        commands.push(`bun "${skillFolder}/renameExportedFunction.ts" ${formatShellText(entry.path)} ${formatShellText(entry.functionName)} ${newName}`)
    }
    if (commands.length === 0)
        return true
    // const lines = [`Run these commands from ${repoRoot}, one at a time, in this order. Two runs at the same time can overwrite each other.`, ...commands, 'When a command fails, do not repair it and do not run it again. Go on with the next command.', 'Return each failed command in failedRenames, with the error text. Return an empty list when no command fails.', 'For each `left for you` line of the output, change the text when it names the function in log text or a test name. Leave saved data.', commitRule]
    const lines = [
        `Run these commands from ${repoRoot}, one at a time, in this order. Two runs at the same time can overwrite each other.`,
        `A command that ends with NEW_NAME has no name yet. Do not run it as it is. Read the function, pick a name that starts with a verb of FUNCTION_VERBS, and write it in place of NEW_NAME. The list is in ${skillFolder}/../../debt-ratchet/eslint.config.js.`,
        ...commands,
        'When the program refuses the new name, pick a different name and run the program again.',
        'When a command fails, rename the function by hand before you run the next command. Change the name in its file and in each file that imports or uses the old name. Find these files with `rg` in the repo.',
        'In a hand rename, change log text and test names as for a `left for you` line.',
        'Add a command to failedRenames only when the hand rename also fails, with the error text. Return an empty list when no rename fails.',
        'For each `left for you` line of the output, change the text when it names the function in log text or a test name. Leave saved data.',
        commitRule,
    ]
    // return (await executeRunner(lines, { label: 'rename-run', phase: 'Rename', model: 'sonnet' })) !== null
    const run = await executeRunner(lines, { label: 'rename-run', phase: 'Rename', schema: renameRunSchema, model: 'sonnet' })
    if (run === null)
        return false
    report.failedRenames.push(...run.failedRenames)
    return true
}
