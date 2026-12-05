import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

record Item(String name, int price) {}

// Before: one class adds up, formats and saves.
class InvoiceBefore {
    private final List<Item> items;

    InvoiceBefore(List<Item> items) {
        this.items = items;
    }

    int total() {
        int sum = 0;
        for (Item it : items) sum += it.price();
        return sum;
    }

    String toText() {
        List<String> lines = new ArrayList<>();
        for (Item it : items) lines.add(it.name() + ": " + it.price());
        lines.add("Total: " + total());
        return String.join("\n", lines);
    }

    void save(Path path) throws IOException {
        Files.writeString(path, toText());
    }
}

// After: three classes, each with one reason to change.
class Invoice {
    final List<Item> items;

    Invoice(List<Item> items) {
        this.items = items;
    }

    int total() {
        int sum = 0;
        for (Item it : items) sum += it.price();
        return sum;
    }
}

class InvoicePrinter {
    String toText(Invoice invoice) {
        List<String> lines = new ArrayList<>();
        for (Item it : invoice.items) lines.add(it.name() + ": " + it.price());
        lines.add("Total: " + invoice.total());
        return String.join("\n", lines);
    }
}

class InvoiceStore {
    void save(String text, Path path) throws IOException {
        Files.writeString(path, text);
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) throws IOException {
        List<Item> items = List.of(new Item("pen", 3), new Item("book", 12));
        String want = "pen: 3\nbook: 12\nTotal: 15";
        Path dir = Files.createTempDirectory("srp");
        Path a = dir.resolve("a.txt"), b = dir.resolve("b.txt");
        InvoiceBefore old = new InvoiceBefore(items);
        old.save(a);
        Invoice inv = new Invoice(items);
        new InvoiceStore().save(new InvoicePrinter().toText(inv), b);
        if (!Files.readString(a).equals(want) || !Files.readString(b).equals(want)) throw new RuntimeException("text");
        if (old.total() != 15 || inv.total() != 15) throw new RuntimeException("total");
        if (!new InvoicePrinter().toText(new Invoice(List.of())).equals("Total: 0")) throw new RuntimeException("empty");
        Files.delete(a);
        Files.delete(b);
        Files.delete(dir);
        System.out.println("ok");
    }
}
