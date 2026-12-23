"""How the other files of a repo use a file that the split program wants to cut."""

import ast
import re
from collections import defaultdict
from pathlib import Path

from pythonProviders import listModuleBindings
from splitPythonImporters import listImporters


def listShutilNames(tree: ast.Module) -> set[str]:
    # the call texts that copy one file; copytree copies the part files too, so it is not listed
    copyNames = {"copy", "copy2", "copyfile"}
    names = set()
    for copyName in copyNames:
        names.add(f"shutil.{copyName}")
    for node in ast.walk(tree):
        isFromImport = isinstance(node, ast.ImportFrom)
        if not isFromImport or node.module != "shutil":
            continue
        for alias in node.names:
            if alias.name in copyNames:
                names.add(alias.asname or alias.name)
    return names


def isFileMention(node: ast.AST, fileName: str, bindings: set) -> bool:
    isConstant = isinstance(node, ast.Constant)
    if isConstant:
        return str(node.value).endswith(fileName)
    isAttribute = isinstance(node, ast.Attribute)
    if isAttribute and node.attr == "__file__":
        return ast.unparse(node.value) in bindings
    return False


def findText(node: ast.AST) -> str | None:
    isConstant = isinstance(node, ast.Constant)
    if not isConstant:
        return None
    isText = isinstance(node.value, str)
    return node.value if isText else None


def listKeywordNames(call: ast.Call) -> set[str]:
    names = set()
    for keyword in call.keywords:
        names.add(keyword.arg)
    return names


def listCallNames(call: ast.Call, bindings: set) -> tuple[set, bool]:
    # setattr(mod, "name"), patch.object(mod, "name"), patch.multiple(mod, name=x); True: the name is computed
    isSetter = ast.unparse(call.func).split(".")[-1] in {"setattr", "delattr"}
    names = set()
    for index, argument in enumerate(call.args):
        if ast.unparse(argument) not in bindings:
            continue
        names |= listKeywordNames(call)
        following = call.args[index + 1 : index + 2]
        text = findText(following[0]) if following else None
        if text is not None:
            names.add(text)
        elif isSetter:
            return names, True
    return names, False


def isModuleDict(node: ast.expr, bindings: set) -> bool:
    # mod.__dict__ or vars(mod)
    text = ast.unparse(node)
    for binding in bindings:
        dictTexts = (f"{binding}.__dict__", f"vars({binding})")
        if text in dictTexts:
            return True
    return False


def isAttributeOfModule(node: ast.AST, bindings: set) -> bool:
    isAttribute = isinstance(node, ast.Attribute)
    if not isAttribute:
        return False
    return ast.unparse(node.value) in bindings


def listStoredNames(node: ast.AST, bindings: set) -> tuple[set, bool]:
    # mod.name = x, mod.__dict__["name"] = x, setattr(mod, "name", x); True: the name is computed
    isCall = isinstance(node, ast.Call)
    if isCall:
        return listCallNames(node, bindings)
    isStore = not isinstance(getattr(node, "ctx", ast.Load()), ast.Load)
    if not isStore:
        return set(), False
    isModuleAttribute = isAttributeOfModule(node, bindings)
    if isModuleAttribute:
        return {node.attr}, False
    isItem = isinstance(node, ast.Subscript)
    if isItem and isModuleDict(node.value, bindings):
        name = findText(node.slice)
        return {name}, name is None
    return set(), False


def listReadNames(node: ast.AST, bindings: set, stem: str) -> set[str]:
    # mod.name, and a code text such as "import mod; mod.last()"
    isModuleAttribute = isAttributeOfModule(node, bindings)
    if isModuleAttribute:
        return {node.attr}
    # text = findText(node) or ""
    # readNames = set(re.findall(rf"\b{re.escape(stem)}\.(\w+)", text))
    # return readNames | listTextImports(text, stem)
    return listTextReadNames(node, stem)


def listTextReadNames(node: ast.AST, stem: str) -> set[str]:
    text = findText(node) or ""
    readNames = set(re.findall(rf"\b{re.escape(stem)}\.(\w+)", text))
    return readNames | listTextImports(text, stem)


def listTextImports(text: str, stem: str) -> set[str]:
    # "from mod import first, last" inside a code text
    names = set()
    importText = rf"\bfrom\s+(?:[\w.]*\.)?{re.escape(stem)}\s+import\s+([\w ,]+)"
    for nameList in re.findall(importText, text):
        names.update(re.findall(r"(?:^|,)\s*(\w+)", nameList))
    return names


