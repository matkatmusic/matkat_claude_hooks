// clang-format for `//` prose: rejoin wrapped comment runs onto one line, leaving commented-out code untouched.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
// import { dirname } from "node:path";
import { dirname, extname } from "node:path";
// import ts from "typescript";
import type ts from "typescript";
import { applyQuota } from "./reflowQuota.ts";
import { DISPATCHER_DIR, getValues, readSettings } from "../shared/settings.ts";
import {
  BODY_LOOKS_LIKE_CODE,
  BODY_LOOKS_LIKE_PROSE,
  CONTINUES_COMMENT_RUN,
  REFLOW_EMITTED,
  REFLOW_NOT_EMITTED,
  REWRITE_NEEDED,
  REWRITE_NOT_NEEDED,
  RUN_IS_NOT_PROSE,
  RUN_IS_PROSE,
  STARTS_NEW_COMMENT_RUN,
} from "./resultCodes.ts";

const COMMENT = /^(\s*)(\/\/)(?!\/) ?(.*)$/; // `///` opts out
const MACHINE_DIRECTIVE = /^(eslint-|@ts-|prettier-|biome-|#region|#endregion|c8 |istanbul |v8 )/;
const PARAGRAPH_MARK = /^ponytail:/; // joined like prose, but exempt from the word cap
const DIVIDER = /^[-=*_#]{3,}/; // `---- section ----`: hand-formatted, passed through verbatim
// `skipIf` guards JSDoc, whose `*`-prefixed continuation lines are a layout the tool must not touch.
const BLOCK_KINDS = [
  {
    open: /^(\s*)\/\*(?!\*)/, openTag: "/*", closeTag: "*/",
    stripOpen: /^\s*\/\*+/, stripClose: /\*\/\s*$/, skipIf: /^\*/,
  },
  {
    open: /^(\s*)<!--/, openTag: "<!--", closeTag: "-->",
    stripOpen: /^\s*<!--/, stripClose: /-->\s*$/, skipIf: undefined,
  },
];
const KEYWORD = /^(const|let|var|function|if|else|for|while|do|return|import|export|class|await|try|catch|switch|case|throw|new|type|interface)(?=[\s;({]|$)/;
// const WORD_LIMIT = 20;
export function readWordLimit(): number {
  const text = getValues(readSettings(DISPATCHER_DIR), "commentLengthLimiter").CLAUDE_HOOKS_REFLOW_WORD_LIMIT;
  const isPositiveWholeNumber = /^[1-9]\d*$/.test(text);
  if (!isPositiveWholeNumber)
    throw new Error(`CLAUDE_HOOKS_REFLOW_WORD_LIMIT in values.commentLengthLimiter must be a whole number of 1 or more, got: ${text}`);
  return Number(text);
}

export type Reflow = {
  start: number; end: number; line: number; words: number; joined: boolean; capped: boolean;
};

// Trailing `;` and `)` are left out: wrapped prose ends lines that way too.
export function isBodyCode(body: string): number {
  const endsWithBraceOrArrow = /[{}]$|=>$/.test(body);
  const startsWithCloser = /^[)}\]]/.test(body);
  const startsWithMarkup = /^<[/!a-zA-Z]/.test(body); // commented-out markup
  const startsWithKeyword = KEYWORD.test(body);
  const startsWithCall = /^\w+\s*\(/.test(body);
  const endsWithPunctuation = /[;{,:]$/.test(body);
  const isKeywordStatement = startsWithKeyword && (startsWithCall || endsWithPunctuation);
  const isAssignment = /^[\w.$]+\s*[:=].*[,;:{]$/.test(body);
  const isCall = /^[\w.$]+\(.*[;,){]$/.test(body);
  const isDeclaration = /^(const|let|var)\s+[\w$]+\s*=/.test(body);
  const isAwaitCall = /^await\s+[\w.$]+\(/.test(body);
  const isReturnValue = /^return\s+([\w.$]+(\(.*\))?|"[^"]*"|'[^']*'|`[^`]*`)$/.test(body);
  const isImport = /^import\s+(.+\s+from\s+)?["'][^"']+["']$/.test(body);
  const isExportDeclaration = /^export\s+(const|let|var|function|class|default|\{)/.test(body);
  const isNameList = /^[\w.$]+(\s*,\s*[\w.$]+)+,$/.test(body);
  const isCode = endsWithBraceOrArrow || startsWithCloser || startsWithMarkup || isKeywordStatement || isAssignment || isCall || isDeclaration || isAwaitCall || isReturnValue || isImport || isExportDeclaration || isNameList;
  return isCode ? BODY_LOOKS_LIKE_CODE : BODY_LOOKS_LIKE_PROSE;
}

// A directive begins a new comment instead of poisoning the run above it.
const isNewRunStart = (body: string): number => {
  const isDivider = DIVIDER.test(body);
  const isDirective = MACHINE_DIRECTIVE.test(body);
  const isParagraphMark = PARAGRAPH_MARK.test(body);
  const startsNewRun = isDivider || isDirective || isParagraphMark;
  return startsNewRun ? STARTS_NEW_COMMENT_RUN : CONTINUES_COMMENT_RUN;
};

// Two spaces after a sentence-ending line, one space otherwise.
function joinBodies(bodies: string[]): string {
  let joinedText = bodies[0];
  for (let n = 1; n < bodies.length; n += 1) {
    const endsSentence = /[.!?]["')\]]?$/.test(joinedText);
    joinedText += (endsSentence ? "  " : " ") + bodies[n];
  }
  return joinedText;
}

function isRunProse(bodies: string[]): number {
  if (bodies.length === 0)
    return RUN_IS_NOT_PROSE;
  const startsWithDirective = MACHINE_DIRECTIVE.test(bodies[0]);
  if (startsWithDirective)
    return RUN_IS_NOT_PROSE;
  for (const body of bodies) {
    const bodyIsCode = isBodyCode(body) !== BODY_LOOKS_LIKE_PROSE;
    if (bodyIsCode)
      return RUN_IS_NOT_PROSE;
  }
  return RUN_IS_PROSE;
}

// Block prose: continuation lines carry no marker, so the block is taken whole.
function buildReflowBlock(lines: string[], start: number, outLen: number) {
  let kind: (typeof BLOCK_KINDS)[number] | undefined;
  for (const candidate of BLOCK_KINDS) {
    const opensBlock = candidate.open.test(lines[start]);
    if (opensBlock) {
      kind = candidate;
      break;
    }
  }
  if (!kind)
    return null;
  const indent = lines[start].match(kind.open)![1];
  let end = start;
  let foundClose = false;
  while (end < lines.length) {
    foundClose = lines[end].includes(kind.closeTag);
    if (foundClose)
      break;
    end += 1;
  }
  if (!foundClose)
    return null;
  // `stripClose` needs the tag at the line end; text after it would be pulled into the comment.
  const closeIndex = lines[end].indexOf(kind.closeTag);
  const hasTextAfterClose = lines[end].slice(closeIndex + kind.closeTag.length).trim() !== "";
  if (hasTextAfterClose)
    return null;

  const raw = lines.slice(start, end + 1);
  const bodies: string[] = [];
  for (let n = 0; n < raw.length; n += 1) {
    const stripped = (n === 0 ? raw[n].replace(kind.stripOpen, "") : raw[n]);
    bodies.push((n === raw.length - 1 ? stripped.replace(kind.stripClose, "") : stripped).trim());
  }
  for (const body of bodies) {
    const isCodeBody = body !== "" && isBodyCode(body) === BODY_LOOKS_LIKE_CODE;
    if (isCodeBody)
      return null;
  }
  const skipPattern = kind.skipIf;
  if (skipPattern) {
    for (const body of bodies) {
      const isSkipped = skipPattern.test(body);
      if (isSkipped)
        return null;
    }
  }

  const paragraphs: { bodies: string[]; start: number; end: number }[] = [];
  for (let n = 0; n < bodies.length; n += 1) {
    const body = bodies[n];
    if (body === "")
      continue;
    const last = paragraphs.at(-1);
    const continuesParagraph = last && bodies[n - 1] !== "";
    if (continuesParagraph) {
      last.bodies.push(body);
      last.end = start + n + 1;
    }
    else
      paragraphs.push({ bodies: [body], start: start + n + 1, end: start + n + 1 });
  }
  if (paragraphs.length === 0)
    return null;

  // Delimiters get their own lines; body sits two spaces in from the opener.
  const out: string[] = [`${indent}${kind.openTag}`];
  const placed: { paragraph: (typeof paragraphs)[number]; line: number }[] = [];
  for (const paragraph of paragraphs) {
    if (out.length > 1)
      out.push("");
    out.push(`${indent}  ${joinBodies(paragraph.bodies)}`);
    placed.push({ paragraph, line: outLen + out.length });
  }
  out.push(`${indent}${kind.closeTag}`);

  let changed = out.length !== raw.length;
  for (let n = 0; n < out.length; n += 1) {
    if (out[n] !== raw[n])
      changed = true;
  }
  const runs: Reflow[] = [];
  const wordLimit = readWordLimit();
  for (const { paragraph, line } of placed) {
    const words = joinBodies(paragraph.bodies).split(/\s+/).length;
    // const isUnderCap = !changed && words < WORD_LIMIT;
    const isUnderCap = !changed && words < wordLimit;
    if (isUnderCap)
      continue;
    runs.push({ start: paragraph.start, end: paragraph.end, line, words, joined: changed, capped: true });
  }
  return { end, out, runs };
}

// ponytail: strings inside HTML `<script>` blocks are not covered; parse those blocks if one breaks.
const SCRIPT_PATH = /\.[cm]?[jt]sx?$/;
const COMMENT_CANDIDATE = /^\s*(\/\/|\/\*|<!--)/;

// Loading is slow, so only a script file with a comment pays it. `require` keeps every caller synchronous.
function loadTypescript(): typeof ts {
  return require("typescript");
}

export function listLineIndexesInsideStrings(path: string, lines: string[]): Set<number> {
  const lineIndexes = new Set<number>();
  const isScript = SCRIPT_PATH.test(path);
  if (!isScript)
    return lineIndexes;
  let hasCommentCandidate = false;
  for (const line of lines) {
    const isCommentCandidate = COMMENT_CANDIDATE.test(line);
    if (isCommentCandidate) {
      hasCommentCandidate = true;
      break;
    }
  }
  if (!hasCommentCandidate)
    return lineIndexes;
  const typescript = loadTypescript();
  const stringKinds = [
    typescript.SyntaxKind.StringLiteral, typescript.SyntaxKind.NoSubstitutionTemplateLiteral,
    typescript.SyntaxKind.TemplateHead, typescript.SyntaxKind.TemplateMiddle,
    typescript.SyntaxKind.TemplateTail, typescript.SyntaxKind.JsxText,
  ];
  const lineStarts: number[] = [];
  let offset = 0;
  for (const line of lines) {
    lineStarts.push(offset);
    offset += line.length + 1;
  }
  const sourceFile = typescript.createSourceFile(path, lines.join("\n"), typescript.ScriptTarget.Latest);
  const scanNode = (node: ts.Node): void => {
    const isString = stringKinds.includes(node.kind);
    if (isString) {
      // JsxText starts at `pos`: getStart() would read its leading `//` text as a comment.
      const isJsxText = node.kind === typescript.SyntaxKind.JsxText;
      const start = isJsxText ? node.pos : node.getStart(sourceFile);
      for (let n = 0; n < lineStarts.length; n += 1) {
        const startsAfterOpen = lineStarts[n] > start;
        const startsBeforeClose = lineStarts[n] < node.end;
        const isInside = startsAfterOpen && startsBeforeClose;
        if (isInside)
          lineIndexes.add(n);
      }
    }
    typescript.forEachChild(node, scanNode);
  };
  scanNode(sourceFile);
  return lineIndexes;
}

function countSyntaxErrors(path: string, source: string): number {
  // Only the extension is passed on: transpileModule crashes on a `.d.ts` name.
  const fileName = `joined${extname(path)}`;
  return loadTypescript().transpileModule(source, { fileName, reportDiagnostics: true }).diagnostics!.length;
}

export function assertJoinKeepsParse(path: string, source: string, joined: string): void {
  const isScript = SCRIPT_PATH.test(path);
  if (!isScript)
    return;
  const parsedBefore = countSyntaxErrors(path, source) === 0;
  if (!parsedBefore)
    return;
  const parsesAfter = countSyntaxErrors(path, joined) === 0;
  if (!parsesAfter)
    throw new Error(`The comment join breaks the parse, so the file keeps its old text: ${path}`);
}

// export function applyReflowToSource(source: string): { text: string; runs: Reflow[] } {
export function applyReflowToSource(source: string, path = ""): { text: string; runs: Reflow[] } {
  const lines = source.split("\n");
  const out: string[] = [];
  const runs: Reflow[] = [];
  let i = 0;
  const lineIndexesInsideStrings = listLineIndexesInsideStrings(path, lines);
  const wordLimit = readWordLimit();
  while (i < lines.length) {
    const isInsideString = lineIndexesInsideStrings.has(i);
    if (isInsideString) {
      out.push(lines[i]);
      i += 1;
      continue;
    }
    const block = buildReflowBlock(lines, i, out.length);
    if (block) {
      out.push(...block.out);
      runs.push(...block.runs);
      i = block.end + 1;
      continue;
    }
    const head = lines[i].match(COMMENT);
    // A bare `//` or a `---- section ----` rule separates comments, it never starts one.
    const headBody = head ? head[3].trim() : "";
    const isDividerBody = DIVIDER.test(headBody);
    const endsAtHead = !head || headBody === "" || isDividerBody;
    if (endsAtHead) {
      out.push(lines[i]);
      i += 1;
      continue;
    }
    const [, indent, marker] = head!;
    let end = i;
    const bodies: string[] = [headBody];
    while (end + 1 < lines.length) {
      const next = lines[end + 1].match(COMMENT);
      if (!next)
        break;
      const nextBody = next[3].trim();
      const startsNewRun = isNewRunStart(nextBody) === STARTS_NEW_COMMENT_RUN;
      const endsRun = next[1] !== indent || next[2] !== marker || startsNewRun;
      if (endsRun)
        break;
      if (nextBody !== "")
        bodies.push(nextBody);
      end += 1;
    }
    const runIsProse = isRunProse(bodies) === RUN_IS_PROSE;
    if (runIsProse) {
      const text = joinBodies(bodies);
      const words = text.split(/\s+/).length;
      const joined = bodies.length > 1;
      const capped = !PARAGRAPH_MARK.test(bodies[0]);
      // An already-flat comment is only worth reporting when it busts the cap.
      // const bustsCap = capped && words >= WORD_LIMIT;
      const bustsCap = capped && words >= wordLimit;
      const isWorthReporting = joined || bustsCap;
      if (isWorthReporting) {
        runs.push({ start: i + 1, end: end + 1, line: out.length + 1, words, joined, capped });
      }
      out.push(`${indent}${marker} ${text}`);
    }
    else {
      out.push(...lines.slice(i, end + 1));
    }
    i = end + 1;
  }
  return { text: out.join("\n"), runs };
}

export type FileReflow = { path: string; runs: Reflow[] };

function buildShowCommand(path: string, lines: number[]): string {
  const printRanges: string[] = [];
  for (const line of lines)
    printRanges.push(`${line}p`);
  return `nl -ba '${path}' | sed -n '${printRanges.join(";")}'`;
}

export function listOverCapLines({ path, runs }: FileReflow) {
  const lines: number[] = [];
  const wordLimit = readWordLimit();
  for (const run of runs) {
    // const isOverCap = run.capped && run.words >= WORD_LIMIT;
    const isOverCap = run.capped && run.words >= wordLimit;
    if (isOverCap)
      lines.push(run.line);
  }
  return { path, lines };
}

export const isRewriteNeeded = (files: FileReflow[]): number => {
  for (const file of files) {
    const hasOverCapLines = listOverCapLines(file).lines.length > 0;
    if (hasOverCapLines)
      return REWRITE_NEEDED;
  }
  return REWRITE_NOT_NEEDED;
};

// A JSON string, so the receiving agent parses instead of reasoning about prose.
export function formatReflows(
  files: FileReflow[],
  overCapInput?: { path: string; lines: number[] }[],
  maxRewrites?: string,
): string {
  let overCap = overCapInput;
  if (!overCap) {
    overCap = [];
    for (const file of files) {
      const overCapFile = listOverCapLines(file);
      if (overCapFile.lines.length > 0)
        overCap.push(overCapFile);
    }
  }
  const rewritten: { file: string; lines: number[] }[] = [];
  for (const { path, runs } of files) {
    const joinedLines: number[] = [];
    for (const run of runs) {
      if (run.joined)
        joinedLines.push(run.line);
    }
    if (joinedLines.length > 0)
      rewritten.push({ file: path, lines: joinedLines });
  }
  const shownFiles: { path: string; lines: number[]; show: string }[] = [];
  for (const { path, lines } of overCap)
    shownFiles.push({ path, lines, show: buildShowCommand(path, lines) });
  return JSON.stringify({
    ...(rewritten.length > 0 && {
      information: "the following lines were rewritten by a hook after your edit",
      rewritten,
    }),
    ...(overCap.length > 0 && {
      // instruction: `Spawn one sonnet-5 subagent per file to rewrite up to ${maxRewrites} of the comments below to under ${WORD_LIMIT} words, keeping each on one line. Return to your primary task after finishing the comment rewrites.  The hook will track when any flagged comments pass the word-length restriction and stop blocking you.`,
      instruction: `Spawn one sonnet-5 subagent per file to rewrite up to ${maxRewrites} of the comments below to under ${readWordLimit()} words, keeping each on one line. Return to your primary task after finishing the comment rewrites.  The hook will track when any flagged comments pass the word-length restriction and stop blocking you.`,
      files: shownFiles,
    }),
  });
}

export function applyReflowToFile(path: string): Reflow[] {
  // Markdown prose is not comments; reflowing it mangles plans and docs.
  const isMarkdown = path.endsWith(".md");
  if (isMarkdown)
    return [];
  // An active tackle-tasks worktree has a sibling <worktree>.lease; the pipeline owns those files.
  for (let dir = dirname(path); dir !== dirname(dir); dir = dirname(dir)) {
    const hasLease = existsSync(`${dir}.lease`);
    if (hasLease)
      return [];
  }
  const source = readFileSync(path, "utf8");
  // const { text, runs } = applyReflowToSource(source);
  const { text, runs } = applyReflowToSource(source, path);
  const needsWrite = runs.length > 0 && text !== source;
  // if (needsWrite)
  //   writeFileSync(path, text);
  if (needsWrite) {
    assertJoinKeepsParse(path, source, text);
    writeFileSync(path, text);
  }
  return runs;
}

// Blocks on over-cap comments; with a sessionId the quota silences already-seen debt after one fix.
export function emitReflows(hookEventName: string, files: FileReflow[], maxRewrites: string, sessionId?: string): number {
  const reflowed: FileReflow[] = [];
  let joined = false;
  for (const file of files) {
    if (file.runs.length === 0)
      continue;
    reflowed.push(file);
    for (const run of file.runs) {
      if (run.joined)
        joined = true;
    }
  }
  if (reflowed.length === 0)
    return REFLOW_NOT_EMITTED;
  let overCap: { path: string; lines: number[] }[] = [];
  for (const file of reflowed) {
    const overCapFile = listOverCapLines(file);
    if (overCapFile.lines.length > 0)
      overCap.push(overCapFile);
  }
  if (sessionId)
    overCap = applyQuota(sessionId, overCap);
  if (overCap.length === 0) {
    if (!joined)
      return REFLOW_NOT_EMITTED;
  }
  const reason = formatReflows(reflowed, overCap, maxRewrites);
  process.stdout.write(`${JSON.stringify(
    overCap.length > 0
      ? { decision: "block", reason }
      : { hookSpecificOutput: { hookEventName, additionalContext: reason } },
  )}\n`);
  return REFLOW_EMITTED;
}
