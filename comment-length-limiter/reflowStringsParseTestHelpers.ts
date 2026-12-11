// test-helpers
export function getGoodSource(): string {
    return "export const style = `\n  /*\n    a */`;";
}

export function getBrokenSource(): string {
    return "export const style = `\n  /*\n    a */`;\n  */\n  */`";
}
