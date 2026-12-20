// Puts each {saved value name} of a text in its place. A value with many lines gives many lines.
export function fillSavedValues(text: string, savedValues: Record<string, string[]>): string {
    let filledText = "";
    let readUpTo = 0;
    for (const match of text.matchAll(/\{(\w+)\}/g)) {
        const lines = savedValues[match[1]];
        if (lines === undefined)
            throw new Error(`There is no saved value named ${match[1]}`);
        filledText += text.slice(readUpTo, match.index) + lines.join("\n");
        readUpTo = match.index + match[0].length;
    }
    return filledText + text.slice(readUpTo);
}
