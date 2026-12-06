// Before: every new kind of discount means editing this method.
class PricingBefore {
    static int finalPrice(int cents, String customer) {
        if (customer.equals("student")) return cents * 90 / 100;
        if (customer.equals("senior")) return cents * 80 / 100;
        return cents;
    }
}

// After: each discount is its own class, and finalPrice never changes.
interface Discount {
    int apply(int cents);
}

class NoDiscount implements Discount {
    public int apply(int cents) {
        return cents;
    }
}

class PercentOff implements Discount {
    private final int percent;

    PercentOff(int percent) {
        this.percent = percent;
    }

    public int apply(int cents) {
        return cents * (100 - percent) / 100;
    }
}

class AmountOff implements Discount { // added later, without touching finalPrice
    private final int off;

    AmountOff(int off) {
        this.off = off;
    }

    public int apply(int cents) {
        return Math.max(0, cents - off);
    }
}

class Pricing {
    static int finalPrice(int cents, Discount discount) {
        return discount.apply(cents);
    }
}

// --- tests ---
class Main {
    static void check(boolean ok, String what) {
        if (!ok) throw new RuntimeException("failed: " + what);
    }

    public static void main(String[] args) {
        check(PricingBefore.finalPrice(2000, "student") == 1800, "student");
        check(PricingBefore.finalPrice(2000, "senior") == 1600, "senior");
        check(PricingBefore.finalPrice(2000, "anyone") == 2000, "anyone");
        check(Pricing.finalPrice(2000, new NoDiscount()) == 2000, "none");
        check(Pricing.finalPrice(2000, new PercentOff(10)) == 1800, "10%");
        check(Pricing.finalPrice(2000, new PercentOff(20)) == 1600, "20%");
        check(Pricing.finalPrice(2000, new AmountOff(500)) == 1500, "500 off");
        check(Pricing.finalPrice(300, new AmountOff(500)) == 0, "not below 0");
        System.out.println("ok");
    }
}
