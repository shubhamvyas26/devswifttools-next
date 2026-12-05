import java.util.ArrayList;
import java.util.List;

// Before: one big interface makes a simple printer pretend it can scan and fax.
interface MachineBefore {
    String printPage(String doc);
    String scanPage();
    String fax(String number, String doc);
}

class BasicPrinterBefore implements MachineBefore {
    public String printPage(String doc) {
        return "printed " + doc;
    }

    public String scanPage() {
        throw new UnsupportedOperationException("this printer can't scan");
    }

    public String fax(String number, String doc) {
        throw new UnsupportedOperationException("this printer can't fax");
    }
}

// After: small interfaces, and each machine picks the ones it can keep.
interface Printer {
    String printPage(String doc);
}

interface Scanner {
    String scanPage();
}

class BasicPrinter implements Printer {
    public String printPage(String doc) {
        return "printed " + doc;
    }
}

class OfficeMachine implements Printer, Scanner {
    public String printPage(String doc) {
        return "printed " + doc;
    }

    public String scanPage() {
        return "scanned page";
    }
}

class Printing {
    static List<String> printAll(Printer printer, List<String> docs) {
        List<String> out = new ArrayList<>();
        for (String d : docs) out.add(printer.printPage(d));
        return out;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        boolean threw = false;
        try {
            new BasicPrinterBefore().scanPage();
        } catch (UnsupportedOperationException e) {
            threw = true;
        }
        if (!threw) throw new RuntimeException("before should throw");
        if (!Printing.printAll(new BasicPrinter(), List.of("a", "b")).equals(List.of("printed a", "printed b"))) throw new RuntimeException("print");
        if (!Printing.printAll(new OfficeMachine(), List.of()).isEmpty()) throw new RuntimeException("empty");
        if (!new OfficeMachine().scanPage().equals("scanned page")) throw new RuntimeException("scan");
        Object p = new BasicPrinter();
        if (p instanceof Scanner) throw new RuntimeException("basic printer is not a scanner");
        System.out.println("ok");
    }
}
