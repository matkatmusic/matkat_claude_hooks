import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const SETUP_SCRIPT_PATH = fileURLToPath(new URL("../../worktreeSetup/newWorktree.sh", import.meta.url));

function executeCommand(workDirectory: string, command: string, args: string[]): string {
  const result = spawnSync(command, args, { cwd: workDirectory, encoding: "utf8" });
  if (result.status !== 0)
    throw new Error(`${command} ${args.join(" ")} failed in ${workDirectory}: ${result.stderr}`);
  return result.stdout.trim();
}

function buildSafeName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._]+/g, "-");
}


export function addJobWorktree(workDirectory: string, teamName: string, jobName: string): { worktreePath: string; branch: string; baseBranch: string } {
  const repositoryRoot = executeCommand(workDirectory, "git", ["rev-parse", "--show-toplevel"]);
  const baseBranch = executeCommand(workDirectory, "git", ["rev-parse", "--abbrev-ref", "HEAD"]);
  if (baseBranch === "HEAD")
    throw new Error(`${workDirectory} has no checked-out branch`);
  const safeTeamName = buildSafeName(teamName);
  const safeJobName = buildSafeName(jobName);
  const branch = `claude-tmux-team/${safeTeamName}/${safeJobName}`;
  const worktreeLines = executeCommand(workDirectory, "git", ["worktree", "list", "--porcelain"]).split("\n");
  let listedWorktreePath = "";
  for (const worktreeLine of worktreeLines) {
    if (worktreeLine.startsWith("worktree "))
      listedWorktreePath = worktreeLine.slice("worktree ".length);
    if (worktreeLine === `branch refs/heads/${branch}`)
      return { worktreePath: listedWorktreePath, branch, baseBranch };
  }
  const scriptOutputLines = executeCommand(workDirectory, SETUP_SCRIPT_PATH, [repositoryRoot, branch]).split("\n");
  const worktreePath = scriptOutputLines[scriptOutputLines.length - 1];
  return { worktreePath, branch, baseBranch };
}
