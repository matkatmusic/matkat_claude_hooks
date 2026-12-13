from checkPythonDebtTestHelpers import listMessages
from pythonSource import DebtMessage


def test_flags_a_list_comprehension():
    # give a function with [a for a in b]
    messages = listMessages("def getSample():\n    [a for a in b]\n")
    # assert one UseForLoop message
    assert str(messages).count(DebtMessage.UseForLoop) == 1


def test_flags_set_dict_and_generator_forms():
    # give one set comprehension, one dict comprehension, one generator expression
    source = (
        "def getSample():\n"
        "    {a for a in b}\n"
        "    {a: a for a in b}\n"
        "    sum(a for a in b)\n"
    )
    messages = listMessages(source)
    # assert three UseForLoop messages
    assert str(messages).count(DebtMessage.UseForLoop) == 3


def test_flags_map_and_filter():
    # give map(str, b) and filter(None, b)
    source = "def getSample():\n    map(str, b)\n    filter(None, b)\n"
    messages = listMessages(source)
    # assert two UseForLoop messages
    assert str(messages).count(DebtMessage.UseForLoop) == 2


def test_flags_reduce_in_both_forms():
    # give reduce(addTwo, b) and functools.reduce(addTwo, b)
    source = (
        "def getSample():\n    reduce(addTwo, b)\n    functools.reduce(addTwo, b)\n"
    )
    messages = listMessages(source)
    # assert two UseForLoop messages
    assert str(messages).count(DebtMessage.UseForLoop) == 2


def test_counts_two_for_a_lambda_inside_map():
    # give map(lambda a: a, b)
    messages = listMessages("def getSample():\n    map(lambda a: a, b)\n")
    # assert one UseForLoop and one InlineFunction message
    loopCount = str(messages).count(DebtMessage.UseForLoop)
    lambdaCount = str(messages).count(DebtMessage.InlineFunction)
    assert (loopCount, lambdaCount) == (1, 1)


def test_allows_method_calls_named_like_loop_calls():
    # give obj.map(x), obj.reduce(x) and text.find(x)
    source = "def getSample():\n    obj.map(x)\n    obj.reduce(x)\n    text.find(x)\n"
    messages = listMessages(source)
    # assert no UseForLoop message
    assert str(messages).count(DebtMessage.UseForLoop) == 0


def test_flags_a_chain_of_three_calls():
    # give datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")
    source = (
        "def getSample():\n"
        '    datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")\n'
    )
    messages = listMessages(source)
    # assert one BreakChain message
    assert str(messages).count(DebtMessage.BreakChain) == 1


def test_allows_a_chain_of_two_calls():
    # give a.getB().getC()
    messages = listMessages("def getSample():\n    a.getB().getC()\n")
    # assert no message
    assert str(messages).count(DebtMessage.BreakChain) == 0


def test_counts_two_for_a_chain_of_four_calls():
    # give a.getB().getC().getD().getE()
    messages = listMessages("def getSample():\n    a.getB().getC().getD().getE()\n")
    # assert two BreakChain messages
    assert str(messages).count(DebtMessage.BreakChain) == 2


def test_allows_a_chain_broken_by_an_attribute():
    # give a.getB().c.getD().getE()
    messages = listMessages("def getSample():\n    a.getB().c.getD().getE()\n")
    # assert no BreakChain message
    assert str(messages).count(DebtMessage.BreakChain) == 0
