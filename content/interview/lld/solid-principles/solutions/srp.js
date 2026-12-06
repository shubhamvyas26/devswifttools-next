const fs = require('node:fs');

// Before: one class adds up, formats and saves.
class InvoiceBefore {
  constructor(items) {
    this.items = items; // [name, price] pairs
  }

  total() {
    return this.items.reduce((sum, [, price]) => sum + price, 0);
  }

  toText() {
    const lines = this.items.map(([name, price]) => `${name}: ${price}`);
    return [...lines, `Total: ${this.total()}`].join('\n');
  }

  save(path) {
    fs.writeFileSync(path, this.toText());
  }
}

// After: three classes, each with one reason to change.
class Invoice {
  constructor(items) {
    this.items = items;
  }

  total() {
    return this.items.reduce((sum, [, price]) => sum + price, 0);
  }
}

class InvoicePrinter {
  toText(invoice) {
    const lines = invoice.items.map(([name, price]) => `${name}: ${price}`);
    return [...lines, `Total: ${invoice.total()}`].join('\n');
  }
}

class InvoiceStore {
  save(text, path) {
    fs.writeFileSync(path, text);
  }
}

// --- tests ---
const os = require('node:os');
const path = require('node:path');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'srp-'));
const items = [['pen', 3], ['book', 12]];
const want = 'pen: 3\nbook: 12\nTotal: 15';
const old = new InvoiceBefore(items);
old.save(path.join(dir, 'a.txt'));
const inv = new Invoice(items);
new InvoiceStore().save(new InvoicePrinter().toText(inv), path.join(dir, 'b.txt'));
const ok = ['a.txt', 'b.txt'].every((f) => fs.readFileSync(path.join(dir, f), 'utf8') === want)
  && old.total() === 15 && inv.total() === 15 && new InvoicePrinter().toText(new Invoice([])) === 'Total: 0';
fs.rmSync(dir, { recursive: true });
if (!ok) throw new Error('failed');
console.log('ok');
