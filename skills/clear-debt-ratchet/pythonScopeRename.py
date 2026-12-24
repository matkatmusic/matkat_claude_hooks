import ast
import re
from pathlib import Path

from listedFiles import readBytesOrEmpty
from pythonImportEdits import formatEdit, listLineStarts
from pythonNameChecks import RefusedRenameError, findBoundName, validateDecorators


def getFunctionTypes() -> tuple[type, ...]:
    return (ast.FunctionDef, ast.AsyncFunctionDef)


def getScopeTypes() -> tuple[type, ...]:
    comprehensions = (ast.ListComp, ast.SetComp, ast.DictComp, ast.GeneratorExp)
    return getFunctionTypes() + (ast.Lambda, ast.ClassDef) + comprehensions


def findDefinedName(node: ast.AST) -> str | None:
    if isinstance(node, getFunctionTypes()):
        return node.name
    if isinstance(node, ast.Assign):
        if isinstance(node.value, ast.Lambda):
            if isinstance(node.targets[0], ast.Name):
                return node.targets[0].id
    return None


def listOwnNodes(scope: ast.AST) -> list[ast.AST]:
    # the nodes of one scope: an inner scope is listed, and its inside is not
    nodes = []
    workList = list(ast.iter_child_nodes(scope))
    while workList:
        node = workList.pop(0)
        nodes.append(node)
        if not isinstance(node, getScopeTypes()):
            workList.extend(ast.iter_child_nodes(node))
    return nodes


def findNameOfNode(node: ast.AST) -> str | None:
    if isinstance(node, ast.alias):
        return node.asname or node.name.split(".")[0]
    if isinstance(node, ast.Name):
        return node.id
    return findBoundName(node)


def listBindings(scope: ast.AST, name: str) -> list[ast.AST]:
    bindings = []
    for node in listOwnNodes(scope):
        isUse = isinstance(node, ast.Name) and isinstance(node.ctx, ast.Load)
        if not isUse:
            if findNameOfNode(node) == name:
                bindings.append(node)
    return bindings


def listScopeUses(scope: ast.AST, name: str) -> list[ast.Name]:
    uses = []
    for node in listOwnNodes(scope):
        if isinstance(node, ast.Name):
            if node.id == name:
                uses.append(node)
        if isinstance(node, getScopeTypes()):
            if not listBindings(node, name):
                uses.extend(listScopeUses(node, name))
    return uses


def listDefinitions(tree: ast.Module, name: str) -> list[tuple[ast.stmt, ast.AST]]:
    # each definition with the module, function or class that holds it
    definitions = []
    workList = [tree]
    while workList:
        owner = workList.pop(0)
        for node in listOwnNodes(owner):
            if findDefinedName(node) == name:
                definitions.append((node, owner))
            if isinstance(node, getScopeTypes()):
                workList.append(node)
    return definitions


def formatDefinitionName(
    sourceBytes: bytes, node: ast.stmt, oldName: str, newName: str
) -> tuple[int, int, bytes]:
    lineStarts = listLineStarts(sourceBytes)
    start, _, _ = formatEdit(lineStarts, node, "")
    # "def" holds the letters of a short name, so the search needs the keyword
    pattern = re.compile(rb"def\s+" + re.escape(oldName.encode()) + rb"\b")
    match = pattern.search(sourceBytes, start)
    assert match is not None
    return (match.end() - len(oldName.encode()), match.end(), newName.encode())


def validateNameIsUnused(nodes: list[ast.AST], newName: str, path: Path) -> None:
    for node in nodes:
        isAttribute = isinstance(node, ast.Attribute) and node.attr == newName
        if isAttribute:
            raise RefusedRenameError(f"{path} already has the name {newName}")
        if findNameOfNode(node) == newName:
            raise RefusedRenameError(f"{path} already has the name {newName}")


def validateNestedName(
    request: dict, tree: ast.Module, node: ast.stmt, owner: ast.AST
) -> None:
    oldName, newName = request["oldName"], request["newName"]
    path = Path(request["file"])
    targets = node.targets if isinstance(node, ast.Assign) else []
    for binding in listBindings(owner, oldName):
        if binding not in [node, *targets]:
            raise RefusedRenameError(
                f"{path} binds {oldName} a second time. Rename it by hand."
            )
    validateNameIsNotDeclared(owner, oldName, path)
    validateNameIsUnused(list(ast.walk(owner)) + listOwnNodes(tree), newName, path)


def validateNameIsNotDeclared(owner: ast.AST, oldName: str, path: Path) -> None:
    for inner in ast.walk(owner):
        if isinstance(inner, (ast.Global, ast.Nonlocal)):
            if oldName in inner.names:
                raise RefusedRenameError(f"{oldName} is nonlocal or global in {path}")


def listNestedEdits(
    request: dict, tree: ast.Module, sourceBytes: bytes, node: ast.stmt, owner: ast.AST
) -> list[tuple[int, int, bytes]]:
    validateNestedName(request, tree, node, owner)
    oldName, newName = request["oldName"], request["newName"]
    lineStarts = listLineStarts(sourceBytes)
    edits = []
    if isinstance(node, getFunctionTypes()):
        edits.append(formatDefinitionName(sourceBytes, node, oldName, newName))
    for use in listScopeUses(owner, oldName):
        edits.append(formatEdit(lineStarts, use, newName))
    return edits


