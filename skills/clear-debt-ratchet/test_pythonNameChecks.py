import ast
import unittest

from pythonNameChecks import validateNewName, validateOldNameIsNotShadowed


def test_an_import_binding_counts_as_a_taken_name():
    tree = ast.parse("import pkg.mod as validateUser\n")
    with unittest.TestCase().assertRaisesRegex(ValueError, "already has the name"):
        validateNewName("validateUser", tree, "use.py")


def test_a_name_in_load_context_does_not_shadow():
    tree = ast.parse("userCheck()\n")
    assert validateOldNameIsNotShadowed(tree, "userCheck", [], "use.py") is None
