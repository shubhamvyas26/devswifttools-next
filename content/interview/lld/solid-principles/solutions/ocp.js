// Before: every new kind of discount means editing this function.
function finalPriceBefore(cents, customer) {
  if (customer === 'student') return Math.floor((cents * 90) / 100);
  if (customer === 'senior') return Math.floor((cents * 80) / 100);
  return cents;
}

// After: each discount is its own class, and finalPrice never changes.
// JavaScript has no interfaces: any object with an apply(cents) method is a discount.
class NoDiscount {
  apply(cents) {
    return cents;
  }
}

class PercentOff {
  constructor(percent) {
    this.percent = percent;
  }

  apply(cents) {
    return Math.floor((cents * (100 - this.percent)) / 100);
  }
}

class AmountOff { // added later, without touching finalPrice
  constructor(off) {
    this.off = off;
  }

  apply(cents) {
    return Math.max(0, cents - this.off);
  }
}

function finalPrice(cents, discount) {
  return discount.apply(cents);
}

// --- tests ---
const cases = [
  [finalPriceBefore(2000, 'student'), 1800],
  [finalPriceBefore(2000, 'senior'), 1600],
  [finalPriceBefore(2000, 'anyone'), 2000],
  [finalPrice(2000, new NoDiscount()), 2000],
  [finalPrice(2000, new PercentOff(10)), 1800],
  [finalPrice(2000, new PercentOff(20)), 1600],
  [finalPrice(2005, new PercentOff(10)), 1804],
  [finalPrice(2000, new AmountOff(500)), 1500],
  [finalPrice(300, new AmountOff(500)), 0],
];
cases.forEach(([got, want], k) => { if (got !== want) throw new Error(`case ${k}: got ${got}`); });
console.log('ok');
