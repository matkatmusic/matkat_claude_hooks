import ast

from pythonImportEdits import formatEdit, listLineStarts
from pythonReferenceEdits import isAllAssignment, listAllEntryEdits


def listScopeTypes() -> tuple[type, ...]:
    return (
        ast.FunctionDef,
        ast.AsyncFunctionDef,
        ast.Lambda,
        ast.ListComp,
        ast.SetComp,
        ast.DictComp,
        ast.GeneratorExp,
    )


def listArgumentNames(scope: ast.AST) -> list[str]:
    names = []
    functionTypes = (ast.FunctionDef, ast.AsyncFunctionDef, ast.Lambda)
    if isinstance(scope, functionTypes):
        for node in ast.walk(scope.args):
            if isinstance(node, ast.arg):
                names.append(node.arg)
    return names


def listOwnNodes(scope: ast.AST) -> list[ast.AST]:
    # the nodes of one scope, without the insides of the scopes nested in it
    pending = list(ast.iter_child_nodes(scope))
    nodes = []
    while pending:
        node = pending.pop()
        nodes.append(node)
        if not isinstance(node, listScopeTypes()):
            pending.extend(ast.iter_child_nodes(node))
    return nodes


def listBoundNames(node: ast.AST) -> list[str]:
    definitionTypes = (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)
    if isinstance(node, ast.Name):
        if not isinstance(node.ctx, ast.Load):
            return [node.id]
    if isinstance(node, definitionTypes):
        return [node.name]
    if isinstance(node, ast.ExceptHandler):
        if node.name is not None:
            return [node.name]
    return []


def isBoundInScope(scope: ast.AST, oldName: str) -> bool:
    names = listArgumentNames(scope)
    for node in listOwnNodes(scope):
        names.extend(listBoundNames(node))
    return oldName in names


def listUseNames(node: ast.AST, oldName: str, isShadowed: bool) -> list[ast.Name]:
    # a name that a function binds itself is not the module
    uses = []
    if isinstance(node, listScopeTypes()):
        isShadowed = isShadowed or isBoundInScope(node, oldName)
    if isinstance(node, ast.Name):
        if node.id == oldName:
            if not isShadowed:
                uses.append(node)
    for child in ast.iter_child_nodes(node):
        uses.extend(listUseNames(child, oldName, isShadowed))
    return uses


def listScopedNameEdits(
    tree: ast.Module, sourceBytes: bytes, oldName: str, newName: str
) -> list[tuple[int, int, bytes]]:
    lineStarts = listLineStarts(sourceBytes)
    edits = []
    for name in listUseNames(tree, oldName, False):
        edits.append(formatEdit(lineStarts, name, newName))
    for node in ast.walk(tree):
        if isAllAssignment(node):
            edits.extend(listAllEntryEdits(node, sourceBytes, oldName, newName))
    return edits


def formatModulePrefix(statement: ast.Import | ast.ImportFrom) -> str:
    if isinstance(statement, ast.ImportFrom):
        if statement.module is not None:
            return f"{statement.module}."
    return ""


def listModuleUseEdits(
    tree: ast.Module,
    sourceBytes: bytes,
    statement: ast.Import | ast.ImportFrom,
    newStems: dict[str, str],
) -> list[tuple[int, int, bytes]]:
    # a bare imported name is the module: each of its uses gets the new name
    prefix = formatModulePrefix(statement)
    edits = []
    for alias in statement.names:
        newStem = newStems.get(prefix + alias.name)
        isBareName = alias.asname is None and "." not in alias.name
        if newStem is not None:
            if isBareName:
                edits.extend(listScopedNameEdits(tree, sourceBytes, alias.name, newStem))
    return edits
