from checkPythonDebtTestHelpers import listMessages
from pythonSource import DebtMessage


def test_flags_a_function_name_without_a_verb():
    # give def pieces(): pass
    messages = listMessages("def getSample():\n    def pieces(): pass\n")
    # assert one message equal to DebtMessage.FunctionName
    assert str(messages).count(DebtMessage.FunctionName) == 1


def test_points_the_name_message_at_the_name():
    # give an indented async def e inside a class, with a decorator above it
    source = "def getSample():\n class Box:\n  @staticmethod\n  async def e(): pass\n"
    for message in listMessages(source):
        if message["message"] == DebtMessage.FunctionName:
            nameMessage = message
    # slice the source line with column-1 and endColumn-1
    line = source.split("\n")[nameMessage["line"] - 1]
    name = line[nameMessage["column"] - 1 : nameMessage["endColumn"] - 1]
    # assert the slice is e and the line is the def line
    assert (name, line) == ("e", "  async def e(): pass")


def test_points_the_name_message_at_the_name_of_a_plain_def():
    # give def totals(orders): pass
    source = "def getSample():\n    def totals(orders): pass\n"
    for message in listMessages(source):
        if message["message"] == DebtMessage.FunctionName:
            nameMessage = message
    # slice the source line with column-1 and endColumn-1
    line = source.split("\n")[nameMessage["line"] - 1]
    name = line[nameMessage["column"] - 1 : nameMessage["endColumn"] - 1]
    # assert the slice is totals
    assert name == "totals"


def test_allows_a_leading_underscore_before_a_verb():
    # give def _validateX(): pass
    messages = listMessages("def getSample():\n    def _validateX(): pass\n")
    # assert no message
    assert str(messages).count(DebtMessage.FunctionName) == 0


def test_flags_a_leading_underscore_before_a_word_that_is_not_a_verb():
    # give def _banana(): pass
    messages = listMessages("def getSample():\n    def _banana(): pass\n")
    # assert one message equal to DebtMessage.FunctionName
    assert str(messages).count(DebtMessage.FunctionName) == 1


def test_allows_main_but_flags_plate_main():
    # give def main() and def plate_main()
    source = "def getSample():\n    def main(): pass\n    def plate_main(): pass\n"
    messages = listMessages(source)
    # assert one message, on the plate_main line
    assert str(messages).count(DebtMessage.FunctionName) == 1
    for message in messages:
        if message["message"] == DebtMessage.FunctionName:
            assert message["line"] == 3


def test_allows_a_prefix_before_the_verb():
    # give def tmux_getPane(): pass
    messages = listMessages("def getSample():\n    def tmux_getPane(): pass\n")
    # assert no message
    assert str(messages).count(DebtMessage.FunctionName) == 0


def test_allows_double_underscore_names():
    # give a class with __init__
    messages = listMessages("def getSample():\n class Box:\n  def __init__(s): pass\n")
    # assert no message
    assert str(messages).count(DebtMessage.FunctionName) == 0


def test_allows_test_names_in_a_test_file():
    # give def test_saves_state(): pass with isTestFile true
    source = "def getSample():\n    def test_saves_state(): pass\n"
    messages = listMessages(source, isTestFile=True)
    # assert no message
    assert str(messages).count(DebtMessage.FunctionName) == 0


def test_flags_test_names_outside_a_test_file():
    # give the same function with isTestFile false
    source = "def getSample():\n    def test_saves_state(): pass\n"
    messages = listMessages(source, isTestFile=False)
    # assert one message
    assert str(messages).count(DebtMessage.FunctionName) == 1


def test_allows_a_forced_name_of_the_allowed_list():
    # give a class with tearDown
    messages = listMessages("def getSample():\n class Box:\n  def tearDown(s): pass\n")
    # assert no message
    assert str(messages).count(DebtMessage.FunctionName) == 0


def test_allows_a_name_that_matches_an_allowed_pattern():
    # give a class with do_GET and visit_Name
    methods = "  def do_GET(s): pass\n  def visit_Name(s): pass\n"
    messages = listMessages(f"def getSample():\n class Box:\n{methods}")
    # assert no message
    assert str(messages).count(DebtMessage.FunctionName) == 0


