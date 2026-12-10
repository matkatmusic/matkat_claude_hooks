// The command text gives the number of helpers and the number of files per agent.
function getDefaultMaxHelpers(): number {
    return 4;
}

function parseMaxHelpers(firstWord: string): number {
    const hasNoWord = firstWord === "";
    const maxHelpersText = hasNoWord ? String(getDefaultMaxHelpers()) : firstWord;
    const isPositiveWholeNumber = /^[1-9]\d*$/.test(maxHelpersText);
    if (!isPositiveWholeNumber)
        throw new Error(`The max number of helpers is a whole number of 1 or more, got: ${firstWord}`);
    return Number(maxHelpersText);
}

function parseFilesPerAgent(secondWord: string | undefined): number {
    const filesPerAgentText = secondWord ?? "1";
    const isPositiveFileCount = /^[1-9]\d*$/.test(filesPerAgentText);
    if (!isPositiveFileCount)
        throw new Error(`The number of files per agent is a whole number of 1 or more, got: ${secondWord}`);
    return Number(filesPerAgentText);
}

export function parseCommandText(commandText: string): { maxHelpers: number; filesPerAgent: number } {
    const [firstWord, secondWord] = commandText.trim().split(/\s+/);
    const maxHelpers = parseMaxHelpers(firstWord);
    const filesPerAgent = parseFilesPerAgent(secondWord);
    return { maxHelpers, filesPerAgent };
}