def isOwnAttribute(node: ast.Attribute, className: str) -> bool:
    if not isinstance(node.value, ast.Name):
        return False
    return node.value.id in ["self", "cls", className]


def validateAttributeIsOwn(
    other: ast.AST, oldName: str, owner: ast.ClassDef, path: Path
) -> None:
    isOldAttribute = isinstance(other, ast.Attribute) and other.attr == oldName
    if isOldAttribute:
        isOwnUse = other in ast.walk(owner) and isOwnAttribute(other, owner.name)
        if not isOwnUse:
            raise RefusedRenameError(
                f"{path} uses .{oldName} of an unknown object. Rename it by hand."
            )


def validateNodeIsOwnUse(
    other: ast.AST, request: dict, node: ast.stmt, owner: ast.ClassDef, path: Path
) -> None:
    oldName = request["oldName"]
    validateAttributeIsOwn(other, oldName, owner, path)
    isOtherMethod = other is not node and isinstance(other, getFunctionTypes())
    if isOtherMethod and other.name == oldName:
        raise RefusedRenameError(
            f"{path} defines {oldName} a second time. Rename it by hand."
        )


def validateNoOtherUse(
    request: dict, tree: ast.Module, node: ast.stmt, owner: ast.ClassDef
) -> None:
    # Python cannot know the type of obj in obj.name, so such a method stays
    definingPath = Path(request["file"]).resolve()
    for filePath in request["files"]:
        path = Path(filePath).resolve()
        sourceBytes = readBytesOrEmpty(path)
        if request["oldName"].encode() not in sourceBytes:
            continue
        isDefining = path == definingPath
        otherTree = tree if isDefining else ast.parse(sourceBytes.decode("utf-8"))
        for other in ast.walk(otherTree):
            validateNodeIsOwnUse(other, request, node, owner, path)


def validateClassHasNoBase(owner: ast.ClassDef, oldName: str) -> None:
    baseNames = []
    for base in owner.bases:
        baseNames.append(ast.unparse(base))
    isWithoutBase = baseNames in [[], ["object"]]
    if not isWithoutBase:
        raise RefusedRenameError(
            f"{owner.name} has a base class that can use {oldName}. Rename it by hand."
        )


def validateMethodName(
    request: dict, tree: ast.Module, node: ast.stmt, owner: ast.ClassDef
) -> None:
    oldName = request["oldName"]
    if not isinstance(node, getFunctionTypes()):
        raise RefusedRenameError(f"{oldName} is a lambda of a class. Rename it by hand.")
    validateClassHasNoBase(owner, oldName)
    validateNoOtherUse(request, tree, node, owner)
    path = Path(request["file"])
    validateNameIsUnused(list(ast.walk(owner)), request["newName"], path)


def listMethodEdits(
    request: dict,
    tree: ast.Module,
    sourceBytes: bytes,
    node: ast.stmt,
    owner: ast.ClassDef,
) -> list[tuple[int, int, bytes]]:
    validateMethodName(request, tree, node, owner)
    oldName, newName = request["oldName"], request["newName"]
    edits = [formatDefinitionName(sourceBytes, node, oldName, newName)]
    edits.extend(listClassUseEdits(sourceBytes, owner, oldName, newName))
    return edits


def listClassUseEdits(
    sourceBytes: bytes, owner: ast.ClassDef, oldName: str, newName: str
) -> list[tuple[int, int, bytes]]:
    lineStarts = listLineStarts(sourceBytes)
    edits = []
    for other in ast.walk(owner):
        isOldAttribute = isinstance(other, ast.Attribute) and other.attr == oldName
        if isOldAttribute:
            _, end, _ = formatEdit(lineStarts, other, "")
            edits.append((end - len(oldName.encode()), end, newName.encode()))
    for use in listOwnNodes(owner):
        isOldName = isinstance(use, ast.Name) and use.id == oldName
        if isOldName:
            edits.append(formatEdit(lineStarts, use, newName))
    return edits


def findPickedDefinition(
    request: dict, tree: ast.Module
) -> tuple[ast.stmt, ast.AST]:
    oldName, line = request["oldName"], request.get("line")
    picked = []
    for node, owner in listDefinitions(tree, oldName):
        if line is None or node.lineno == line:
            picked.append((node, owner))
    if not picked:
        raise RefusedRenameError(f"{request['file']} exports no function {oldName}")
    if len(picked) > 1:
        raise RefusedRenameError(
            f"{request['file']} has {oldName} more than once: give the line"
        )
    return picked[0]


def findScopeEdits(
    request: dict, tree: ast.Module, sourceBytes: bytes, topLevel: list[ast.stmt]
) -> list[tuple[int, int, bytes]] | None:
    # None: the pick is a top-level function, so the importer path renames it
    if request.get("line") is None and topLevel:
        return None
    node, owner = findPickedDefinition(request, tree)
    if node in topLevel:
        return None
    if not request["newName"].isidentifier():
        raise RefusedRenameError(f"{request['newName']} is not a Python name.")
    if isinstance(node, getFunctionTypes()):
        validateDecorators(sourceBytes.decode("utf-8"), [node], request["oldName"])
    if isinstance(owner, ast.ClassDef):
        return listMethodEdits(request, tree, sourceBytes, node, owner)
    return listNestedEdits(request, tree, sourceBytes, node, owner)
