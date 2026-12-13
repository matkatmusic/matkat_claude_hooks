import ast
import importlib.util
import json
import os
import sys


def isTypeCheckingBlock(node: ast.AST) -> bool:
    isIf = isinstance(node, ast.If)
    if not isIf:
        return False
    return ast.dump(node.test).find("'TYPE_CHECKING'") >= 0


def isGuardedImportBlock(node: ast.AST) -> bool:
    isTry = isinstance(node, ast.Try)
    if not isTry:
        return False
    for handler in node.handlers:
        isBare = handler.type is None
        if isBare:
            return True
        handlerText = ast.dump(handler.type)
        catchesImport = (
            "'ImportError'" in handlerText or "'ModuleNotFoundError'" in handlerText
        )
        if catchesImport:
            return True
    return False


def listCheckedChildren(node: ast.AST) -> list:
    if isTypeCheckingBlock(node):
        return node.orelse
    if isGuardedImportBlock(node):
        return node.handlers + node.orelse + node.finalbody
    return list(ast.iter_child_nodes(node))


def listImportedNames(node: ast.AST) -> list:
    names = []
    if isinstance(node, ast.Import):
        for alias in node.names:
            names.append(alias.name.split(".")[0])
    isFromImport = isinstance(node, ast.ImportFrom)
    if isFromImport:
        if node.level == 0:
            names.append(node.module.split(".")[0])
    return names


def listImports(tree: ast.AST) -> list:
    imports = []
    openNodes = [tree]
    while openNodes:
        node = openNodes.pop(0)
        for name in listImportedNames(node):
            imports.append((node.lineno, name))
        openNodes.extend(listCheckedChildren(node))
    return imports


# Only the first part of a dotted name: find_spec of "a.b" runs the code of "a".
def isImportable(name: str, projectNames: set) -> bool:
    isProjectName = name in projectNames
    if isProjectName:
        return True
    return importlib.util.find_spec(name) is not None


def listImportFaults(tree: ast.AST, projectNames: set) -> list:
    faults = []
    for line, name in listImports(tree):
        canImport = isImportable(name, projectNames)
        if not canImport:
            faults.append({"line": line, "kind": "import", "name": name})
    return faults


# A decorator such as mock.patch gives the arguments, so a decorated test can run.
def isArgumentRequired(node: ast.AST) -> bool:
    isFunction = isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef))
    if not isFunction:
        return False
    isPlainTest = node.name.startswith("test_") and not node.decorator_list
    if not isPlainTest:
        return False
    positional = node.args.posonlyargs + node.args.args
    hasRequiredPositional = len(positional) > len(node.args.defaults)
    hasRequiredKeyword = None in node.args.kw_defaults
    return hasRequiredPositional or hasRequiredKeyword


def listParameterFaults(tree: ast.Module) -> list:
    faults = []
    for node in tree.body:
        if isArgumentRequired(node):
            faults.append({"line": node.lineno, "kind": "parameter", "name": node.name})
    return faults


# A file that does not parse is reported by the parse check, not here.
def parseSource(source: str) -> ast.Module:
    try:
        return ast.parse(source)
    except SyntaxError:
        return ast.parse("")


def listFileFaults(
    path: str, source: str, projectNames: set, checksParameters: bool
) -> list:
    tree = parseSource(source)
    faults = listImportFaults(tree, projectNames)
    if checksParameters:
        faults.extend(listParameterFaults(tree))
    return faults


def main() -> None:
    request = json.load(sys.stdin)
    projectNames = set(request["projectNames"])
    results = []
    for file in request["files"]:
        # The paths of shared/runPythonTests.py: the folder of the test, then the project folder.
        sys.path[0] = os.path.dirname(file["path"])
        sys.path.insert(1, os.getcwd())
        faults = listFileFaults(
            file["path"], file["source"], projectNames, file["checksParameters"]
        )
        sys.path.pop(1)
        for fault in faults:
            fault["path"] = file["path"]
            results.append(fault)
    print(json.dumps(results))


if __name__ == "__main__":
    main()
