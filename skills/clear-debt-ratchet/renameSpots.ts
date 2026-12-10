// Writes the new name into every rename spot that the TypeScript language service found.
import { writeFileSync } from "node:fs";
import type ts from "typescript";

function compareLaterFirst(first: ts.RenameLocation, second: ts.RenameLocation): number {
    return second.textSpan.start - first.textSpan.start;
}

// A shorthand property { name } is a key and a value: only the value gets the new name.
function isShorthandNameAt(typescript: typeof ts, sourceFile: ts.SourceFile, position: number, node: ts.Node): boolean | undefined {
    const isShorthand = typescript.isShorthandPropertyAssignment(node);
    if (isShorthand) {
        const isAtPosition = node.name.getStart(sourceFile) === position;
        if (isAtPosition)
            return true;
    }
    return typescript.forEachChild(node, isShorthandNameAt.bind(null, typescript, sourceFile, position));
}

// Later spots first, so the positions of the earlier spots stay valid.
export function writeRenamedFiles(typescript: typeof ts, program: ts.Program, spots: readonly ts.RenameLocation[], oldName: string, newName: string): number {
    const newTexts = new Map<string, string>();
    for (const { fileName, textSpan } of [...spots].sort(compareLaterFirst)) {
        const sourceFile = program.getSourceFile(fileName)!;
        const text = newTexts.get(fileName) ?? sourceFile.text;
        const isShorthand = isShorthandNameAt(typescript, sourceFile, textSpan.start, sourceFile);
        const newText = isShorthand ? `${oldName}: ${newName}` : newName;
        newTexts.set(fileName, text.slice(0, textSpan.start) + newText + text.slice(textSpan.start + textSpan.length));
    }
    for (const [fileName, text] of newTexts)
        writeFileSync(fileName, text);
    return newTexts.size;
}
