// Before: one big "interface" makes a simple printer pretend it can scan and fax.
class BasicPrinterBefore {
  printPage(doc) {
    return `printed ${doc}`;
  }

  scanPage() {
    throw new Error("this printer can't scan");
  }

  fax(number, doc) {
    throw new Error("this printer can't fax");
  }
}

// After: each machine has only the methods it can keep.
// JavaScript has no interfaces, so a "Printer" is any object with printPage.
class BasicPrinter {
  printPage(doc) {
    return `printed ${doc}`;
  }
}

class OfficeMachine {
  printPage(doc) {
    return `printed ${doc}`;
  }

  scanPage() {
    return 'scanned page';
  }
}

function printAll(printer, docs) {
  return docs.map((d) => printer.printPage(d));
}

// --- tests ---
let threw = false;
try { new BasicPrinterBefore().scanPage(); } catch { threw = true; }
const ok = threw
  && JSON.stringify(printAll(new BasicPrinter(), ['a', 'b'])) === '["printed a","printed b"]'
  && printAll(new OfficeMachine(), []).length === 0
  && new OfficeMachine().scanPage() === 'scanned page'
  && !('scanPage' in new BasicPrinter());
if (!ok) throw new Error('failed');
console.log('ok');
