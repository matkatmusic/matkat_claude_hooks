import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export interface TeamChat { job: string; chatNumber: number; chatName: string; pane: string; model: string; status: "starting" | "active" | "leaving"; sessionId?: string; needsRoleText?: boolean; isTeamLeader?: boolean }
export interface Team { teamName: string; workDirectory: string; parentTeam?: string; worktreePath?: string; worktreeText?: string; chats: TeamChat[] }

// moved to shared/fileLock.ts

export function buildTeamFilePath(stateDirectory: string, teamName: string): string {
    return `${stateDirectory}/claude-tmux-team/${encodeURIComponent(teamName)}.json`;
}

export function findChatWithStatus(team: Team, job: string, status: TeamChat["status"]): TeamChat | undefined {
    for (const chat of team.chats) {
        if (chat.job === job) {
            if (chat.status === status)
                return chat;
        }
    }
    return undefined;
}

export function readTeamFile(teamFilePath: string): Team {
    return JSON.parse(readFileSync(teamFilePath, "utf8"));
}

export function writeTeamFile(teamFilePath: string, team: Team): void {
    mkdirSync(dirname(teamFilePath), { recursive: true });
    writeFileSync(teamFilePath, JSON.stringify(team, null, 2));
}

export { createTeamFileLock, removeTeamFileLock } from "../../shared/fileLock.ts";

/* moved to shared/fileLock.ts
function sleepSeconds(seconds: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, seconds * 1000);
}

export function lockTeamFile(teamFilePath: string): void {
  const lockPath = `${teamFilePath}.lock`;
  const startedAt = Date.now();
  while (Date.now() - startedAt < LOCK_GIVE_UP_SECONDS * 1000) {
    const mkdirResult = spawnSync("mkdir", [lockPath]);
    if (mkdirResult.status === 0) {
      writeFileSync(`${lockPath}/pid`, String(process.pid));
      return;
    }
    const lockStat = statSync(lockPath, { throwIfNoEntry: false });
    // the other writer removed the lock between mkdir and stat
    if (lockStat === undefined)
      continue;
    const pidPath = `${lockPath}/pid`;
    const takeoverPath = `${lockPath}/takeover`;
    // cat fails when the pid file is not written yet or the lock is gone
    const ownerPidResult = spawnSync("cat", [pidPath], { encoding: "utf8" });
    if (ownerPidResult.status === 0) {
      const ownerPidText = ownerPidResult.stdout;
      if (ownerPidText !== "") {
        const ownerCheckResult = spawnSync("kill", ["-0", ownerPidText]);
        if (ownerCheckResult.status !== 0) {
          // only the waiter that makes the takeover folder may remove this lock
          const takeoverResult = spawnSync("mkdir", [takeoverPath]);
          if (takeoverResult.status !== 0) {
            // a waiter that died mid-takeover leaves its takeover folder: remove an old one
            const takeoverStat = statSync(takeoverPath, { throwIfNoEntry: false });
            if (takeoverStat !== undefined) {
              if ((Date.now() - takeoverStat.mtimeMs) / 1000 > LOCK_STALE_SECONDS) {
                rmSync(takeoverPath, { recursive: true, force: true });
                continue;
              }
            }
            sleepSeconds(LOCK_RETRY_SECONDS);
            continue;
          }
          const ownerRecheckResult = spawnSync("cat", [pidPath], { encoding: "utf8" });
          if (ownerRecheckResult.status === 0) {
            if (ownerRecheckResult.stdout === ownerPidText) {
              rmSync(lockPath, { recursive: true });
              continue;
            }
          }
          // a new owner took the lock: leave it
          rmSync(takeoverPath, { recursive: true, force: true });
          continue;
        }
      }
    }
    const lockAgeSeconds = (Date.now() - lockStat.mtimeMs) / 1000;
    if (lockAgeSeconds > LOCK_STALE_SECONDS) {
      // only the waiter that makes the takeover folder may remove this lock
      const takeoverResult = spawnSync("mkdir", [takeoverPath]);
      if (takeoverResult.status !== 0) {
        // a waiter that died mid-takeover leaves its takeover folder: remove an old one
        const takeoverStat = statSync(takeoverPath, { throwIfNoEntry: false });
        if (takeoverStat !== undefined) {
          if ((Date.now() - takeoverStat.mtimeMs) / 1000 > LOCK_STALE_SECONDS) {
            rmSync(takeoverPath, { recursive: true, force: true });
            continue;
          }
        }
        sleepSeconds(LOCK_RETRY_SECONDS);
        continue;
      }
      // making the takeover folder renews the lock mtime, so check that it is still the same folder
      const lockRecheckStat = statSync(lockPath, { throwIfNoEntry: false });
      if (lockRecheckStat !== undefined) {
        if (lockRecheckStat.ino === lockStat.ino) {
          if (lockRecheckStat.birthtimeMs === lockStat.birthtimeMs) {
            rmSync(lockPath, { recursive: true });
            continue;
          }
        }
      }
      rmSync(takeoverPath, { recursive: true, force: true });
      continue;
    }
    sleepSeconds(LOCK_RETRY_SECONDS);
  }
  throw new Error(`team file is locked: ${teamFilePath}`);
}

export function unlockTeamFile(teamFilePath: string): void {
  rmSync(`${teamFilePath}.lock`, { recursive: true });
}
// */
