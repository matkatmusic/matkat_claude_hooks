import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fillTemplate } from "../shared/chatSwap.ts";
import { buildChatName } from "./teamCommand.ts";

export type TeamChat = { job: string; chatNumber: number; chatName: string; pane: string; model: string; status: "starting" | "active" | "leaving"; sessionId?: string; needsRoleText?: boolean; isTeamLeader?: boolean };
export type Team = { teamName: string; workDirectory: string; parentTeam?: string; worktreePath?: string; worktreeText?: string; chats: TeamChat[] };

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

export function buildJobChatFields(team: Team, jobs: string[]): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const job of jobs) {
    let chat = findChatWithStatus(team, job, "active");
    if (chat === undefined)
      chat = findChatWithStatus(team, job, "starting");
    const jobWithLettersAndDigits = job.replace(/[^a-zA-Z0-9]/g, "");
    const fieldKey = `${jobWithLettersAndDigits[0].toLowerCase()}${jobWithLettersAndDigits.slice(1)}Chat`;
    if (chat === undefined)
      fields[fieldKey] = buildChatName(team.teamName, job, 1);
    else
      fields[fieldKey] = chat.chatName;
  }
  return fields;
}

export function buildMessageWithRoleText(chat: TeamChat, roleText: string, message: string): string {
  if (chat.needsRoleText === true)
    return `${roleText}\n\n${message}`;
  return message;
}

export function listNoticeChats(team: Team, newChatName: string): TeamChat[] {
  const noticeChats: TeamChat[] = [];
  for (const chat of team.chats) {
    if (chat.status === "active") {
      if (chat.chatName !== newChatName) {
        if (chat.needsRoleText !== true)
          noticeChats.push(chat);
      }
    }
  }
  return noticeChats;
}

export function listReplacedNoticeChats(team: Team, oldChat: TeamChat, newChatName: string, parentTeam: Team | undefined, childTeams: Team[], liveSessionNames: string[], directorJob: string, readFindJob: string): TeamChat[] {
  const replacedNoticeChats: TeamChat[] = [];
  const ownTeamNoticeChats = listNoticeChats(team, newChatName);
  if (oldChat.isTeamLeader === true) {
    for (const chat of ownTeamNoticeChats)
      replacedNoticeChats.push(chat);
    if (parentTeam !== undefined) {
      for (const chat of listNoticeChats(parentTeam, newChatName)) {
        if (chat.job === directorJob)
          replacedNoticeChats.push(chat);
      }
    }
    if (oldChat.job === directorJob) {
      for (const childTeam of childTeams) {
        const childSessionIsLive = liveSessionNames.includes(childTeam.teamName);
        if (childSessionIsLive) {
          for (const chat of listNoticeChats(childTeam, newChatName)) {
            if (chat.isTeamLeader === true)
              replacedNoticeChats.push(chat);
          }
        }
      }
    }
    return replacedNoticeChats;
  }
  if (oldChat.job === directorJob) {
    for (const chat of ownTeamNoticeChats) {
      if (chat.job === readFindJob)
        replacedNoticeChats.push(chat);
      if (chat.isTeamLeader === true)
        replacedNoticeChats.push(chat);
    }
    for (const childTeam of childTeams) {
      const childSessionIsLive = liveSessionNames.includes(childTeam.teamName);
      if (childSessionIsLive) {
        for (const chat of listNoticeChats(childTeam, newChatName)) {
          if (chat.isTeamLeader === true)
            replacedNoticeChats.push(chat);
        }
      }
    }
    return replacedNoticeChats;
  }
  for (const chat of ownTeamNoticeChats) {
    if (chat.isTeamLeader === true)
      replacedNoticeChats.push(chat);
  }
  if (oldChat.job === readFindJob) {
    for (const chat of ownTeamNoticeChats) {
      if (chat.job === directorJob) {
        if (chat.isTeamLeader !== true)
          replacedNoticeChats.push(chat);
      }
    }
  }
  return replacedNoticeChats;
}