def listPatchedNames(node: ast.AST, stem: str) -> set[str]:
    # patch("pkg.mod.name"), and "mod.name = x" inside a code text
    text = findText(node) or ""
    names = set(re.findall(rf"\b{re.escape(stem)}\.(\w+)\s*=(?!=)", text))
    patchText = rf"(?:[\w.]*\.)?{re.escape(stem)}\.(\w+)"
    match = re.fullmatch(patchText, text)
    if match:
        names.add(match.group(1))
    # "mod.py" is the file name
    return names - {"py"}


def listStringNames(filePaths: list[str], oldPath: Path) -> set[str]:
    # the names that no rewrite reaches, because only a string holds them
    names = set()
    for _, _, tree in listImporters(filePaths, oldPath):
        for node in ast.walk(tree):
            names |= listTextReadNames(node, oldPath.stem)
    return names


def listModuleUses(filePaths: list[str], oldPath: Path) -> tuple[set, set] | None:
    # the names other files read on the module, and the names they replace; None: a replaced name is computed
    usedNames, replacedNames = set(), set()
    for path, _, tree in listImporters(filePaths, oldPath):
        bindings = listModuleBindings(tree, path, {oldPath})
        for node in ast.walk(tree):
            storedNames, isComputed = listStoredNames(node, bindings)
            if isComputed:
                return None
            usedNames |= listReadNames(node, bindings, oldPath.stem)
            replacedNames |= storedNames | listPatchedNames(node, oldPath.stem)
    return usedNames | replacedNames, replacedNames


def listReadVariables(node: ast.AST) -> set[str]:
    names = set()
    for inner in ast.walk(node):
        isName = isinstance(inner, ast.Name)
        if isName:
            names.add(inner.id)
    return names


def listTargetsAndValue(node: ast.AST) -> tuple[list, ast.expr | None]:
    isAssign = isinstance(node, ast.Assign)
    if isAssign:
        return node.targets, node.value
    isLoop = isinstance(node, (ast.For, ast.comprehension))
    if isLoop:
        return [node.target], node.iter
    return [], None


def listValueSources(tree: ast.Module) -> dict[str, list[ast.expr]]:
    # for each name: the assigned values and the loop iterables that feed it
    sources = defaultdict(list)
    for node in ast.walk(tree):
        targets, value = listTargetsAndValue(node)
        for target in targets:
            for name in listReadVariables(target):
                sources[name].append(value)
    return sources


def containsParameterName(tree: ast.Module, names: set[str]) -> bool:
    for node in ast.walk(tree):
        isParameter = isinstance(node, ast.arg)
        if isParameter and node.arg in names:
            return True
    return False


def listCopyInputs(tree: ast.Module, call: ast.Call) -> list[ast.AST]:
    # the code that can give a copy call its file name; the whole file when a parameter gives it
    waiting = []
    for argument in call.args:
        waiting.extend(listReadVariables(argument))
    hasParameter = containsParameterName(tree, set(waiting))
    if hasParameter:
        return [tree]
    return list(call.args) + listFeedingValues(listValueSources(tree), waiting)


def listFeedingValues(sources: dict, names: list[str]) -> list[ast.expr]:
    # the values that give these names their content, followed back through each assignment
    values = []
    waiting = list(names)
    seenNames = set()
    while waiting:
        name = waiting.pop()
        if name in seenNames:
            continue
        seenNames.add(name)
        for value in sources.get(name, []):
            values.append(value)
            waiting.extend(listReadVariables(value))
    return values


def listCopyCalls(tree: ast.Module) -> list[ast.Call]:
    copyTexts = listShutilNames(tree)
    calls = []
    for node in ast.walk(tree):
        isCall = isinstance(node, ast.Call)
        if isCall and ast.unparse(node.func) in copyTexts:
            calls.append(node)
    return calls


def isNamedByCall(tree: ast.Module, call: ast.Call, fileName: str, bindings: set) -> bool:
    for codeInput in listCopyInputs(tree, call):
        for node in ast.walk(codeInput):
            isMention = isFileMention(node, fileName, bindings)
            if isMention:
                return True
    return False


def isCopiedAlone(filePaths: list[str], oldPath: Path) -> bool:
    # a copy call gets this one file by its name: the copy would miss the part files
    for path, _, tree in listImporters(filePaths, oldPath):
        bindings = listModuleBindings(tree, path, {oldPath})
        for call in listCopyCalls(tree):
            isNamed = isNamedByCall(tree, call, oldPath.name, bindings)
            if isNamed:
                return True
    return False
