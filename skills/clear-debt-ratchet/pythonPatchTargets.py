import ast

from pythonImportEdits import formatEdit, formatRenamedModule, listLineStarts

def isPatchCall(node: ast.Call) -> bool:
    # the calls whose first argument names a module in a string
    patchCallNames = {
        "monkeypatch.setattr",
        "monkeypatch.delattr",
        "patch",
        "mock.patch",
        "unittest.mock.patch",
        "mocker.patch",
        "patch.dict",
        "mock.patch.dict",
        "patch.multiple",
        "importlib.import_module",
    }
    return ast.unparse(node.func) in patchCallNames


def listPatchArguments(tree: ast.Module) -> list[ast.Constant]:
    arguments = []
    for node in ast.walk(tree):
        if not isinstance(node, ast.Call):
            continue
        isPatch = isPatchCall(node)
        if not isPatch:
            continue
        for argument in node.args[:1]:
            if isinstance(argument, ast.Constant):
                arguments.append(argument)
    return arguments


def isDottedName(text: str) -> bool:
    for part in text.split("."):
        isName = part.isidentifier()
        if not isName:
            return False
    return True


def listPrefixes(dottedName: str) -> list[list[str]]:
    parts = dottedName.split(".")
    prefixes = []
    for partCount in range(1, len(parts) + 1):
        prefixes.append(parts[:partCount])
    return prefixes


def listPatchTargets(tree: ast.Module, sourceBytes: bytes) -> list[tuple[str, int]]:
    # each entry: the dotted name of a target, and the byte where the name starts
    lineStarts = listLineStarts(sourceBytes)
    targets = []
    for argument in listPatchArguments(tree):
        if not isinstance(argument.value, str):
            continue
        isDotted = isDottedName(argument.value)
        if not isDotted:
            continue
        start, end, _ = formatEdit(lineStarts, argument, "")
        literal = sourceBytes[start:end]
        valueBytes = argument.value.encode("utf-8")
        # only quote marks around the name: no prefix, no two strings side by side
        if literal.strip(b"\"'") == valueBytes:
            targets.append((argument.value, start + literal.find(valueBytes)))
    return targets


def formatTargetEdit(start: int, oldName: str, newStem: str) -> tuple[int, int, bytes]:
    end = start + len(oldName.encode("utf-8"))
    newName = formatRenamedModule(oldName, newStem)
    return start, end, newName.encode("utf-8")
