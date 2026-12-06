#include <stdexcept>
#include <string>
#include <vector>

// Before: one big interface makes a simple printer pretend it can scan and fax.
class MachineBefore {
public:
    virtual ~MachineBefore() = default;
    virtual std::string printPage(const std::string& doc) = 0;
    virtual std::string scanPage() = 0;
    virtual std::string fax(const std::string& number, const std::string& doc) = 0;
};

class BasicPrinterBefore : public MachineBefore {
public:
    std::string printPage(const std::string& doc) override { return "printed " + doc; }
    std::string scanPage() override { throw std::logic_error("this printer can't scan"); }
    std::string fax(const std::string&, const std::string&) override {
        throw std::logic_error("this printer can't fax");
    }
};

// After: small interfaces, and each machine picks the ones it can keep.
class Printer {
public:
    virtual ~Printer() = default;
    virtual std::string printPage(const std::string& doc) = 0;
};

class Scanner {
public:
    virtual ~Scanner() = default;
    virtual std::string scanPage() = 0;
};

class BasicPrinter : public Printer {
public:
    std::string printPage(const std::string& doc) override { return "printed " + doc; }
};

class OfficeMachine : public Printer, public Scanner {
public:
    std::string printPage(const std::string& doc) override { return "printed " + doc; }
    std::string scanPage() override { return "scanned page"; }
};

std::vector<std::string> printAll(Printer& printer, const std::vector<std::string>& docs) {
    std::vector<std::string> out;
    for (const std::string& d : docs) out.push_back(printer.printPage(d));
    return out;
}

// --- tests ---
#include <iostream>

int main() {
    bool threw = false;
    try {
        BasicPrinterBefore().scanPage();
    } catch (const std::logic_error&) {
        threw = true;
    }
    BasicPrinter basic;
    OfficeMachine office;
    Printer* p = &basic;
    bool ok = threw && printAll(basic, {"a", "b"}) == std::vector<std::string>{"printed a", "printed b"} &&
              printAll(office, {}).empty() && office.scanPage() == "scanned page" &&
              dynamic_cast<Scanner*>(p) == nullptr;
    if (!ok) {
        std::cerr << "failed" << std::endl;
        return 1;
    }
    std::cout << "ok" << std::endl;
}
