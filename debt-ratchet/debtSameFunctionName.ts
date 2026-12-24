// Full scan only: adds one debt entry for each function whose name another function of the repo has.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import ts from "typescript";
import { addDefinitionNameNodes, getLineOfNode } from "../skills/clear-debt-ratchet/functionNameNodes.ts";
import { addDebtEntry } from "./debtRatchetSameName.ts";
import { listFilesToScan } from "./debtRatchetReportScan.ts";
import { getPythonCommand, isPythonFile, listUnparsedPythonPaths } from "./debtPython.ts";
import type { FileDebt } from "./debtCompute.ts";
import { buildTwinKey, getTwinExceptionsPath, listTwinExceptions, type TwinException } from "./debtTwinExceptions.ts";

// export const SAME_NAME_MESSAGE_START = "Two functions have the name ";
export enum SameNameMessage {
    Start = "Two functions have the name ",
}

interface Definition { file: string; line: number; name: string }

interface PythonClass { name: string; bases: string[] }

interface PythonListing { definitions: { name: string; line: number; className: string | null }[]; classes: PythonClass[] }

interface PythonClassMap { bases: Map<string, string[]>; methods: Set<string> }

function isDeclaredByBase(checker: ts.TypeChecker, owner: ts.ClassLikeDeclaration, name: string): boolean {
    for (const clause of owner.heritageClauses ?? []) {
        for (const heritage of clause.types) {
            const type = checker.getTypeAtLocation(heritage);
            const isDeclared = checker.getPropertyOfType(type, name) !== undefined;
            if (isDeclared)
                return true;
        }
    }
    return false;
}

// A base class, an interface or the type of an object fixes the name.
function isNameFixedByType(checker: ts.TypeChecker, nameNode: ts.DeclarationName): boolean {
    const member = nameNode.parent;
    const owner = member.parent;
    if (ts.isClassLike(owner))
        return isDeclaredByBase(checker, owner, nameNode.getText());
    if (!ts.isObjectLiteralExpression(owner))
        return false;
    return checker.getContextualType(owner)?.getProperty(nameNode.getText()) !== undefined;
}

function createTypeScriptProgram(files: string[]): ts.Program {
    const options: ts.CompilerOptions = { target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, allowImportingTsExtensions: true, noEmit: true };
    return ts.createProgram(files, options);
}

function listProgramNameNodes(program: ts.Program, files: string[]): ts.DeclarationName[] {
    const nameNodes: ts.DeclarationName[] = [];
    for (const file of files)
        addDefinitionNameNodes(ts, nameNodes, program.getSourceFile(file)!);
    return nameNodes;
}

// A type check is slow, so only a name that can get a debt line is checked.
function listNamesToCheck(nameNodes: ts.DeclarationName[], wantedName: string | undefined): Set<string> {
    if (wantedName !== undefined)
        return new Set([wantedName]);
    const seen = new Set<string>();
    const repeated = new Set<string>();
    for (const nameNode of nameNodes) {
        const name = nameNode.getText();
        if (seen.has(name))
            repeated.add(name);
        seen.add(name);
    }
    return repeated;
}

function listTypeScriptDefinitions(files: string[], wantedName: string | undefined): Definition[] {
    if (files.length === 0)
        return [];
    const program = createTypeScriptProgram(files);
    const checker = program.getTypeChecker();
    const nameNodes = listProgramNameNodes(program, files);
    const namesToCheck = listNamesToCheck(nameNodes, wantedName);
    return listUnfixedDefinitions(checker, nameNodes, namesToCheck);
}

function listUnfixedDefinitions(checker: ts.TypeChecker, nameNodes: ts.DeclarationName[], namesToCheck: Set<string>): Definition[] {
    const definitions: Definition[] = [];
    for (const nameNode of nameNodes) {
        const name = nameNode.getText();
        const isCandidate = namesToCheck.has(name) && !isExemptName(name);
        if (!isCandidate)
            continue;
        if (!isNameFixedByType(checker, nameNode))
            definitions.push({ file: nameNode.getSourceFile().fileName, line: getLineOfNode(nameNode), name });
    }
    return definitions;
}

function executePythonDefinitionLister(paths: string[]): Record<string, PythonListing> {
    const [command, ...commandArguments] = getPythonCommand();
    const listerPath = resolve(import.meta.dirname, "listPythonDefinitions.py");
    // this cwd keeps the uv settings of the target project out
    const result = spawnSync(command, [...commandArguments, "-B", listerPath], { cwd: import.meta.dirname, encoding: "utf8", input: JSON.stringify({ paths }), maxBuffer: 256 * 1024 * 1024 });
    if (result.error)
        throw result.error;
    if (result.status !== 0)
        throw new Error(result.stderr);
    return JSON.parse(result.stdout);
}

