import type { FetchCall, FileWrite } from './registerTestHelpers';

export function readRequestBody(fetchCalls: FetchCall[]) {
    const firstInit = fetchCalls[0]!.init as { body: string };
    return JSON.parse(firstInit.body);
}

export function findResultWrites(fileWrites: FileWrite[]) {
    const resultWrites: FileWrite[] = [];
    for (const write of fileWrites) {
        const isResultFile = write.path.includes('/hooks/results/');
        if (isResultFile)
            resultWrites.push(write);
    }
    return resultWrites;
}
