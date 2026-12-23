import ast
import functools
import json
import re
import sys
from pathlib import Path

from pythonSplitPicker import selectClosedSet
from pythonSplitCut import findCutIndex, findMovedEnd, listSelfContainedHelpers, listStatementsWithout
# from pythonSplitTexts import formatOwnSources, listFunctionNames
from pythonSplitTexts import containsEmptiedElseBlock, formatOwnSources, listFunctionNames, listMovedImportNames
from splitPythonImporters import readImporters
from splitPythonRewrites import formatImporters
# from splitPythonUses import isCopiedAlone, listModuleUses
from splitPythonUses import isCopiedAlone, listModuleUses, listStringNames


def findFreePartPath(path: Path) -> Path:
    stem = re.sub(r"Part\d+$", "", path.stem)
    partNumber = 2
    while True:
        newPath = path.with_name(f"{stem}Part{partNumber}.py")
        testPath = path.with_name(f"test_{newPath.name}")
        folder = newPath.with_suffix("")
        isTaken = any([newPath.exists(), testPath.exists(), folder.exists()])
        if not isTaken:
            return newPath
        partNumber += 1


def isBlockedFile(sourceBytes: bytes, path: Path, body: list) -> bool:
    # a star import hides names; a script in a package cannot take a relative import
    isStar = re.search(rb"^from .* import \*", sourceBytes, re.MULTILINE)
    if isStar:
        return True
    isPackage = path.with_name("__init__.py").exists()
    if not isPackage:
        return False
    return findMovedEnd(body) < len(body)


def findMovedStatements(
    path: Path, sourceBytes: bytes, maxFileLines: int
) -> tuple[list, list] | None:
    lines = sourceBytes.decode("utf-8").splitlines()
    body = ast.parse(sourceBytes).body
    index = findCutIndex(body, lines, maxFileLines)
    if index == 0:
        return None
    isBlocked = isBlockedFile(sourceBytes, path, body)
    if isBlocked:
        return None
    movedEnd = findMovedEnd(body)
    return body[index:movedEnd], body[:index] + body[movedEnd:]


def listCallerNames(sourceBytes: bytes, statements: tuple, usedOnModule: set | None) -> set[str]:
    # a name that stays importable from the cut file keeps its callers, so a patch of it still reaches them
    moved, staying = statements
    callerNames = listFunctionNames(moved) | listMovedImportNames(sourceBytes, moved, staying)
    return callerNames - (usedOnModule or set())


def listImportBackUses(filePaths: list[str], path: Path) -> tuple[set, set] | None:
    # an attribute read is rewritten, so only a string read or a replaced name needs the import back
    uses = listModuleUses(filePaths, path)
    if uses is None:
        return None
    _, replacedNames = uses
    return listStringNames(filePaths, path) | replacedNames, replacedNames


# def formatSources(
#     request: dict, path: Path, newPath: Path, sourceBytes: bytes, statements: tuple
def formatSources(
    request: dict, path: Path, newPath: Path, sourceBytes: bytes, statements: tuple, usedOnModule: set | None = None
) -> dict | None:
    # usedOnModule None: an attribute use of a moved name refuses the file
    moved, staying = statements
    if containsEmptiedElseBlock(staying, moved):
        return None
    movedNames = listFunctionNames(moved)
    # importers = readImporters(request["files"], path, movedNames)
    importers = readImporters(request["files"], path, movedNames if usedOnModule is None else set())
    if importers is None:
        return None
    # newSources, takenNames = formatImporters(importers, path, newPath, movedNames)
    newSources, takenNames = formatImporters(importers, path, newPath, listCallerNames(sourceBytes, statements, usedOnModule))
    paths = (path, newPath)
    # ownSources = formatOwnSources(sourceBytes, paths, moved, staying, takenNames)
    ownSources = formatOwnSources(sourceBytes, paths, moved, staying, takenNames, usedOnModule or set())
    newSources.update(ownSources)
    return newSources


def formatCut(request: dict, path: Path, newPath: Path) -> dict | None:
    # the new bytes of every changed file; None: the file is left to a helper
    sourceBytes = path.read_bytes()
    statements = findMovedStatements(path, sourceBytes, request["maxFileLines"])
    if statements is None:
        return None
    newSources = formatSources(request, path, newPath, sourceBytes, statements)
    isHelperFile = sourceBytes.startswith(b"# test-helpers\n")
    if newSources is not None and isHelperFile:
        newSources[newPath] = b"# test-helpers\n" + newSources[newPath]
    return newSources


def findHelperPath(path: Path) -> Path:
    stem = re.sub(r"Part\d+$", "", path.stem).removeprefix("test_")
    return path.with_name(f"{stem}TestHelpers.py")


