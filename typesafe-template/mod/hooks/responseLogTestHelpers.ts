// test-helpers
import { findResultWrites } from './registerTestHelpersPart2';

export function readLoggedEntry(fileWrites: { path: string; text: string }[], questionName: string) {
    const resultWrites = findResultWrites(fileWrites);
    return JSON.parse(resultWrites[0]!.text)[questionName];
}
