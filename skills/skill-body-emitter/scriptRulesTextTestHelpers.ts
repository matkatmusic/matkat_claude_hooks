// test-helpers
import { strict as assert } from "node:assert";

export function assertNewSkillBlock(body: string, scriptPath: string): void {
    const section = body.slice(body.indexOf("\n## New SKILL.md\n"));
    const blockLines: string[] = [];
    for (const match of section.matchAll(/^bun ".*$/gm))
        blockLines.push(match[0]);
    assert.deepEqual(blockLines, [`bun "${scriptPath}" <<'HEREDOC'`], section);
    const entries: string[] = [];
    for (const match of section.matchAll(/Bash\(bun [^`]*\)/g))
        entries.push(match[0]);
    assert.deepEqual(entries, [`Bash(bun "${scriptPath}" *)`], section);
}