function addPythonClasses(classes: PythonClassMap, listing: PythonListing): void {
    for (const { name, bases } of listing.classes)
        classes.bases.set(name, [...(classes.bases.get(name) ?? []), ...bases]);
    for (const { name, className } of listing.definitions) {
        if (className !== null)
            classes.methods.add(`${className}.${name}`);
    }
}

// A base that the repo does not hold cannot be read, so it can fix each method name.
function isNameFixedByBase(classes: PythonClassMap, className: string, name: string, seen: Set<string>): boolean {
    seen.add(className);
    for (const base of classes.bases.get(className)!) {
        const isSkipped = base === "object" || seen.has(base);
        if (isSkipped)
            continue;
        if (!classes.bases.has(base))
            return true;
        if (classes.methods.has(`${base}.${name}`))
            return true;
        if (isNameFixedByBase(classes, base, name, seen))
            return true;
    }
    return false;
}

function listOwnPythonDefinitions(file: string, listing: PythonListing, classes: PythonClassMap): Definition[] {
    const definitions: Definition[] = [];
    for (const { name, line, className } of listing.definitions) {
        const isFixed = className !== null && isNameFixedByBase(classes, className, name, new Set());
        if (!isFixed)
            definitions.push({ file, line, name });
    }
    return definitions;
}

function listReadablePythonFiles(files: string[]): string[] {
    const unparsedPaths = new Set(listUnparsedPythonPaths(files));
    const parsedPaths: string[] = [];
    for (const file of files) {
        if (!unparsedPaths.has(file))
            parsedPaths.push(file);
    }
    return parsedPaths;
}

function listPythonDefinitions(files: string[]): Definition[] {
    const parsedPaths = listReadablePythonFiles(files);
    // with no Python file, start no uv
    if (parsedPaths.length === 0)
        return [];
    const listings = executePythonDefinitionLister(parsedPaths);
    const classes: PythonClassMap = { bases: new Map(), methods: new Set() };
    for (const file of parsedPaths)
        addPythonClasses(classes, listings[file]);
    const definitions: Definition[] = [];
    for (const file of parsedPaths)
        definitions.push(...listOwnPythonDefinitions(file, listings[file], classes));
    return definitions;
}

// A submodule holds a .git file, so it is its own root. One git call per folder takes seconds.
function findRepoRoot(folder: string): string {
    if (existsSync(join(folder, ".git")))
        return folder;
    return findRepoRoot(dirname(folder));
}

function collectFilesByRepo(files: string[]): Map<string, string[]> {
    const filesByRepo = new Map<string, string[]>();
    for (const file of [...files].sort()) {
        const root = findRepoRoot(dirname(file));
        filesByRepo.set(root, [...(filesByRepo.get(root) ?? []), file]);
    }
    return filesByRepo;
}

function isExemptName(name: string): boolean {
    const isMain = name === "main";
    const isDunder = /^__\w+__$/.test(name);
    return isMain || isDunder;
}

function collectByName(definitions: Definition[]): Map<string, Definition[]> {
    const groups = new Map<string, Definition[]>();
    for (const definition of definitions) {
        if (!isExemptName(definition.name))
            groups.set(definition.name, [...(groups.get(definition.name) ?? []), definition]);
    }
    return groups;
}

function buildMessage(repoRoot: string, group: Definition[], index: number): string {
    const otherIndex = index === 0 ? 1 : 0;
    const other = group[otherIndex];
    let place = `${relative(repoRoot, other.file)}:${other.line}`;
    if (group.length > 2)
        place += ` and ${group.length - 2} more`;
    return `${SameNameMessage.Start}\`${group[index].name}\`. The other is at ${place}. Give this function a name that no other function has.`;
}

function addGroupDebts(repoRoot: string, definitions: Definition[], debtsByFile: Map<string, FileDebt>): void {
    for (const group of collectByName(definitions).values()) {
        if (group.length < 2)
            continue;
        for (let i = 0; i < group.length; i++)
            addDebtEntry(debtsByFile.get(group[i].file)!, group[i].line, buildMessage(repoRoot, group, i));
    }
}

export enum DefinitionLanguage {
    TypeScript = "typescript",
    Python = "python",
}

// The type check needs only the files that hold the name, and TypeScript adds their imports.
function listFilesWithText(files: string[], text: string): string[] {
    const filesWithText: string[] = [];
    for (const file of files) {
        if (readFileSync(file, "utf8").includes(text))
            filesWithText.push(file);
    }
    return filesWithText;
}

function listDefinitionsOfLanguage(files: string[], language: DefinitionLanguage, wantedName?: string): Definition[] {
    const languageFiles: string[] = [];
    const isPythonAsked = language === DefinitionLanguage.Python;
    for (const file of files) {
        const isWanted = isPythonAsked ? isPythonFile(file) : file.endsWith(".ts");
        if (isWanted)
            languageFiles.push(file);
    }
    if (isPythonAsked)
        return listPythonDefinitions(languageFiles);
    if (wantedName === undefined)
        return listTypeScriptDefinitions(languageFiles, wantedName);
    return listTypeScriptDefinitions(listFilesWithText(languageFiles, wantedName), wantedName);
}

