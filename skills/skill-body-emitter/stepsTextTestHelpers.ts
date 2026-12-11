// test-helpers
export function collectPrintedPaths(body: string): string[] {
    const paths: string[] = [];
    for (const match of body.matchAll(/`(\/[^`\n]+)`/g))
        paths.push(match[1]!);
    return paths;
}
