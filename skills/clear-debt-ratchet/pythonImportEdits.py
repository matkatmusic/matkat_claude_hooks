import ast
import re

# an edit is (start byte, end byte, new bytes)


def listLineStarts(sourceBytes: bytes) -> list[int]:
    lineStarts = [0]
    for line in sourceBytes.splitlines(keepends=True):
        lineStarts.append(lineStarts[-1] + len(line))
    return lineStarts


def formatEdit(lineStarts: list[int], node: ast.AST, newText: str) -> tuple[int, int, bytes]:
    start = lineStarts[node.lineno - 1] + node.col_offset
    end = lineStarts[node.end_lineno - 1] + node.end_col_offset
    return start, end, newText.encode("utf-8")


def formatRenamedModule(dottedName: str, newStem: str) -> str:
    parts = dottedName.split(".")
    parts[-1] = newStem
    return ".".join(parts)


def listAttributeEdits(tree: ast.Module, lineStarts: list[int], oldName: str, newName: str) -> list[tuple[int, int, bytes]]:
    edits = []
    for node in ast.walk(tree):
        if isinstance(node, ast.Attribute):
            dottedText = ast.unparse(node)
            if dottedText == oldName:
                edits.append(formatEdit(lineStarts, node, newName))
    return edits


def formatImportAlias(alias: ast.alias, newName: str) -> str:
    if alias.asname is not None:
        return f"{newName} as {alias.asname}"
    # isDotted = "." in alias.name
    # if isDotted:
    #     return newName
    # return f"{newName} as {alias.name}"
    return newName


def listAliasEdits(tree: ast.Module, lineStarts: list[int], alias: ast.alias, newStem: str) -> list[tuple[int, int, bytes]]:
    newName = formatRenamedModule(alias.name, newStem)
    newText = formatImportAlias(alias, newName)
    edits = [formatEdit(lineStarts, alias, newText)]
    isDotted = "." in alias.name
    if isDotted:
        if alias.asname is None:
            edits.extend(listAttributeEdits(tree, lineStarts, alias.name, newName))
    return edits


def listPlainImportEdits(
    tree: ast.Module,
    lineStarts: list[int],
    statement: ast.Import,
    newStems: dict[str, str],
) -> list[tuple[int, int, bytes]]:
    edits = []
    for alias in statement.names:
        newStem = newStems.get(alias.name)
        if newStem is not None:
            edits.extend(listAliasEdits(tree, lineStarts, alias, newStem))
    return edits


def formatModuleEdit(
    sourceBytes: bytes,
    lineStarts: list[int],
    statement: ast.ImportFrom,
    newStem: str,
) -> tuple[int, int, bytes]:
    start, end, _ = formatEdit(lineStarts, statement, "")
    match = re.match(rb"^from\s*\.*\s*([\w.]+)\s+import", sourceBytes[start:end])
    newModule = formatRenamedModule(statement.module, newStem)
    return start + match.start(1), start + match.end(1), newModule.encode("utf-8")


def listSubmoduleEdits(
    lineStarts: list[int],
    statement: ast.ImportFrom,
    prefix: str,
    newStems: dict[str, str],
) -> list[tuple[int, int, bytes]]:
    edits = []
    for alias in statement.names:
        newStem = newStems.get(prefix + alias.name)
        if newStem is None:
            continue
        # usedName = alias.asname or alias.name
        # edits.append(formatEdit(lineStarts, alias, f"{newStem} as {usedName}"))
        edits.append(formatEdit(lineStarts, alias, formatImportAlias(alias, newStem)))
    return edits


def listFromImportEdits(
    sourceBytes: bytes,
    lineStarts: list[int],
    statement: ast.ImportFrom,
    newStems: dict[str, str],
) -> list[tuple[int, int, bytes]]:
    if statement.module is None:
        return listSubmoduleEdits(lineStarts, statement, "", newStems)
    prefix = f"{statement.module}."
    edits = listSubmoduleEdits(lineStarts, statement, prefix, newStems)
    newStem = newStems.get(statement.module)
    if newStem is not None:
        edits.append(formatModuleEdit(sourceBytes, lineStarts, statement, newStem))
    return edits


def listImportEdits(
    tree: ast.Module,
    sourceBytes: bytes,
    statement: ast.Import | ast.ImportFrom,
    newStems: dict[str, str],
) -> list[tuple[int, int, bytes]]:
    lineStarts = listLineStarts(sourceBytes)
    if isinstance(statement, ast.Import):
        return listPlainImportEdits(tree, lineStarts, statement, newStems)
    return listFromImportEdits(sourceBytes, lineStarts, statement, newStems)


def findDocString(node: ast.AST) -> ast.AST | None:
    owners = (ast.Module, ast.ClassDef, ast.FunctionDef, ast.AsyncFunctionDef)
    if not isinstance(node, owners):
        return None
    if node.body and isinstance(node.body[0], ast.Expr):
        return node.body[0].value
    return None


def isString(node: ast.AST) -> bool:
    if isinstance(node, ast.JoinedStr):
        return True
    return isinstance(node, ast.Constant) and isinstance(node.value, str)


def listStringNodes(tree: ast.Module) -> list[ast.AST]:
    docStrings = set()
    for node in ast.walk(tree):
        docStrings.add(findDocString(node))
    stringNodes = []
    for node in ast.walk(tree):
        if isString(node) and node not in docStrings:
            stringNodes.append(node)
    return stringNodes


def listStringEdits(tree: ast.Module, sourceBytes: bytes, moduleTexts: set[str], request: dict) -> list[tuple[int, int, bytes]]:
    # renames "<module>.<oldName>" inside string literals
    lineStarts = listLineStarts(sourceBytes)
    oldName = request["oldName"].encode()
    pattern = re.compile(rb"(?<![\w.])([\w.]+)\." + re.escape(oldName) + rb"(?!\w)")
    edits = []
    for node in listStringNodes(tree):
        start, end, _ = formatEdit(lineStarts, node, "")
        # an escaped line break or tab is a break, not a part of the prefix
        text = re.sub(rb"\\[ntr]", b"  ", sourceBytes[start:end])
        for match in pattern.finditer(text):
            if match.group(1).decode() in moduleTexts:
                newName = request["newName"].encode()
                edits.append((start + match.end(1) + 1, start + match.end(), newName))
    return edits


def applyEdits(sourceBytes: bytes, edits: list[tuple[int, int, bytes]]) -> bytes:
    newBytes = sourceBytes
    uniqueEdits = set(edits)
    for start, end, newText in sorted(uniqueEdits, reverse=True):
        newBytes = newBytes[:start] + newText + newBytes[end:]
    return newBytes
