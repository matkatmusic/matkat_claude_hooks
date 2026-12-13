import ast

from pythonImportEdits import applyEdits, listImportEdits


def test_a_dotted_import_changes_its_uses():
    # 'import pkg.foo_bar' and 'pkg.foo_bar.run()' both get fooBar
    sourceBytes = b"import pkg.foo_bar\npkg.foo_bar.run()\n"
    tree = ast.parse(sourceBytes)
    newStems = {"pkg.foo_bar": "fooBar"}
    edits = listImportEdits(tree, sourceBytes, tree.body[0], newStems)
    newBytes = applyEdits(sourceBytes, edits)
    assert newBytes == b"import pkg.fooBar\npkg.fooBar.run()\n"


def test_an_edit_found_twice_is_applied_once():
    # two imports of one dotted name give the same use edit two times
    sourceBytes = b"pkg.foo_bar.run()\n"
    edit = (0, 11, b"pkg.fooBar")
    assert applyEdits(sourceBytes, [edit, edit]) == b"pkg.fooBar.run()\n"
