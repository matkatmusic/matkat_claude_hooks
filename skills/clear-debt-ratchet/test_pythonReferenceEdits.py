import ast

from pythonImportEdits import applyEdits
from pythonReferenceEdits import listReferenceEdits


def test_names_and_the_all_entry_get_the_new_name():
    sourceBytes = b'__all__ = ["userCheck"]\nuserCheck()\nother("userCheck")\n'
    tree = ast.parse(sourceBytes)
    edits = listReferenceEdits(tree, sourceBytes, "userCheck", "validateUser")
    expected = b'__all__ = ["validateUser"]\nvalidateUser()\nother("userCheck")\n'
    assert applyEdits(sourceBytes, edits) == expected