export function addReplacementChat(team: Team, job: string): { oldChat: TeamChat; newChat: TeamChat } {
  const oldChat = findChatWithStatus(team, job, "active");
  if (oldChat === undefined)
    throw new Error(`job ${job} has no active chat`);
  oldChat.status = "leaving";
  const chatNumber = oldChat.chatNumber + 1;
  const newChat: TeamChat = { job, chatNumber, chatName: buildChatName(team.teamName, job, chatNumber), pane: "", model: oldChat.model, status: "starting" };
  if (oldChat.isTeamLeader === true)
    newChat.isTeamLeader = true;
  team.chats.push(newChat);
  return { oldChat, newChat };
}

export function buildHandle(chatName: string): string {
  return `@"${chatName}"`;
}

export function findTeamLeader(team: Team): TeamChat | undefined {
  for (const chat of team.chats) {
    if (chat.isTeamLeader === true) {
      if (chat.status !== "leaving")
        return chat;
    }
  }
  return undefined;
}

export function markDirectorAsTeamLeader(team: Team, directorJob: string): void {
  const existingTeamLeader = findTeamLeader(team);
  if (existingTeamLeader !== undefined)
    throw new Error("the team already has a team leader");
  const directorChat = findChatWithStatus(team, directorJob, "active");
  if (directorChat === undefined)
    throw new Error(`job ${directorJob} has no active chat`);
  directorChat.isTeamLeader = true;
}

function findCurrentChatName(team: Team, job: string): string {
  let chat = findChatWithStatus(team, job, "active");
  if (chat === undefined)
    chat = findChatWithStatus(team, job, "starting");
  if (chat === undefined)
    return buildChatName(team.teamName, job, 1);
  return chat.chatName;
}

