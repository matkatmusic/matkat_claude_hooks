import ast
import json
import re
import sys
from pathlib import Path

from pythonSplitCut import findCutIndex, findMovedEnd
from pythonSplitTexts import formatOwnSources, listFunctionNames
from splitPythonImporters import readImporters
from splitPythonRewrites import formatImporters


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


def formatCut(request: dict, path: Path, newPath: Path) -> dict | None:
    # the new bytes of every changed file; None: the file is left to a helper
    sourceBytes = path.read_bytes()
    statements = findMovedStatements(path, sourceBytes, request["maxFileLines"])
    if statements is None:
        return None
    moved, staying = statements
    movedNames = listFunctionNames(moved)
    importers = readImporters(request["files"], path, movedNames)
    if importers is None:
        return None
    newSources, takenNames = formatImporters(importers, path, newPath, movedNames)
    paths = (path, newPath)
    ownSources = formatOwnSources(sourceBytes, paths, moved, staying, takenNames)
    newSources.update(ownSources)
    return newSources


def splitFile(request: dict) -> str | None:
    path = Path(request["file"]).resolve()
    isTest = path.name.startswith("test_")
    if isTest:
        return None
    if path.name in ("conftest.py", "__init__.py"):
        return None
    newPath = findFreePartPath(path)
    newSources = formatCut(request, path, newPath)
    if newSources is None:
        return None
    for changedPath, newBytes in newSources.items():
        changedPath.write_bytes(newBytes)
    return str(Path(request["file"]).with_name(newPath.name))


def main() -> None:
    request = json.load(sys.stdin)
    json.dump({"newPath": splitFile(request)}, sys.stdout)


if __name__ == "__main__":
    main()