def formatHelperCut(request: dict, path: Path, helperPath: Path) -> dict | None:
    # the plain functions of a test file go to one helper file, so a cut finds no helper that stays
    isTestFile = path.name.startswith("test_")
    if not isTestFile or helperPath.exists():
        return None
    sourceBytes = path.read_bytes()
    body = ast.parse(sourceBytes).body
    helpers = listSelfContainedHelpers(body)
    isBlocked = not helpers or isBlockedFile(sourceBytes, path, body)
    if isBlocked:
        return None
    staying = listStatementsWithout(body, helpers)
    newSources = formatSources(request, path, helperPath, sourceBytes, (helpers, staying))
    if newSources is not None:
        newSources[helperPath] = b"# test-helpers\n" + newSources[helperPath]
    return newSources


def countSplitLines(sourceBytes: bytes, paths: tuple, usedOnModule: set, moved: list, staying: list) -> tuple[int, int]:
    oldPath, newPath = paths
    ownSources = formatOwnSources(sourceBytes, paths, moved, staying, usedOnModule, usedOnModule)
    return len(ownSources[oldPath].splitlines()), len(ownSources[newPath].splitlines())


def addHelperHeader(newSources: dict, newPath: Path, sourceBytes: bytes) -> dict:
    isHelperFile = sourceBytes.startswith(b"# test-helpers\n")
    if isHelperFile:
        newSources[newPath] = b"# test-helpers\n" + newSources[newPath]
    return newSources


def isShorterText(newBytes: bytes, oldBytes: bytes) -> bool:
    return len(newBytes.splitlines()) < len(oldBytes.splitlines())


def formatPickedCut(request: dict, path: Path, newPath: Path, uses: tuple) -> dict | None:
    # one part of a source file; None: no safe set of definitions makes the file shorter
    usedOnModule, replacedNames = uses
    sourceBytes = path.read_bytes()
    body = ast.parse(sourceBytes).body
    if isBlockedFile(sourceBytes, path, body):
        return None

    countCutLines = functools.partial(countSplitLines, sourceBytes, (path, newPath), usedOnModule)
    statements = selectClosedSet(body, replacedNames, request["maxFileLines"], countCutLines)
    if statements is None:
        return None
    newSources = formatSources(request, path, newPath, sourceBytes, statements, usedOnModule)
    isShorter = newSources and isShorterText(newSources[path], sourceBytes)
    return addHelperHeader(newSources, newPath, sourceBytes) if isShorter else None


def isLongFile(path: Path, maxFileLines: int) -> bool:
    return len(path.read_bytes().splitlines()) > maxFileLines


def resetFiles(originals: dict) -> None:
    # a file that did not exist before the cut goes away again
    for path, sourceBytes in originals.items():
        if sourceBytes is None:
            path.unlink()
        else:
            path.write_bytes(sourceBytes)


def splitSourceFile(request: dict, path: Path) -> list[Path]:
    # cuts parts until the file is at the limit; [] and no changed file when it cannot get there
    # uses = listModuleUses(request["files"], path)
    uses = listImportBackUses(request["files"], path)
    if uses is None:
        return []
    originals = {}
    newPaths = []
    while isLongFile(path, request["maxFileLines"]):
        newPath = findFreePartPath(path)
        newSources = formatPickedCut(request, path, newPath, uses)
        if newSources is None:
            resetFiles(originals)
            return []
        writeSources(newSources, originals)
        newPaths.append(newPath)
    return newPaths


def writeSources(newSources: dict, originals: dict) -> None:
    # originals keeps the first bytes of each file, so a refused split can put them back
    for changedPath, newBytes in newSources.items():
        if changedPath not in originals:
            originals[changedPath] = changedPath.read_bytes() if changedPath.exists() else None
        changedPath.write_bytes(newBytes)


# Old lines:
# def splitFile(request: dict) -> str | None:
#         return None
#         return None
#     return str(Path(request["file"]).with_name(newPath.name))
def splitFile(request: dict) -> list[str]:
    path = Path(request["file"]).resolve()
    if path.name in ("conftest.py", "__init__.py"):
        return []
    if isCopiedAlone(request["files"], path):
        return []
    isTestFile = path.name.startswith("test_")
    if isTestFile:
        return splitTestFile(request, path)
    return listRequestPaths(request, splitSourceFile(request, path))


def listRequestPaths(request: dict, newPaths: list[Path]) -> list[str]:
    # the folder as the caller wrote it, not the resolved one
    requestPaths = []
    for newPath in newPaths:
        requestPaths.append(str(Path(request["file"]).with_name(newPath.name)))
    return requestPaths


def splitTestFile(request: dict, path: Path) -> list[str]:
    newPath = findFreePartPath(path)
    newSources = formatCut(request, path, newPath)
    if newSources is None:
        newPath = findHelperPath(path)
        newSources = formatHelperCut(request, path, newPath)
    if newSources is None:
        return []
    for changedPath, newBytes in newSources.items():
        changedPath.write_bytes(newBytes)
    return listRequestPaths(request, [newPath])


def main() -> None:
    request = json.load(sys.stdin)
    # json.dump({"newPath": splitFile(request)}, sys.stdout)
    json.dump({"newPaths": splitFile(request)}, sys.stdout)


if __name__ == "__main__":
    main()
