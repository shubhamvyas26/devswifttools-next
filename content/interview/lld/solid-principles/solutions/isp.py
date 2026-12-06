from abc import ABC, abstractmethod


# Before: one big interface makes a simple printer pretend it can scan and fax.
class MachineBefore(ABC):
    @abstractmethod
    def print_page(self, doc): ...

    @abstractmethod
    def scan_page(self): ...

    @abstractmethod
    def fax(self, number, doc): ...


class BasicPrinterBefore(MachineBefore):
    def print_page(self, doc):
        return f"printed {doc}"

    def scan_page(self):
        raise NotImplementedError("this printer can't scan")

    def fax(self, number, doc):
        raise NotImplementedError("this printer can't fax")


# After: small interfaces, and each machine picks the ones it can keep.
class Printer(ABC):
    @abstractmethod
    def print_page(self, doc): ...


class Scanner(ABC):
    @abstractmethod
    def scan_page(self): ...


class BasicPrinter(Printer):
    def print_page(self, doc):
        return f"printed {doc}"


class OfficeMachine(Printer, Scanner):
    def print_page(self, doc):
        return f"printed {doc}"

    def scan_page(self):
        return "scanned page"


def print_all(printer, docs):
    return [printer.print_page(d) for d in docs]

# --- tests ---
try:
    BasicPrinterBefore().scan_page()
    raise AssertionError("expected NotImplementedError")
except NotImplementedError:
    pass
assert print_all(BasicPrinter(), ["a", "b"]) == ["printed a", "printed b"]
assert print_all(OfficeMachine(), []) == []
assert OfficeMachine().scan_page() == "scanned page"
assert not isinstance(BasicPrinter(), Scanner)
print("ok")