def test_allows_a_property_without_a_verb():
    # give a @property def fullName and its @fullName.setter in a class
    getter = "  @property\n  def fullName(s): pass\n"
    setter = "  @fullName.setter\n  def fullName(s, v): pass\n"
    messages = listMessages(f"def getSample():\n class Box:\n{getter}{setter}")
    # assert no message
    assert str(messages).count(DebtMessage.FunctionName) == 0


def test_flags_a_decorated_function_that_is_not_a_property():
    # give @staticmethod def pieces
    source = "def getSample():\n    @staticmethod\n    def pieces(): pass\n"
    messages = listMessages(source)
    # assert one message equal to DebtMessage.FunctionName
    assert str(messages).count(DebtMessage.FunctionName) == 1


def test_flags_a_function_with_a_called_decorator():
    # give a decorator that is a call, so it has no name part
    source = "def getSample():\n    @lru_cache()\n    def pieces(): pass\n"
    messages = listMessages(source)
    # assert one message equal to DebtMessage.FunctionName
    assert str(messages).count(DebtMessage.FunctionName) == 1


def test_flags_a_lambda_variable_without_a_verb():
    # give a function whose body is pieces = lambda: 1
    messages = listMessages("def getSample():\n    pieces = lambda: 1\n")
    # assert one message equal to DebtMessage.FunctionName
    assert str(messages).count(DebtMessage.FunctionName) == 1


def test_flags_an_underscore_after_the_verb():
    # give def get_user_name(): pass
    messages = listMessages("def getSample():\n    def get_user_name(): pass\n")
    # assert one message equal to DebtMessage.FunctionName
    assert str(messages).count(DebtMessage.FunctionName) == 1


def test_flags_a_prefixed_name_with_underscores_after_the_verb():
    # give def tmux_get_pane_title(): pass
    messages = listMessages("def getSample():\n    def tmux_get_pane_title(): pass\n")
    # assert one message equal to DebtMessage.FunctionName
    assert str(messages).count(DebtMessage.FunctionName) == 1


def test_flags_an_underscore_after_a_camel_case_word():
    # give def getUser_name(): pass
    messages = listMessages("def getSample():\n    def getUser_name(): pass\n")
    # assert one message equal to DebtMessage.FunctionName
    assert str(messages).count(DebtMessage.FunctionName) == 1


def test_allows_a_leading_underscore_before_a_camel_case_name():
    # give def _getValue(): pass
    messages = listMessages("def getSample():\n    def _getValue(): pass\n")
    # assert no message
    assert str(messages).count(DebtMessage.FunctionName) == 0


def test_flags_a_leading_underscore_before_a_snake_case_name():
    # give def _get_value(): pass
    messages = listMessages("def getSample():\n    def _get_value(): pass\n")
    # assert one message equal to DebtMessage.FunctionName
    assert str(messages).count(DebtMessage.FunctionName) == 1


def test_allows_a_verb_alone():
    # give def get(): pass
    messages = listMessages("def getSample():\n    def get(): pass\n")
    # assert no message
    assert str(messages).count(DebtMessage.FunctionName) == 0


def test_allows_a_verb_with_a_digit():
    # give def get2(): pass
    messages = listMessages("def getSample():\n    def get2(): pass\n")
    # assert no message
    assert str(messages).count(DebtMessage.FunctionName) == 0


def test_flags_a_verb_at_the_start_of_a_longer_lowercase_word():
    # give def getter(): pass
    messages = listMessages("def getSample():\n    def getter(): pass\n")
    # assert one message equal to DebtMessage.FunctionName
    assert str(messages).count(DebtMessage.FunctionName) == 1


def test_allows_a_double_underscore_name_that_has_a_verb_and_an_underscore():
    # give a class with __get_item__
    messages = listMessages("def getSample():\n class Box:\n  def __get_item__(s): pass\n")
    # assert no message
    assert str(messages).count(DebtMessage.FunctionName) == 0


def test_flags_a_lambda_variable_with_an_underscore_after_the_verb():
    # give a function whose body is get_user_name = lambda: 1
    messages = listMessages("def getSample():\n    get_user_name = lambda: 1\n")
    # assert one message equal to DebtMessage.FunctionName
    assert str(messages).count(DebtMessage.FunctionName) == 1


def test_allows_a_lambda_variable_in_camel_case():
    # give a function whose body is getUserName = lambda: 1
    messages = listMessages("def getSample():\n    getUserName = lambda: 1\n")
    # assert no message
    assert str(messages).count(DebtMessage.FunctionName) == 0
