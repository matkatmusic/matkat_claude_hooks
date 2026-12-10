// A rename unit is a listed file and its test files. Units that get the same new name form a group.
import { existsSync } from "node:fs";
import { addRename, listFilesToRename } from "./renameList.ts";

export interface RenameUnit {
    listedPath: string;
    renames: Map<string, string>;
}

export interface NameGroup {
    newPaths: string[];
    listedPaths: string[];
    units: RenameUnit[];
}

interface NameClash {
    newPath: string;
    oldPaths: Set<string>;
    unitIndexes: Set<number>;
}

interface UnitGroup {
    newPaths: string[];
    unitIndexes: Set<number>;
}

function findOwnerPath(listedPath: string, filesByListedPath: Map<string, string[]>): string | undefined {
    for (const [otherPath, files] of filesByListedPath) {
        const isOtherPath = otherPath !== listedPath;
        if (isOtherPath) {
            const isTestFileOfOther = files.includes(listedPath);
            if (isTestFileOfOther)
                return otherPath;
        }
    }
    return undefined;
}

// A listed test file belongs to its listed source file, so the pair is one unit.
function findRootPath(listedPath: string, filesByListedPath: Map<string, string[]>): string {
    let rootPath = listedPath;
    let ownerPath = findOwnerPath(rootPath, filesByListedPath);
    while (ownerPath !== undefined) {
        rootPath = ownerPath;
        ownerPath = findOwnerPath(rootPath, filesByListedPath);
    }
    return rootPath;
}

function listFilesByListedPath(listedPaths: string[], repoRoots: Map<string, string>): Map<string, string[]> {
    const filesByListedPath = new Map<string, string[]>();
    for (const listedPath of listedPaths) {
        const listedExists = existsSync(listedPath);
        if (!listedExists)
            throw new Error(`The debt log names a file that does not exist: ${listedPath}. Run debtRatchetReport.ts again.`);
        filesByListedPath.set(listedPath, listFilesToRename(listedPath, repoRoots));
    }
    return filesByListedPath;
}

function findOrCreateUnit(unitsByRootPath: Map<string, RenameUnit>, rootPath: string): RenameUnit {
    const knownUnit = unitsByRootPath.get(rootPath);
    if (knownUnit !== undefined)
        return knownUnit;
    const newUnit: RenameUnit = { listedPath: rootPath, renames: new Map<string, string>() };
    unitsByRootPath.set(rootPath, newUnit);
    return newUnit;
}

export function listRenameUnits(listedPaths: string[], repoRoots: Map<string, string> = new Map()): RenameUnit[] {
    const filesByListedPath = listFilesByListedPath(listedPaths, repoRoots);
    const unitsByRootPath = new Map<string, RenameUnit>();
    for (const [listedPath, files] of filesByListedPath) {
        const unit = findOrCreateUnit(unitsByRootPath, findRootPath(listedPath, filesByListedPath));
        for (const oldPath of files)
            addRename(unit.renames, oldPath);
    }
    return [...unitsByRootPath.values()];
}

function addRenameToClashes(clashesByLowerPath: Map<string, NameClash>, unitIndex: number, oldPath: string, newPath: string): void {
    const lowerNewPath = newPath.toLowerCase();
    const clash = clashesByLowerPath.get(lowerNewPath) ?? { newPath, oldPaths: new Set<string>(), unitIndexes: new Set<number>() };
    clashesByLowerPath.set(lowerNewPath, clash);
    clash.oldPaths.add(oldPath);
    clash.unitIndexes.add(unitIndex);
}

// macOS ignores letter case, so two new paths that differ only in case are one name.
function listNameClashes(units: RenameUnit[]): NameClash[] {
    const clashesByLowerPath = new Map<string, NameClash>();
    for (const [unitIndex, unit] of units.entries()) {
        for (const [oldPath, newPath] of unit.renames)
            addRenameToClashes(clashesByLowerPath, unitIndex, oldPath, newPath);
    }
    const clashes: NameClash[] = [];
    for (const clash of clashesByLowerPath.values()) {
        const isClash = clash.oldPaths.size > 1;
        if (isClash)
            clashes.push(clash);
    }
    return clashes;
}

function isSharingIndex(first: Set<number>, second: Set<number>): boolean {
    for (const index of first) {
        const isInSecond = second.has(index);
        if (isInSecond)
            return true;
    }
    return false;
}

function mergeUnitGroup(target: UnitGroup, source: UnitGroup): void {
    target.newPaths.push(...source.newPaths);
    for (const index of source.unitIndexes)
        target.unitIndexes.add(index);
}

// Clashes that share a unit are one group, also when the link goes through a third unit.
function mergeClashesIntoUnitGroups(clashes: NameClash[]): UnitGroup[] {
    const unitGroups: UnitGroup[] = [];
    for (const clash of clashes) {
        const merged: UnitGroup = { newPaths: [clash.newPath], unitIndexes: new Set(clash.unitIndexes) };
        for (const unitGroup of [...unitGroups]) {
            const isLinked = isSharingIndex(unitGroup.unitIndexes, merged.unitIndexes);
            if (isLinked) {
                unitGroups.splice(unitGroups.indexOf(unitGroup), 1);
                mergeUnitGroup(merged, unitGroup);
            }
        }
        unitGroups.push(merged);
    }
    return unitGroups;
}

function buildNameGroup(units: RenameUnit[], unitGroup: UnitGroup): NameGroup {
    const groupUnits: RenameUnit[] = [];
    const listedPaths: string[] = [];
    for (const [index, unit] of units.entries()) {
        const isInGroup = unitGroup.unitIndexes.has(index);
        if (isInGroup) {
            groupUnits.push(unit);
            listedPaths.push(unit.listedPath);
        }
    }
    return { newPaths: unitGroup.newPaths, listedPaths, units: groupUnits };
}

function listCleanRenames(units: RenameUnit[], groupedIndexes: Set<number>): Map<string, string> {
    const cleanRenames = new Map<string, string>();
    for (const [unitIndex, unit] of units.entries()) {
        const isGrouped = groupedIndexes.has(unitIndex);
        if (!isGrouped) {
            for (const [oldPath, newPath] of unit.renames)
                cleanRenames.set(oldPath, newPath);
        }
    }
    return cleanRenames;
}

// The clean renames have a new name of their own. A group does not get renamed here.
export function splitUnitsByNameClash(units: RenameUnit[]): { cleanRenames: Map<string, string>; groups: NameGroup[] } {
    const unitGroups = mergeClashesIntoUnitGroups(listNameClashes(units));
    const groupedIndexes = new Set<number>();
    const groups: NameGroup[] = [];
    for (const unitGroup of unitGroups) {
        groups.push(buildNameGroup(units, unitGroup));
        for (const index of unitGroup.unitIndexes)
            groupedIndexes.add(index);
    }
    return { cleanRenames: listCleanRenames(units, groupedIndexes), groups };
}
