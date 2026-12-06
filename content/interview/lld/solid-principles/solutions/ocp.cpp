#include <algorithm>
#include <string>

// Before: every new kind of discount means editing this function.
int finalPriceBefore(int cents, const std::string& customer) {
    if (customer == "student") return cents * 90 / 100;
    if (customer == "senior") return cents * 80 / 100;
    return cents;
}

// After: each discount is its own class, and finalPrice never changes.
class Discount {
public:
    virtual ~Discount() = default;
    virtual int apply(int cents) const = 0;
};

class NoDiscount : public Discount {
public:
    int apply(int cents) const override { return cents; }
};

class PercentOff : public Discount {
public:
    explicit PercentOff(int percent) : percent_(percent) {}
    int apply(int cents) const override { return cents * (100 - percent_) / 100; }

private:
    int percent_;
};

class AmountOff : public Discount {  // added later, without touching finalPrice
public:
    explicit AmountOff(int off) : off_(off) {}
    int apply(int cents) const override { return std::max(0, cents - off_); }

private:
    int off_;
};

int finalPrice(int cents, const Discount& discount) {
    return discount.apply(cents);
}

// --- tests ---
#include <iostream>

int main() {
    bool ok = finalPriceBefore(2000, "student") == 1800 && finalPriceBefore(2000, "senior") == 1600 &&
              finalPriceBefore(2000, "anyone") == 2000 && finalPrice(2000, NoDiscount()) == 2000 &&
              finalPrice(2000, PercentOff(10)) == 1800 && finalPrice(2000, PercentOff(20)) == 1600 &&
              finalPrice(2000, AmountOff(500)) == 1500 && finalPrice(300, AmountOff(500)) == 0;
    if (!ok) {
        std::cerr << "failed" << std::endl;
        return 1;
    }
    std::cout << "ok" << std::endl;
}
