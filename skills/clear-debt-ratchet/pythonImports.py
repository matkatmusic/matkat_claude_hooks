import ast
import json
import sys
from pathlib import Path

from listImportRoots import listSearchFolders
from pythonImportEdits import applyEdits, listImportEdits
from pythonImportNames import listImportStatements, listModuleNames, listOldStems
from pythonModuleUses import listModuleUseEdits
from pythonPatchTargets import formatTargetEdit, listPatchTargets, listPrefixes


def listStartFolders(level: int, importerPath: Path) -> list[Path]:
    if level > 0:
        return [importerPath.parents[level - 1]]
    return listSearchFolders(importerPath)


def findModuleFiles(
    moduleParts: list[str], level: int, importerPath: Path
) -> list[Path]:
    matches = []
    for folder in listStartFolders(level, importerPath):
        modulePath = folder.joinpath(*moduleParts)
        candidates = [modulePath / "__init__.py"]
        # 'from . import x' has no module part: only the package file counts
        if moduleParts:
            candidates.insert(0, modulePath.with_name(f"{modulePath.name}.py"))
        for candidate in candidates:
            isFile = candidate.is_file()
            if isFile:
                if candidate not in matches:
                    matches.append(candidate)
    return matches


def listOldNameMatches(
    statement: ast.Import | ast.ImportFrom, importerPath: Path, oldStems: set[str]
) -> list[tuple[str, list[Path]]]:
    # each name of the statement that can name a renamed file, with its files
    nameMatches = []
    level = getattr(statement, "level", 0)
    for dottedName, checkedParts in listModuleNames(statement):
        isNotOld = oldStems.isdisjoint(checkedParts)
        if isNotOld:
            continue
        matches = findModuleFiles(dottedName.split("."), level, importerPath)
        nameMatches.append((dottedName, matches))
    return nameMatches


def buildNewStems(
    nameMatches: list[tuple[str, list[Path]]], renames: dict[str, str]
) -> tuple[dict[str, str], bool]:
    newStems = {}
    isUnresolved = False
    for dottedName, matches in nameMatches:
        matchCount = len(matches)
        if matchCount != 1:
            isUnresolved = True
            continue
        newPath = renames.get(str(matches[0]))
        if newPath is not None:
            newStems[dottedName] = Path(newPath).stem
    return newStems, isUnresolved


def formatUnresolvedNote(
    statement: ast.stmt, sourceBytes: bytes, shownPath: str
) -> str:
    lineText = sourceBytes.splitlines()[statement.lineno - 1].decode("utf-8")
    return f"leftover: {shownPath}:{statement.lineno}: {lineText.strip()}"


def listStatementEdits(
    tree: ast.Module,
    sourceBytes: bytes,
    statement: ast.Import | ast.ImportFrom,
    importerPath: Path,
    request: dict,
) -> tuple[list[tuple[int, int, bytes]], list[str]]:
    renames = request["renames"]
    nameMatches = listOldNameMatches(statement, importerPath, listOldStems(renames))
    newStems, isUnresolved = buildNewStems(nameMatches, renames)
    notes = []
    if isUnresolved:
        shownPath = importerPath.relative_to(request["repoRoot"]).as_posix()
        notes.append(formatUnresolvedNote(statement, sourceBytes, shownPath))
    # return listImportEdits(tree, sourceBytes, statement, newStems), notes
    return listImportEdits(tree, sourceBytes, statement, newStems) + listModuleUseEdits(tree, sourceBytes, statement, newStems), notes


def listPatchEdits(
    tree: ast.Module, sourceBytes: bytes, importerPath: Path, renames: dict[str, str]
) -> list[tuple[int, int, bytes]]:
    edits = []
    for dottedName, start in listPatchTargets(tree, sourceBytes):
        nameMatches = []
        for prefix in listPrefixes(dottedName):
            matches = findModuleFiles(prefix, 0, importerPath)
            nameMatches.append((".".join(prefix), matches))
        newStems, _ = buildNewStems(nameMatches, renames)
        for oldName, newStem in newStems.items():
            edits.append(formatTargetEdit(start, oldName, newStem))
    return edits


def formatSource(
    pythonFile: dict[str, str], request: dict, unresolvedLines: list[str]
) -> str:
    importerPath = Path(pythonFile["path"])
    tree = ast.parse(pythonFile["source"])
    sourceBytes = pythonFile["source"].encode("utf-8")
    # edits = []
    edits = listPatchEdits(tree, sourceBytes, importerPath, request["renames"])
    for node in listImportStatements(tree):
        statementEdits, notes = listStatementEdits(
            tree, sourceBytes, node, importerPath, request
        )
        edits.extend(statementEdits)
        unresolvedLines.extend(notes)
    newBytes = applyEdits(sourceBytes, edits)
    return newBytes.decode("utf-8")


def formatImports(request: dict) -> dict:
    files = []
    unresolvedLines = []
    for pythonFile in request["files"]:
        source = formatSource(pythonFile, request, unresolvedLines)
        files.append({"path": pythonFile["path"], "source": source})
    return {"files": files, "unresolvedLines": unresolvedLines}


def main() -> None:
    request = json.load(sys.stdin)
    answer = formatImports(request)
    json.dump(answer, sys.stdout)


if __name__ == "__main__":
    main()
