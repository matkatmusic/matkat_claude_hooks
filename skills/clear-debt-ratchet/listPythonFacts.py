import ast
import json
import sys
from pathlib import Path

from listImportRoots import listSearchFolders
from listPythonValues import listExportedValues


def appendFunctionName(functionNames: list[str], prefix: str, node: ast.stmt) -> None:
    isFunction = isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef))
    if isFunction:
        isDunder = node.name.startswith("__")
        if not isDunder:
            functionNames.append(f"{prefix}{node.name}")


def listFunctionNames(tree: ast.Module) -> list[str]:
    functionNames = []
    for node in tree.body:
        appendFunctionName(functionNames, "", node)
        if isinstance(node, ast.ClassDef):
            for member in node.body:
                appendFunctionName(functionNames, f"{node.name}.", member)
    return functionNames


def isImportWorkNode(node: ast.stmt) -> bool:
    # ponytail: misses work inside an assignment, such as server = startServer()
    workTypes = (ast.For, ast.AsyncFor, ast.While, ast.With, ast.AsyncWith, ast.Try)
    isWork = isinstance(node, workTypes)
    if isWork:
        return True
    if isinstance(node, ast.Expr):
        return isinstance(node.value, ast.Call)
    return False


def containsImportWork(tree: ast.Module) -> bool:
    for node in tree.body:
        isWork = isImportWorkNode(node)
        if isWork:
            return True
    return False


def findModuleFile(searchFolders: list[Path], moduleName: str) -> str | None:
    nameParts = moduleName.split(".")
    for folder in searchFolders:
        modulePath = folder.joinpath(*nameParts)
        for candidate in (
            modulePath.with_name(f"{modulePath.name}.py"),
            modulePath / "__init__.py",
        ):
            isFile = candidate.is_file()
            if isFile:
                return str(candidate)
    return None


def listModuleNames(node: ast.AST) -> list[str]:
    moduleNames = []
    if isinstance(node, ast.Import):
        for alias in node.names:
            moduleNames.append(alias.name)
    if isinstance(node, ast.ImportFrom):
        packageName = node.module or ""
        moduleNames.append(packageName)
        for alias in node.names:
            moduleNames.append(f"{packageName}.{alias.name}")
    return moduleNames


def listBaseFolders(importerPath: Path, node: ast.AST) -> list[Path]:
    if isinstance(node, ast.ImportFrom):
        if node.level > 0:
            return [importerPath.parents[node.level - 1]]
    return listSearchFolders(importerPath)


def listImportedFiles(importerPath: Path, tree: ast.Module) -> list[str]:
    importedFiles = set()
    for node in ast.walk(tree):
        for moduleName in listModuleNames(node):
            moduleFile = findModuleFile(listBaseFolders(importerPath, node), moduleName)
            if moduleFile is not None:
                importedFiles.add(moduleFile)
    return sorted(importedFiles)


def buildFactsOfFile(filePath: str) -> dict | None:
    importerPath = Path(filePath)
    try:
        sourceBytes = importerPath.read_bytes()
    # a helper removed or moved it after the listing
    except (FileNotFoundError, NotADirectoryError, IsADirectoryError):
        return None
    tree = ast.parse(sourceBytes, filePath)
    return {
        "functionNames": listFunctionNames(tree),
        "hasImportWork": containsImportWork(tree),
        "importedFiles": listImportedFiles(importerPath, tree),
        "exportedValues": listExportedValues(tree),
    }


def main() -> None:
    request = json.load(sys.stdin)
    factsByPath = {}
    for filePath in request["files"]:
        facts = buildFactsOfFile(filePath)
        if facts is not None:
            factsByPath[filePath] = facts
    print(json.dumps(factsByPath))


if __name__ == "__main__":
    main()
