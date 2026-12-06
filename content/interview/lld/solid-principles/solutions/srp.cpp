#include <fstream>
#include <string>
#include <utility>
#include <vector>

struct Item {
    std::string name;
    int price;
};

// Before: one class adds up, formats and saves.
class InvoiceBefore {
public:
    explicit InvoiceBefore(std::vector<Item> items) : items_(std::move(items)) {}

    int total() const {
        int sum = 0;
        for (const Item& it : items_) sum += it.price;
        return sum;
    }

    std::string toText() const {
        std::string out;
        for (const Item& it : items_) out += it.name + ": " + std::to_string(it.price) + "\n";
        return out + "Total: " + std::to_string(total());
    }

    void save(const std::string& path) const {
        std::ofstream(path) << toText();
    }

private:
    std::vector<Item> items_;
};

// After: three classes, each with one reason to change.
class Invoice {
public:
    explicit Invoice(std::vector<Item> items) : items_(std::move(items)) {}

    const std::vector<Item>& items() const { return items_; }

    int total() const {
        int sum = 0;
        for (const Item& it : items_) sum += it.price;
        return sum;
    }

private:
    std::vector<Item> items_;
};

class InvoicePrinter {
public:
    std::string toText(const Invoice& invoice) const {
        std::string out;
        for (const Item& it : invoice.items()) out += it.name + ": " + std::to_string(it.price) + "\n";
        return out + "Total: " + std::to_string(invoice.total());
    }
};

class InvoiceStore {
public:
    void save(const std::string& text, const std::string& path) const {
        std::ofstream(path) << text;
    }
};

// --- tests ---
#include <cstdio>
#include <filesystem>
#include <iostream>
#include <sstream>

static std::string readAll(const std::string& path) {
    std::ifstream in(path);
    std::stringstream ss;
    ss << in.rdbuf();
    return ss.str();
}

int main() {
    std::vector<Item> items = {{"pen", 3}, {"book", 12}};
    std::string want = "pen: 3\nbook: 12\nTotal: 15";
    auto dir = std::filesystem::temp_directory_path();
    std::string a = (dir / "srp-before.txt").string(), b = (dir / "srp-after.txt").string();
    InvoiceBefore old(items);
    old.save(a);
    Invoice inv(items);
    InvoiceStore().save(InvoicePrinter().toText(inv), b);
    bool ok = readAll(a) == want && readAll(b) == want && old.total() == 15 && inv.total() == 15 &&
              InvoicePrinter().toText(Invoice({})) == "Total: 0";
    std::remove(a.c_str());
    std::remove(b.c_str());
    if (!ok) {
        std::cerr << "failed" << std::endl;
        return 1;
    }
    std::cout << "ok" << std::endl;
}
