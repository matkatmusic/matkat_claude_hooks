// test-helpers
export function getSevenFiles(): string[] {
    return ["/a1.ts", "/a2.ts", "/a3.ts", "/a4.ts", "/a5.ts", "/a6.ts", "/a7.ts"];
}

// The prompt files that each agent message names, in the order of the message.
export function listPromptPathsByAgent(prompts: string[]): string[][] {
    const groups: string[][] = [];
    for (const prompt of prompts) {
        // const group: string[] = [];
        // for (const match of prompt.matchAll(/\/read-file "([^"]+)"/g))
        //     group.push(match[1]);
        const group = prompt.split("\nPaths:\n")[1]?.split("\n") ?? [];
        groups.push(group);
    }
    return groups;
}

export function listPromptPaths(files: string[]): string[] {
    const promptPaths: string[] = [];
    for (const file of files)
        promptPaths.push(`${file}.prompt.md`);
    return promptPaths;
}

export function getGroupsOfThree(): string[][] {
    return [["/a1.ts", "/a2.ts", "/a3.ts"], ["/a4.ts", "/a5.ts", "/a6.ts"], ["/a7.ts"]];
}
