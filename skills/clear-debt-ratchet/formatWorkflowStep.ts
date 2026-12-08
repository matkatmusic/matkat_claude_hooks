function wrapShellWord(text: string): string {
    return `'${text.replaceAll("'", `'\\''`)}'`;
}

export function formatWorkflowStep(scriptPath: string, maxHelpers: number, filesPerAgent: number, promptsFolder: string): string {
    // Old line: one helper for each file, with a limit of maxHelpers helpers at once.
    return `Call the Workflow tool with only the input below. This skill is the opt-in of the user. Launch the workflow at once.
The workflow starts one helper for each group of ${filesPerAgent} file(s). It never runs more than ${maxHelpers} helpers at the same time.
\`\`\`json
${JSON.stringify({ scriptPath })}
\`\`\`
The result has \`fixedFileCount\` and \`filesWithoutReport\`. Tell the user the files in \`filesWithoutReport\`.
The workflow runs in the background. Wait until it ends, because each helper reads its prompt file.
After the workflow ends, remove the prompt files:
\`\`\`bash
rm -rf ${wrapShellWord(promptsFolder)}
\`\`\`
Then run the full test suite one time yourself. Fix the failures.`;
}
