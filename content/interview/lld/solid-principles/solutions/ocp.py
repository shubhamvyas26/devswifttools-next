from abc import ABC, abstractmethod


# Before: every new kind of discount means editing this function.
def final_price_before(cents, customer):
    if customer == "student":
        return cents * 90 // 100
    if customer == "senior":
        return cents * 80 // 100
    return cents


# After: each discount is its own class, and final_price never changes.
class Discount(ABC):
    @abstractmethod
    def apply(self, cents): ...


class NoDiscount(Discount):
    def apply(self, cents):
        return cents


class PercentOff(Discount):
    def __init__(self, percent):
        self.percent = percent

    def apply(self, cents):
        return cents * (100 - self.percent) // 100


class AmountOff(Discount):  # added later, without touching final_price
    def __init__(self, off):
        self.off = off

    def apply(self, cents):
        return max(0, cents - self.off)


def final_price(cents, discount):
    return discount.apply(cents)

# --- tests ---
assert final_price_before(2000, "student") == 1800
assert final_price_before(2000, "senior") == 1600
assert final_price_before(2000, "anyone") == 2000
assert final_price(2000, NoDiscount()) == 2000
assert final_price(2000, PercentOff(10)) == 1800
assert final_price(2000, PercentOff(20)) == 1600
assert final_price(2000, AmountOff(500)) == 1500
assert final_price(300, AmountOff(500)) == 0
print("ok")
