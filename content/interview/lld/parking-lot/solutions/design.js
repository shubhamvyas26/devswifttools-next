const Size = Object.freeze({ SMALL: 1, MEDIUM: 2, LARGE: 3 });
const SIZES = [Size.SMALL, Size.MEDIUM, Size.LARGE];

class Spot {
  constructor(id, floor, size) {
    this.id = id;
    this.floor = floor;
    this.size = size;
    this.vehicle = null;
  }
}

class HourlyFee {
  constructor(rates) {
    this.rates = new Map(rates); // price per started hour, by vehicle size
  }

  fee(ticket, exitMinute) {
    const minutes = exitMinute - ticket.entryMinute;
    const hours = Math.max(1, Math.ceil(minutes / 60));
    return hours * this.rates.get(ticket.vehicle.size);
  }
}

// JavaScript runs one piece of code at a time, so park and unpark can't overlap: no lock needed.
class ParkingLot {
  #free = new Map(SIZES.map((size) => [size, []]));
  #tickets = new Map();
  #nextId = 1;
  #feePolicy;

  constructor(spots, feePolicy) {
    for (const spot of spots) this.#free.get(spot.size).push(spot);
    this.#feePolicy = feePolicy;
  }

  park(vehicle, minute) {
    for (const size of SIZES) {
      const free = this.#free.get(size);
      if (size >= vehicle.size && free.length > 0) {
        const spot = free.pop();
        spot.vehicle = vehicle;
        const ticket = { id: this.#nextId++, vehicle, spot, entryMinute: minute };
        this.#tickets.set(ticket.id, ticket);
        return ticket;
      }
    }
    return null;
  }

  unpark(ticketId, minute) {
    const ticket = this.#tickets.get(ticketId);
    if (!ticket) throw new Error(`unknown ticket ${ticketId}`);
    if (minute < ticket.entryMinute) throw new Error('exit is before entry');
    this.#tickets.delete(ticketId);
    ticket.spot.vehicle = null;
    this.#free.get(ticket.spot.size).push(ticket.spot);
    return this.#feePolicy.fee(ticket, minute);
  }

  freeCount(size) {
    return this.#free.get(size).length;
  }
}

// --- tests ---
const check = (ok, what) => { if (!ok) throw new Error(`failed: ${what}`); };
const raises = (f) => { try { f(); } catch { return true; } return false; };

const lot = new ParkingLot(
  [new Spot('A1', 0, Size.SMALL), new Spot('A2', 0, Size.MEDIUM), new Spot('B1', 1, Size.LARGE)],
  new HourlyFee([[Size.SMALL, 10], [Size.MEDIUM, 20], [Size.LARGE, 40]]),
);
const bike = lot.park({ plate: 'BIKE-1', size: Size.SMALL }, 0);
const car1 = lot.park({ plate: 'CAR-1', size: Size.MEDIUM }, 0);
const car2 = lot.park({ plate: 'CAR-2', size: Size.MEDIUM }, 10);
check(bike.spot.id === 'A1' && car1.spot.id === 'A2' && car2.spot.id === 'B1', 'spots');
check(lot.park({ plate: 'TRUCK-1', size: Size.LARGE }, 15) === null, 'full');
check(SIZES.every((s) => lot.freeCount(s) === 0), 'no free');
check(lot.unpark(car1.id, 90) === 40, 'car1 fee');
check(lot.freeCount(Size.MEDIUM) === 1 && car1.spot.vehicle === null, 'car1 freed');
check(lot.park({ plate: 'TRUCK-1', size: Size.LARGE }, 95) === null, 'medium too small');
check(lot.unpark(car2.id, 70) === 20, 'car2 fee');
const truck = lot.park({ plate: 'TRUCK-1', size: Size.LARGE }, 80);
check(truck.spot.id === 'B1', 'truck spot');
check(raises(() => lot.unpark(bike.id, -1)), 'exit before entry');
check(lot.unpark(bike.id, 5) === 10, 'bike fee');
check(raises(() => lot.unpark(bike.id, 6)), 'used twice');
check(raises(() => lot.unpark(999, 6)), 'unknown');
check(lot.unpark(truck.id, 80 + 181) === 160, 'truck fee');
check(SIZES.every((s) => lot.freeCount(s) === 1), 'all free');
console.log('ok');
