import { isPythonFile, listUnparsedPythonPaths } from "./debtPython.ts";

function listPythonPaths(filePaths: string[]): string[] {
    const pythonPaths: string[] = [];
    for (const filePath of filePaths) {
        const isPython = isPythonFile(filePath);
        if (isPython)
            pythonPaths.push(filePath);
    }
    return pythonPaths;
}

export function listParsedFiles(filePaths: string[]): string[] {
    const pythonPaths = listPythonPaths(filePaths);
    const unparsedPaths = listUnparsedPythonPaths(pythonPaths);
    for (const unparsedPath of unparsedPaths)
        console.log(`left for you: ${unparsedPath} does not parse. It was skipped.`);
    const parsedPaths: string[] = [];
    for (const filePath of filePaths) {
        const isUnparsed = unparsedPaths.includes(filePath);
        if (!isUnparsed)
            parsedPaths.push(filePath);
    }
    return parsedPaths;
}

export function listTopLevelPythonNames(source: string, names: string[]): string[] {
    const topLevelNames: string[] = [];
    for (const name of names) {
        const topLevelDefinition = new RegExp(`^(async )?def ${name}\\b`, "m");
        const isTopLevel = topLevelDefinition.test(source);
        if (isTopLevel)
            topLevelNames.push(name);
    }
    return topLevelNames;
}
