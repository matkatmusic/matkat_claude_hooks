import asyncio
import functools
import importlib
import inspect
import os
import sys
import unittest
from collections.abc import Callable
from pathlib import Path


def buildAwaitingTest(test: Callable) -> Callable:
    # The wrapper keeps the name of the test in the output of the runner.
    @functools.wraps(test)
    def executeTest() -> None:
        result = test()
        # An async test does nothing until something runs its coroutine.
        if inspect.iscoroutine(result):
            asyncio.run(result)

    return executeTest


def addFunctionTest(
    suite: unittest.TestSuite,
    value: object,
    setUp: Callable | None = None,
    tearDown: Callable | None = None,
) -> None:
    # isFunction = inspect.isfunction(value)
    # A method of a plain test class is no function, so the check takes each routine.
    isRoutine = inspect.isroutine(value)
    if isRoutine:
        # functionTest = unittest.FunctionTestCase(value)
        test = buildAwaitingTest(value)
        suite.addTest(unittest.FunctionTestCase(test, setUp, tearDown))


# Like pytest: the hook gets the test method only when it has a parameter for it.
def buildMethodHook(instance: object, name: str, test: Callable) -> Callable | None:
    hook = getattr(instance, name, None)
    if hook is None:
        return None
    if inspect.signature(hook).parameters:
        return functools.partial(hook, test)
    return hook


def addMethodTest(suite: unittest.TestSuite, testClass: type, name: str) -> None:
    instance = testClass()
    test = getattr(instance, name)
    setUp = buildMethodHook(instance, "setup_method", test)
    tearDown = buildMethodHook(instance, "teardown_method", test)
    addFunctionTest(suite, test, setUp, tearDown)


def isBaseOfTestCase(value: type) -> bool:
    for subclass in value.__subclasses__():
        if issubclass(subclass, unittest.TestCase):
            return True
        if isBaseOfTestCase(subclass):
            return True
    return False


# Like pytest: a Test class that is no TestCase. The loader of unittest skips it.
def addPlainClassTests(suite: unittest.TestSuite, value: object) -> None:
    if not inspect.isclass(value):
        return
    if issubclass(value, unittest.TestCase):
        return
    # A helper class of a TestCase has its tests run there, with the assert methods.
    if isBaseOfTestCase(value):
        return
    # pytest does not collect a class with its own __init__.
    if value.__init__ is not object.__init__:
        return
    for name in dir(value):
        if name.startswith("test_"):
            addMethodTest(suite, value, name)


def addFileTests(suite: unittest.TestSuite, testPath: Path) -> None:
    module = importlib.import_module(testPath.stem)
    classTests = unittest.defaultTestLoader.loadTestsFromModule(module)
    suite.addTests(classTests)
    for name, value in vars(module).items():
        isTest = name.startswith("test_")
        if isTest:
            addFunctionTest(suite, value)
        isTestClass = name.startswith("Test")
        if isTestClass:
            addPlainClassTests(suite, value)


def addFolderTests(suite: unittest.TestSuite, testFolder: Path, fileNames: list[str]) -> None:
    # testPaths = sorted(testFolder.glob("test_*.py"))
    # With no file name, each test file of the folder runs.
    testPaths = []
    for name in fileNames:
        testPaths.append(testFolder / name)
    if not testPaths:
        testPaths = sorted(testFolder.glob("test_*.py"))
    # Every file is imported first: a TestCase of a later file can inherit from a class.
    for testPath in testPaths:
        importlib.import_module(testPath.stem)
    for testPath in testPaths:
        addFileTests(suite, testPath)


def main() -> None:
    testFolder = Path(sys.argv[1]).resolve()
    sys.path.insert(0, str(testFolder))
    sys.path.insert(1, os.getcwd())
    suite = unittest.TestSuite()
    # addFolderTests(suite, testFolder)
    addFolderTests(suite, testFolder, sys.argv[2:])
    runner = unittest.TextTestRunner()
    result = runner.run(suite)
    isPassed = result.wasSuccessful()
    if not isPassed:
        sys.exit(1)
    if result.testsRun == 0:
        sys.exit(1)


if __name__ == "__main__":
    main()
