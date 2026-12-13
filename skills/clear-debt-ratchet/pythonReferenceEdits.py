import ast

from pythonImportEdits import formatEdit, listLineStarts


def isAllAssignment(node: ast.AST) -> bool:
    targets = []
    if isinstance(node, ast.Assign):
        targets = node.targets
    if isinstance(node, (ast.AugAssign, ast.AnnAssign)):
        targets = [node.target]
    for target in targets:
        if isinstance(target, ast.Name):
            if target.id == "__all__":
                return True
    return False


def listAllEntryEdits(
    assignment: ast.stmt, sourceBytes: bytes, oldName: str, newName: str
) -> list[tuple[int, int, bytes]]:
    lineStarts = listLineStarts(sourceBytes)
    edits = []
    for constant in ast.walk(assignment):
        if isinstance(constant, ast.Constant):
            if constant.value == oldName:
                start, end, _ = formatEdit(lineStarts, constant, "")
                nameStart = sourceBytes.index(oldName.encode(), start, end)
                nameEnd = nameStart + len(oldName.encode())
                edits.append((nameStart, nameEnd, newName.encode()))
    return edits


def listReferenceEdits(
    tree: ast.Module, sourceBytes: bytes, oldName: str, newName: str
) -> list[tuple[int, int, bytes]]:
    # every use of the name, and its __all__ entry
    lineStarts = listLineStarts(sourceBytes)
    edits = []
    for node in ast.walk(tree):
        if isinstance(node, ast.Name):
            if node.id == oldName:
                edits.append(formatEdit(lineStarts, node, newName))
        isAll = isAllAssignment(node)
        if isAll:
            edits.extend(listAllEntryEdits(node, sourceBytes, oldName, newName))
    return edits
