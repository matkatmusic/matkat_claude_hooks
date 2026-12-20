// A list is one argument with one item on each line. An empty argument is an empty list.
export function readListLines(listArgument: string): string[] {
    const lines: string[] = [];
    for (const line of listArgument.split("\n")) {
        if (line !== "")
            lines.push(line);
    }
    return lines;
}
