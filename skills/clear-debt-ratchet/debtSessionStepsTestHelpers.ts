// test-helpers
import { spawnSync } from "node:child_process";
import { mkdtempSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { findOverseerPane } from "./debtSessionSteps.ts";
import { executeWithPrivateTmuxServer, launchPrivateTmuxSession, openPrivateTmuxWindow, type PrivateTmuxServer } from "./debtTmuxTestHelpers.ts";

export function createTemporaryFolder(): string {
    return realpathSync(mkdtempSync(join(tmpdir(), "dss-")));
}

export function createTemporaryGitRepo(): string {
    const repoFolder = createTemporaryFolder();
    spawnSync("git", ["init", "-q", repoFolder]);
    return repoFolder;
}

async function findOverseerPaneOnServer(server: PrivateTmuxServer): Promise<{ foundPane: string; firstPane: string }> {
    const firstPane = launchPrivateTmuxSession(server, "debt-test-abc123");
    openPrivateTmuxWindow(server, "debt-test-abc123");
    openPrivateTmuxWindow(server, "debt-test-abc123");
    const foundPane = findOverseerPane("debt-test-abc123", server.socketPath);
    return { foundPane, firstPane };
}

export async function findOverseerPaneOfSessionWithThreeWindows(): Promise<{ foundPane: string; firstPane: string }> {
    return executeWithPrivateTmuxServer(findOverseerPaneOnServer);
}
