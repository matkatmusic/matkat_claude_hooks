import importlib
import inspect
import os
import sys
import unittest
from pathlib import Path


def addFunctionTest(suite: unittest.TestSuite, value: object) -> None:
    isFunction = inspect.isfunction(value)
    if isFunction:
        functionTest = unittest.FunctionTestCase(value)
        suite.addTest(functionTest)


def addFileTests(suite: unittest.TestSuite, testPath: Path) -> None:
    module = importlib.import_module(testPath.stem)
    classTests = unittest.defaultTestLoader.loadTestsFromModule(module)
    suite.addTests(classTests)
    for name, value in vars(module).items():
        isTest = name.startswith("test_")
        if isTest:
            addFunctionTest(suite, value)


def main() -> None:
    testFolder = Path(sys.argv[1]).resolve()
    sys.path.insert(0, str(testFolder))
    sys.path.insert(1, os.getcwd())
    suite = unittest.TestSuite()
    for testPath in sorted(testFolder.glob("test_*.py")):
        addFileTests(suite, testPath)
    runner = unittest.TextTestRunner()
    result = runner.run(suite)
    isPassed = result.wasSuccessful()
    if not isPassed:
        sys.exit(1)
    if result.testsRun == 0:
        sys.exit(1)


if __name__ == "__main__":
    main()
