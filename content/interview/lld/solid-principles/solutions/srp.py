# Before: one class adds up, formats and saves.
class InvoiceBefore:
    def __init__(self, items):
        self.items = items  # (name, price) pairs

    def total(self):
        return sum(price for _, price in self.items)

    def to_text(self):
        lines = [f"{name}: {price}" for name, price in self.items]
        return "\n".join(lines + [f"Total: {self.total()}"])

    def save(self, path):
        with open(path, "w") as f:
            f.write(self.to_text())


# After: three classes, each with one reason to change.
class Invoice:
    def __init__(self, items):
        self.items = items

    def total(self):
        return sum(price for _, price in self.items)


class InvoicePrinter:
    def to_text(self, invoice):
        lines = [f"{name}: {price}" for name, price in invoice.items]
        return "\n".join(lines + [f"Total: {invoice.total()}"])


class InvoiceStore:
    def save(self, text, path):
        with open(path, "w") as f:
            f.write(text)

# --- tests ---
import os
import tempfile

items = [("pen", 3), ("book", 12)]
want = "pen: 3\nbook: 12\nTotal: 15"
with tempfile.TemporaryDirectory() as d:
    old = InvoiceBefore(items)
    old.save(os.path.join(d, "a.txt"))
    inv = Invoice(items)
    text = InvoicePrinter().to_text(inv)
    InvoiceStore().save(text, os.path.join(d, "b.txt"))
    for name in ("a.txt", "b.txt"):
        with open(os.path.join(d, name)) as f:
            assert f.read() == want, name
assert old.total() == inv.total() == 15
assert Invoice([]).total() == 0 and InvoicePrinter().to_text(Invoice([])) == "Total: 0"
print("ok")