function listUnexceptedDefinitions(repoRoot: string, definitions: Definition[]): Definition[] {
    const exceptedKeys = new Set<string>();
    for (const { name, file, line } of listTwinExceptions(repoRoot))
        exceptedKeys.add(buildTwinKey(name, file, line));
    const unexcepted: Definition[] = [];
    for (const definition of definitions) {
        const key = buildTwinKey(definition.name, relative(repoRoot, definition.file), definition.line);
        if (!exceptedKeys.has(key))
            unexcepted.push(definition);
    }
    return unexcepted;
}

function listFileDefinitionKeys(repoRoot: string, files: string[]): Set<string> {
    const keys = new Set<string>();
    const pythonFiles: string[] = [];
    for (const file of files) {
        if (isPythonFile(file))
            pythonFiles.push(file);
        else
            addTypeScriptDefinitionKeys(keys, repoRoot, file);
    }
    addPythonDefinitionKeys(keys, repoRoot, listReadablePythonFiles(pythonFiles));
    return keys;
}

function addTypeScriptDefinitionKeys(keys: Set<string>, repoRoot: string, file: string): void {
    const sourceFile = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
    const nameNodes: ts.DeclarationName[] = [];
    addDefinitionNameNodes(ts, nameNodes, sourceFile);
    for (const nameNode of nameNodes)
        keys.add(buildTwinKey(nameNode.getText(), relative(repoRoot, file), getLineOfNode(nameNode)));
}

function addPythonDefinitionKeys(keys: Set<string>, repoRoot: string, files: string[]): void {
    if (files.length === 0)
        return;
    for (const [file, listing] of Object.entries(executePythonDefinitionLister(files))) {
        for (const { name, line } of listing.definitions)
            keys.add(buildTwinKey(name, relative(repoRoot, file), line));
    }
}

function listExceptedFiles(repoRoot: string, exceptions: TwinException[]): string[] {
    const files = new Set<string>();
    for (const { file } of exceptions) {
        const path = join(repoRoot, file);
        const isCodeFile = path.endsWith(".ts") || isPythonFile(path);
        if (isCodeFile && existsSync(path))
            files.add(path);
    }
    return [...files];
}

export interface StaleTwinEntry { exceptionsPath: string; message: string }

// An entry that names no function would hide nothing and say nothing, so the report lists it.
export function listStaleTwinEntries(files: string[]): StaleTwinEntry[] {
    const staleEntries: StaleTwinEntry[] = [];
    for (const repoRoot of collectFilesByRepo(files).keys()) {
        const exceptions = listTwinExceptions(repoRoot);
        const definedKeys = listFileDefinitionKeys(repoRoot, listExceptedFiles(repoRoot, exceptions));
        const messages = new Set<string>();
        for (const { name, file, line } of exceptions) {
            if (!definedKeys.has(buildTwinKey(name, file, line)))
                messages.add(`Stale twinExceptions.json entry: no function \`${name}\` at ${file}:${line}. Correct or remove the entry.`);
        }
        for (const message of messages)
            staleEntries.push({ exceptionsPath: getTwinExceptionsPath(repoRoot), message });
    }
    return staleEntries;
}

// repoRoot is the git root that holds the file: a submodule is its own repo.
export function listDefinitionsOfName(repoRoot: string, name: string, language: DefinitionLanguage): { file: string; line: number }[] {
    if (isExemptName(name))
        return [];
    const files = collectFilesByRepo(listFilesToScan(repoRoot)).get(repoRoot) ?? [];
    const places: { file: string; line: number }[] = [];
    for (const definition of listUnexceptedDefinitions(repoRoot, listDefinitionsOfLanguage(files, language, name))) {
        if (definition.name === name)
            places.push({ file: definition.file, line: definition.line });
    }
    return places;
}

export function addSameFunctionNameDebts(files: string[], debts: (FileDebt | undefined)[]): void {
    const debtsByFile = new Map<string, FileDebt>();
    for (let i = 0; i < files.length; i++) {
        if (debts[i] !== undefined)
            debtsByFile.set(files[i], debts[i]!);
    }
    for (const [repoRoot, repoFiles] of collectFilesByRepo([...debtsByFile.keys()])) {
        // addGroupDebts(repoRoot, listTypeScriptDefinitions(typescriptFiles), debtsByFile);
        // addGroupDebts(repoRoot, listPythonDefinitions(pythonFiles), debtsByFile);
        addGroupDebts(repoRoot, listUnexceptedDefinitions(repoRoot, listDefinitionsOfLanguage(repoFiles, DefinitionLanguage.TypeScript)), debtsByFile);
        addGroupDebts(repoRoot, listUnexceptedDefinitions(repoRoot, listDefinitionsOfLanguage(repoFiles, DefinitionLanguage.Python)), debtsByFile);
    }
}
