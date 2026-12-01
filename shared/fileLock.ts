import { spawnSync } from "node:child_process";
import { rmSync, statSync, writeFileSync } from "node:fs";
// A lock folder beside a file, moved here from claude-tmux/teamSession/teamFile.ts. The folder of the file must exist.

const LOCK_STALE_SECONDS = 30;
const LOCK_GIVE_UP_SECONDS = 60;
const LOCK_RETRY_SECONDS = 0.2;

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
    // cat fails when there is no pid file yet (owner between mkdir and pid write) or the lock is gone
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
