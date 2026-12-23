"""Select a set of top-level definitions of a source file that reads nothing that stays."""

import ast
import re
from collections import Counter

from pythonSplitCut import (
    containsCode,
    isMainBlock,
    isMovable,
    listStatementsWithout,
    listStayingNames,
    listUsedNames,
)


def findAssignedName(statement: ast.stmt) -> str | None:
    # the name of "NAME = value"; None for each other statement
    targets = []
    isAnnotated = isinstance(statement, ast.AnnAssign)
    if isAnnotated and statement.value:
        targets = [statement.target]
    isAssign = isinstance(statement, ast.Assign)
    if isAssign:
        targets = statement.targets
    if len(targets) != 1:
        return None
    isName = isinstance(targets[0], ast.Name)
    return targets[0].id if isName else None


def isMutableValue(value: ast.expr) -> bool:
    displays = (ast.List, ast.Dict, ast.Set, ast.ListComp, ast.DictComp, ast.SetComp)
    makers = {"list", "dict", "set", "defaultdict", "deque", "bytearray"}
    for node in ast.walk(value):
        isDisplay = isinstance(node, displays)
        if isDisplay:
            return True
        isCall = isinstance(node, ast.Call)
        madeBy = ast.unparse(node.func).split(".")[-1] if isCall else ""
        if madeBy in makers:
            return True
    return False


def isPlainStatement(statement: ast.stmt) -> bool:
    # it does nothing at import time that a later constant could depend on
    plainTypes = (ast.Import, ast.ImportFrom, ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)
    isDefinition = isinstance(statement, plainTypes)
    isMain = isMainBlock(statement)
    if isDefinition or isMain:
        return True
    isExpression = isinstance(statement, ast.Expr)
    if isExpression:
        return isinstance(statement.value, ast.Constant)
    return findAssignedName(statement) is not None


def countBindings(body: list[ast.stmt]) -> Counter:
    bindings = Counter()
    for statement in body:
        bindings.update(listStayingNames([statement]) - {"__name__", "globals"})
    return bindings


def listGlobalNames(body: list[ast.stmt]) -> set[str]:
    names = set()
    for statement in body:
        for node in ast.walk(statement):
            isGlobal = isinstance(node, ast.Global)
            if isGlobal:
                names.update(node.names)
    return names


def containsOwnPathRead(statement: ast.stmt) -> bool:
    # __file__ in a part names the part; only its folder is the same
    folderOfFile = r"Path\(__file__\)(\.resolve\(\))?\.parent|os\.path\.dirname\(__file__\)"
    otherText = re.sub(folderOfFile, "", ast.unparse(statement))
    return "__file__" in otherText


def findFunctionUnit(statement: ast.stmt) -> str | None:
    isPlainFunction = isMovable(statement)
    if not isPlainFunction:
        return None
    for node in ast.walk(statement):
        isGlobal = isinstance(node, ast.Global)
        if isGlobal:
            return None
    return statement.name


def findConstantUnit(statement: ast.stmt) -> str | None:
    assignedName = findAssignedName(statement)
    if not assignedName:
        return None
    isMutable = isMutableValue(statement.value)
    return None if isMutable else assignedName


def listCandidateUnits(body: list[ast.stmt]) -> list[tuple]:
    # each function and each constant that no top-level effect comes before
    candidates = []
    isEffectSeen = False
    for statement in body:
        name = findFunctionUnit(statement)
        if not isEffectSeen:
            name = name or findConstantUnit(statement)
        isPlain = isPlainStatement(statement)
        if not isPlain:
            isEffectSeen = True
        if name:
            candidates.append((name, statement))
    return candidates


def listMovableUnits(body: list[ast.stmt]) -> dict[str, ast.stmt]:
    bindings = countBindings(body)
    globalNames = listGlobalNames(body)
    lineCounts = Counter()
    for statement in body:
        lineCounts[statement.lineno] += 1
    units = {}
    for name, statement in listCandidateUnits(body):
        isShared = bindings[name] != 1 or lineCounts[statement.lineno] != 1
        isKept = name in globalNames or containsOwnPathRead(statement)
        if isShared or isKept:
            continue
        units[name] = statement
    return units


def listReadNames(statement: ast.stmt) -> set[str]:
    # a parameter can name a fixture that stays
    names = listUsedNames([statement])
    for node in ast.walk(statement):
        isParameter = isinstance(node, ast.arg)
        if isParameter:
            names.add(node.arg)
    return names


def listClosure(seed: str, units: dict, blockedNames: set[str]) -> set[str] | None:
    # the units that must move with seed; None: they read a name that cannot move
    closure = set()
    waiting = [seed]
    while waiting:
        name = waiting.pop()
        if name in closure:
            continue
        readNames = listReadNames(units[name])
        if readNames & blockedNames:
            return None
        closure.add(name)
        waiting.extend(readNames & units.keys())
    return closure


def listNamesReadAboveImports(body: list[ast.stmt]) -> set[str]:
    # a moved name has its import below the last top import, so code above that line cannot read it
    lastImport = 0
    for index, statement in enumerate(body):
        isImport = isinstance(statement, (ast.Import, ast.ImportFrom))
        if isImport:
            lastImport = index
    return listUsedNames(body[:lastImport])


def listBlockedNames(body: list[ast.stmt], units: dict, replacedNames: set[str]) -> set[str]:
    boundNames = set(countBindings(body))
    return (boundNames - units.keys()) | replacedNames | {"__name__", "__doc__", "globals"}


def listUnitStatements(units: dict, names: set[str]) -> list[ast.stmt]:
    statements = []
    for name, statement in units.items():
        if name in names:
            statements.append(statement)
    return statements


def measureCandidate(
    body: list[ast.stmt], units: dict, names: set[str], countCutLines
) -> tuple[tuple, int, int] | None:
    # (moved, staying) and the two line counts; None: no code would stay
    moved = listUnitStatements(units, names)
    staying = listStatementsWithout(body, moved)
    hasCode = containsCode(staying)
    if not hasCode:
        return None
    oldLines, partLines = countCutLines(moved, staying)
    return (moved, staying), oldLines, partLines


def selectClosedSet(body: list[ast.stmt], replacedNames: set[str], maxFileLines: int, countCutLines) -> tuple[list, list] | None:
    # countCutLines(moved, staying): the line counts of the old file and of the part file
    units = listMovableUnits(body)
    blockedNames = listBlockedNames(body, units, replacedNames)
    earlyNames = listNamesReadAboveImports(body)
    chosen, selected, oldLines = set(), None, maxFileLines + 1
    for seed in reversed(list(units)):
        if oldLines <= maxFileLines:
            break
        closure = listClosure(seed, units, blockedNames)
        if closure is None or closure & earlyNames:
            continue
        measured = measureCandidate(body, units, chosen | closure, countCutLines)
        if measured and measured[2] <= maxFileLines:
            chosen, selected, oldLines = chosen | closure, measured[0], measured[1]
    return selected
