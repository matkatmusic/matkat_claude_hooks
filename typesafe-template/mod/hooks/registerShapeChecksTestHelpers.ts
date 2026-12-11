// test-helpers
export function isStateFileRead(readPaths: string[]): boolean {
    let isRead = false;
    for (const path of readPaths) {
        const isStatePath = path.endsWith('/hooks/state.json');
        if (isStatePath)
            isRead = true;
    }
    return isRead;
}
