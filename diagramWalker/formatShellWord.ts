// Shows one word so a reader can tell the words of a command apart.
export function formatShellWord(word: string): string {
    const isSafe = /^[\w@%+=:,./-]+$/.test(word);
    if (isSafe)
        return word;
    return `'${word.replaceAll("'", "'\\''")}'`;
}