export function buildHandleList(team: Team, values: Record<string, string>, directorChat?: TeamChat): string {
  const teamLeader = findTeamLeader(team);
  if (teamLeader === undefined)
    throw new Error("the team has no team leader");
  const lineTemplate = values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_HANDLE_LINE"];
  const lines = [fillTemplate(lineTemplate, { chatName: teamLeader.chatName, role: values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TEAMLEADER_JOB"] })];
  for (const job of values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_JOBS"].split(",")) {
    const chatName = findCurrentChatName(team, job);
    lines.push(fillTemplate(lineTemplate, { chatName, role: job }));
  }
  if (directorChat !== undefined)
    lines.push(fillTemplate(lineTemplate, { chatName: directorChat.chatName, role: values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_JOB"] }));
  return lines.join("\n");
}

export function countLiveJobTeams(team: Team, childTeams: Team[], liveSessionNames: string[]): number {
  let liveJobTeamCount = 0;
  const ownTeamLeader = findTeamLeader(team);
  if (ownTeamLeader !== undefined)
    liveJobTeamCount++;
  for (const childTeam of childTeams) {
    const childSessionIsLive = liveSessionNames.includes(childTeam.teamName);
    if (childSessionIsLive)
      liveJobTeamCount++;
  }
  return liveJobTeamCount;
}

export function undoReplacementChat(team: Team, job: string, oldChatName: string): TeamChat | undefined {
  const startingChat = findChatWithStatus(team, job, "starting");
  if (startingChat === undefined)
    return undefined;
  for (const chat of team.chats) {
    if (chat.chatName === oldChatName)
      chat.status = "active";
  }
  team.chats.splice(team.chats.indexOf(startingChat), 1);
  return startingChat;
}

export function removeChat(team: Team, chatName: string): void {
  for (let chatIndex = 0; chatIndex < team.chats.length; chatIndex++) {
    if (team.chats[chatIndex].chatName === chatName) {
      team.chats.splice(chatIndex, 1);
      return;
    }
  }
}

export function parseSendTarget(target: string): { job: string; isOldChat: boolean } {
  if (target.startsWith("old-"))
    return { job: target.slice("old-".length), isOldChat: true };
  return { job: target, isOldChat: false };
}


export function listIdleStateDirectories(team: Team, projectRoot: string): string[] {
  const projectIdleStateDirectory = `${projectRoot}/.idleState`;
  const idleStateDirectories = [projectIdleStateDirectory];
  if (team.worktreePath !== undefined) {
    const worktreeIdleStateDirectory = `${team.worktreePath}/.idleState`;
    if (worktreeIdleStateDirectory !== projectIdleStateDirectory)
      idleStateDirectories.push(worktreeIdleStateDirectory);
  }
  return idleStateDirectories;
}



export function buildJobValueKey(job: string, suffix: "MODEL" | "PROMPT"): string {
  return `CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_${job.toUpperCase().replace(/[^A-Z0-9]/g, "_")}_${suffix}`;
}


export function buildPaneEnvironmentFlags(teamName: string, job: string, chatName: string): string[] {
  return ["-e", `CLAUDE_TMUX_TEAM_NAME=${teamName}`, "-e", `CLAUDE_TMUX_TEAM_JOB=${job}`, "-e", `CLAUDE_TMUX_TEAM_CHAT_NAME=${chatName}`];
}

export function readTeamFile(teamFilePath: string): Team {
  return JSON.parse(readFileSync(teamFilePath, "utf8"));
}

export function writeTeamFile(teamFilePath: string, team: Team): void {
  mkdirSync(dirname(teamFilePath), { recursive: true });
  writeFileSync(teamFilePath, JSON.stringify(team, null, 2));
}

export { lockTeamFile, unlockTeamFile } from "../../shared/fileLock.ts";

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
// */




export function findDirectorChatOfJobTeam(team: Team, parentTeam: Team | undefined, teamLeaderJob: string, directorJob: string, swappedJob: string): TeamChat | undefined {
  const teamLeader = findTeamLeader(team);
  if (teamLeader === undefined)
    return undefined;
  if (teamLeader.job !== teamLeaderJob)
    return undefined;
  if (swappedJob === directorJob)
    return undefined;
  let teamWithDirector = team;
  if (parentTeam !== undefined)
    teamWithDirector = parentTeam;
  const directorChat = findChatWithStatus(teamWithDirector, directorJob, "active");
  if (directorChat === undefined)
    throw new Error(`the Director of team ${team.teamName} has no active chat`);
  return directorChat;
}


export function getReplacementChatModel(oldChat: TeamChat, teamLeaderJob: string, values: Record<string, string>): string {
  if (oldChat.job === teamLeaderJob)
    return values[buildJobValueKey(teamLeaderJob, "MODEL")];
  return oldChat.model;
}

export function buildTranscriptDirectory(projectsDirectory: string, workDirectory: string): string {
  const directoryName = workDirectory.replace(/[^a-zA-Z0-9]/g, "-");
  return `${projectsDirectory}/${directoryName}`;
}

export function findSessionIdOfChat(transcriptDirectory: string, chatName: string): string | undefined {
  const textToFind = `"customTitle":${JSON.stringify(chatName)}`;
  let newestFileName: string | undefined = undefined;
  let newestModifiedMilliseconds = -1;
  for (const fileName of readdirSync(transcriptDirectory)) {
    if (!fileName.endsWith(".jsonl"))
      continue;
    const filePath = `${transcriptDirectory}/${fileName}`;
    const fileText = readFileSync(filePath, "utf8");
    const fileIsMatch = fileText.includes(textToFind);
    if (fileIsMatch) {
      const modifiedMilliseconds = statSync(filePath).mtimeMs;
      if (modifiedMilliseconds > newestModifiedMilliseconds) {
        newestFileName = fileName;
        newestModifiedMilliseconds = modifiedMilliseconds;
      }
    }
  }
  if (newestFileName === undefined)
    return undefined;
  return newestFileName.slice(0, -".jsonl".length);
}

export function listChatsInSwap(team: Team): TeamChat[] {
  const chatsInSwap: TeamChat[] = [];
  for (const chat of team.chats) {
    if (chat.status !== "active")
      chatsInSwap.push(chat);
  }
  return chatsInSwap;
}

export function findPlanAuditorToWaitFor(team: Team, planAuditorJob: string): TeamChat | undefined {
  return findChatWithStatus(team, planAuditorJob, "active");
}
