---
title: Design a parking lot
summary: >-
  A low-level design of a parking lot, step by step, from the questions you ask
  first to the classes, a class diagram, working code in four languages and the
  follow-ups interviewers ask next.
status: published
updated: '2026-12-07'
level: intermediate
---
## The problem

Picture a car park at a shopping centre. At the entrance a barrier hands you a ticket with the time printed on it. You drive in and take a space your car fits in. When you leave, you hand the ticket back, a machine works out how long you stayed and what you owe, and your space is free for the next car. Our job is to write the program behind that barrier and that machine.

This is a low-level design question. Low-level design, or LLD, means deciding which classes a program needs, what each one knows and does, and how they work together. It is about the shape of the code inside one program. Questions about many servers, networks and databases are high-level design, which has [its own section](/learn/system-design).

The interviewer usually gives you one sentence, "design a parking lot", and waits. They want to see you ask questions before you draw anything, because the answers decide the design. So that is where we start. If the words class, object and interface are new to you, read [SOLID principles](/learn/lld/solid-principles) first: this page uses its ideas and links back to them.

## Requirements

### What it must do

We ask the interviewer questions and write down the answers. Here is one reasonable set, the kind you would agree on in the first five minutes.

1. The lot has parking spots on one or more floors. Each spot is small, medium or large.
2. Vehicles come in the same three sizes: a motorcycle is small, a car is medium, a van or truck is large. A vehicle may park in a spot of its own size or bigger, never smaller.
3. When a vehicle arrives, the lot gives it a free spot and a ticket, or says there is no spot big enough.
4. When a vehicle leaves, the ticket is handed back, the lot works out the fee and the spot becomes free.
5. The fee is a price per started hour, set by the vehicle's size, with a minimum of one hour.
6. Anyone can ask how many spots of each size are free, for the sign at the entrance.

Each answer changes the code. Because a small vehicle may use a bigger spot, sizes need an order, so we can ask "is this spot at least as big as that vehicle?". "Per started hour" means 61 minutes costs two hours, so we must round up, not down. Charging by the vehicle's size, not the spot's, means a car that got a large spot because the medium ones were full still pays the car price, which is what a driver would call fair.

### What it must be good at

Non-functional requirements say how well the system must work, rather than what it does. Three matter here.

One spot must never go to two vehicles. A real car park can have two or three entrances, each with its own barrier, and two cars can arrive in the same second. If both barriers read "spot B1 is free" before either marks it taken, both cars are sent to B1. Our code has to make that impossible. We assume every barrier talks to the same running program; if each entrance ran its own copy, the copies would need to share their free spots through a database, which is beyond this design.

Finding a spot must stay fast as the lot grows. A big shopping-centre car park has around 3,000 spots. Checking them one by one would mean up to 3,000 checks for every car at the barrier. A computer does that in a few microseconds, so no driver would ever notice. The point is the habit interviewers look for: the same design would run a city's worth of car parks from one program, and there a cost that grows with every spot adds up. We want a fixed number of steps, however big the lot.

Prices must be easy to change. The owner will want weekend prices, a free first half hour or a flat evening rate long before they want a new kind of spot. Changing the price rule should not mean editing the code that parks cars.

### Out of scope

We also agree what we are not building, each with a reason, so the interviewer knows we chose to leave it out.

1. **Taking payment.** Card payments are their own system with their own rules. We return the amount owed and stop there.
2. **Reservations.** Booking a spot for later needs time slots and a plan for people who don't turn up. That is a different problem.
3. **Barriers, cameras and screens.** We receive "a vehicle arrived" as a method call and return an answer. The hardware calls us.
4. **Saving to a database.** We keep everything in memory, in the program's own variables. The follow-ups at the end come back to this.

## Core entities

A quick way to find the classes is to underline the nouns in the requirements: lot, spot, floor, vehicle, size, ticket, fee. Then we ask of each one: does it hold data or do something that nothing else does? If yes, it is probably a class. If no, it is probably a field on another class.

**Vehicle** holds a number plate and a size. That is all the lot needs to know about it. We don't make separate `Car`, `Motorcycle` and `Truck` classes, because they would differ only in their size and behave the same. A subclass is worth writing when it does something differently, and here nothing does.

**Size** is one of three values: small, medium, large. A type with a fixed list of named values is called an enumeration, or enum. We give the sizes an order, small before medium before large, so the code can compare them.

**Spot** holds an id like "B1", the floor it is on, its size, and the vehicle in it, if any.

**Floor** is not a class. Nothing in the requirements asks a floor to do anything, so it is just a number on each spot. If floors later needed their own entrances or their own signs, we would promote it to a class then.

**Ticket** is the record of one stay: an id, the vehicle, the spot it was given and the minute it arrived. The id is what the driver hands back.

**FeePolicy** is the rule that turns a ticket and a leaving time into a price. It is a separate entity because of the third non-functional requirement: prices change often, and we want to swap the rule without touching anything else. **HourlyFee** is the one rule we need today.

**ParkingLot** is the object the barriers talk to. It owns the spots, hands out tickets, takes them back and asks the fee policy for the price.

## Class diagram

A class diagram shows each class as a box. The top part of the box is the class's name, the middle part is the data it holds, and the bottom part is what it can do, its methods. The lines say how classes relate. A line with a hollow diamond means "holds": the parking lot holds spots and open tickets. A dashed line with a hollow triangle means "is a kind of": `HourlyFee` is a kind of `FeePolicy`. A plain arrow means "knows about": a ticket knows its spot and its vehicle, and a spot knows the vehicle parked in it.

![classes](/diagrams/prep/parking-lot/classes.svg)

### How the lot finds a spot quickly

The simple way to find a spot is to keep one list of all spots and walk along it until you find a free one that is big enough. That is up to 3,000 checks per car in a big lot.

Instead, the lot keeps three lists of free spots, one per size, like three trays at a cloakroom marked small, medium and large. When a car arrives, we look in the medium tray. If it has a spot, we take one off the end. If it is empty, we look in the large tray. That is at most three trays and one "take from the end", a fixed number of steps whether the lot has 30 spots or 30,000. When the car leaves, its spot goes back on the end of its own tray.

We try the smallest size that fits first, on purpose. If a motorcycle took a large spot while small ones were free, a truck arriving later might be turned away for no reason.

### How the lot finds a ticket

Open tickets are kept in a hash map from ticket id to ticket. (A hash map finds a value by its key in a fixed number of steps on average; [Hash maps and sets](/learn/dsa/hash-maps-and-sets) explains how.) When a ticket comes back, we find it straight away, and we remove it from the map, so the same ticket can't be used twice to leave.

### Why the time is passed in

`park` and `unpark` take the current minute as a number instead of reading the computer's clock. That looks odd at first, but it means a test can say "the car left at minute 90" and check the fee, without waiting 90 minutes. The code that calls us, the barrier, reads the clock and passes the time in. This is the same idea as the dependency inversion principle in [SOLID principles](/learn/lld/solid-principles): code that does the work should be handed the things it depends on, rather than reaching out for them.

## Design patterns used, and why

A design pattern is a well-known shape of code for a problem that comes up again and again, with a name so that people can talk about it quickly.

**Strategy.** The fee rule is the strategy pattern: an interface, `FeePolicy`, with one method, `fee`, and a class for each way of working out a price. `ParkingLot` only ever calls `fee`. It doesn't know or care whether the rule behind it is hourly, flat or free on Sundays. Think of the till in a café. At four o'clock the owner swaps the normal price list for the happy-hour one, and the till carries on adding up bills the same way. Nobody buys a new till to change the prices. When the owner wants a new price rule, we write one new class and hand it to the lot. `ParkingLot` doesn't change, so nothing in it can break. This is the open/closed principle at work.

**A pattern we chose not to use: Singleton.** Many write-ups make `ParkingLot` a singleton, a class that allows only one object of itself in the whole program. It sounds right, since there is one car park. But it makes testing painful: every test shares the same lot, still full of cars the last test parked. It also stops one program from ever running two car parks, which is the first thing a company with two shopping centres will ask for. We create one `ParkingLot` and pass it to whatever needs it. That gives one lot in practice, without forbidding a second.

## The code

The same design in all four languages. The tests that park and unpark vehicles are not shown, but they run against this exact code.

```go
package main

import (
	"errors"
	"fmt"
	"sync"
)

type Size int

const (
	Small Size = iota
	Medium
	Large
)

type Vehicle struct {
	Plate string
	Size  Size
}

type Spot struct {
	ID      string
	Floor   int
	Size    Size
	Vehicle *Vehicle
}

type Ticket struct {
	ID          int
	Vehicle     Vehicle
	Spot        *Spot
	EntryMinute int
}

type FeePolicy interface {
	Fee(t Ticket, exitMinute int) int
}

// HourlyFee charges Rates[size] per started hour, by vehicle size.
type HourlyFee struct {
	Rates map[Size]int
}

func (h HourlyFee) Fee(t Ticket, exitMinute int) int {
	minutes := exitMinute - t.EntryMinute
	hours := max(1, (minutes+59)/60)
	return hours * h.Rates[t.Vehicle.Size]
}

var (
	ErrUnknownTicket = errors.New("unknown ticket")
	ErrExitTooEarly  = errors.New("exit is before entry")
)

type ParkingLot struct {
	mu      sync.Mutex
	free    map[Size][]*Spot
	tickets map[int]Ticket
	nextID  int
	fees    FeePolicy
}

func NewParkingLot(spots []*Spot, fees FeePolicy) *ParkingLot {
	p := &ParkingLot{free: map[Size][]*Spot{}, tickets: map[int]Ticket{}, nextID: 1, fees: fees}
	for _, s := range spots {
		p.free[s.Size] = append(p.free[s.Size], s)
	}
	return p
}

// Park returns false when no free spot is big enough.
func (p *ParkingLot) Park(v Vehicle, minute int) (Ticket, bool) {
	p.mu.Lock()
	defer p.mu.Unlock()
	for size := v.Size; size <= Large; size++ {
		if n := len(p.free[size]); n > 0 {
			spot := p.free[size][n-1]
			p.free[size] = p.free[size][:n-1]
			spot.Vehicle = &v
			t := Ticket{ID: p.nextID, Vehicle: v, Spot: spot, EntryMinute: minute}
			p.nextID++
			p.tickets[t.ID] = t
			return t, true
		}
	}
	return Ticket{}, false
}

func (p *ParkingLot) Unpark(ticketID, minute int) (int, error) {
	p.mu.Lock()
	defer p.mu.Unlock()
	t, ok := p.tickets[ticketID]
	if !ok {
		return 0, ErrUnknownTicket
	}
	if minute < t.EntryMinute {
		return 0, ErrExitTooEarly
	}
	delete(p.tickets, ticketID)
	t.Spot.Vehicle = nil
	p.free[t.Spot.Size] = append(p.free[t.Spot.Size], t.Spot)
	return p.fees.Fee(t, minute), nil
}

func (p *ParkingLot) FreeCount(size Size) int {
	p.mu.Lock()
	defer p.mu.Unlock()
	return len(p.free[size])
}

// --- tests ---
func check(ok bool, what string) {
	if !ok {
		panic("failed: " + what)
	}
}

func main() {
	lot := NewParkingLot(
		[]*Spot{{ID: "A1", Floor: 0, Size: Small}, {ID: "A2", Floor: 0, Size: Medium}, {ID: "B1", Floor: 1, Size: Large}},
		HourlyFee{Rates: map[Size]int{Small: 10, Medium: 20, Large: 40}},
	)
	park := func(plate string, size Size, minute int) Ticket {
		t, ok := lot.Park(Vehicle{plate, size}, minute)
		check(ok, "park "+plate)
		return t
	}
	fee := func(id, minute int) int {
		f, err := lot.Unpark(id, minute)
		check(err == nil, fmt.Sprint("unpark ", id, err))
		return f
	}
	bike := park("BIKE-1", Small, 0)
	car1 := park("CAR-1", Medium, 0)
	car2 := park("CAR-2", Medium, 10)
	check(bike.Spot.ID == "A1" && car1.Spot.ID == "A2" && car2.Spot.ID == "B1", "spots")
	_, ok := lot.Park(Vehicle{"TRUCK-1", Large}, 15)
	check(!ok, "full")
	for s := Small; s <= Large; s++ {
		check(lot.FreeCount(s) == 0, "no free")
	}
	check(fee(car1.ID, 90) == 40, "car1 fee")
	check(lot.FreeCount(Medium) == 1 && car1.Spot.Vehicle == nil, "car1 freed")
	_, ok = lot.Park(Vehicle{"TRUCK-1", Large}, 95)
	check(!ok, "medium too small")
	check(fee(car2.ID, 70) == 20, "car2 fee")
	truck := park("TRUCK-1", Large, 80)
	check(truck.Spot.ID == "B1", "truck spot")
	_, err := lot.Unpark(bike.ID, -1)
	check(errors.Is(err, ErrExitTooEarly), "exit before entry")
	check(fee(bike.ID, 5) == 10, "bike fee")
	_, err = lot.Unpark(bike.ID, 6)
	check(errors.Is(err, ErrUnknownTicket), "used twice")
	_, err = lot.Unpark(999, 6)
	check(errors.Is(err, ErrUnknownTicket), "unknown")
	check(fee(truck.ID, 80+181) == 160, "truck fee")
	for s := Small; s <= Large; s++ {
		check(lot.FreeCount(s) == 1, "all free")
	}
	fmt.Println("ok")
}
```

```javascript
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
```

```python
import threading
from abc import ABC, abstractmethod
from dataclasses import dataclass
from enum import IntEnum


class Size(IntEnum):
    SMALL = 1
    MEDIUM = 2
    LARGE = 3


@dataclass
class Vehicle:
    plate: str
    size: Size


@dataclass
class Spot:
    id: str
    floor: int
    size: Size
    vehicle: Vehicle | None = None


@dataclass
class Ticket:
    id: int
    vehicle: Vehicle
    spot: Spot
    entry_minute: int


class FeePolicy(ABC):
    @abstractmethod
    def fee(self, ticket, exit_minute): ...


class HourlyFee(FeePolicy):
    def __init__(self, rates):
        self.rates = dict(rates)  # price per started hour, by vehicle size

    def fee(self, ticket, exit_minute):
        minutes = exit_minute - ticket.entry_minute
        hours = max(1, (minutes + 59) // 60)
        return hours * self.rates[ticket.vehicle.size]


class ParkingLot:
    def __init__(self, spots, fee_policy):
        self._free = {size: [] for size in Size}
        for spot in spots:
            self._free[spot.size].append(spot)
        self._tickets = {}
        self._next_id = 1
        self._fee_policy = fee_policy
        self._lock = threading.Lock()

    def park(self, vehicle, minute):
        with self._lock:
            for size in Size:
                if size >= vehicle.size and self._free[size]:
                    spot = self._free[size].pop()
                    spot.vehicle = vehicle
                    ticket = Ticket(self._next_id, vehicle, spot, minute)
                    self._next_id += 1
                    self._tickets[ticket.id] = ticket
                    return ticket
            return None

    def unpark(self, ticket_id, minute):
        with self._lock:
            ticket = self._tickets.get(ticket_id)
            if ticket is None:
                raise ValueError(f"unknown ticket {ticket_id}")
            if minute < ticket.entry_minute:
                raise ValueError("exit is before entry")
            del self._tickets[ticket_id]
            ticket.spot.vehicle = None
            self._free[ticket.spot.size].append(ticket.spot)
            return self._fee_policy.fee(ticket, minute)

    def free_count(self, size):
        with self._lock:
            return len(self._free[size])

# --- tests ---
def raises(f):
    try:
        f()
    except ValueError:
        return True
    return False


lot = ParkingLot(
    [Spot("A1", 0, Size.SMALL), Spot("A2", 0, Size.MEDIUM), Spot("B1", 1, Size.LARGE)],
    HourlyFee({Size.SMALL: 10, Size.MEDIUM: 20, Size.LARGE: 40}),
)
bike = lot.park(Vehicle("BIKE-1", Size.SMALL), 0)
car1 = lot.park(Vehicle("CAR-1", Size.MEDIUM), 0)
car2 = lot.park(Vehicle("CAR-2", Size.MEDIUM), 10)
assert (bike.spot.id, car1.spot.id, car2.spot.id) == ("A1", "A2", "B1")
assert lot.park(Vehicle("TRUCK-1", Size.LARGE), 15) is None
assert [lot.free_count(s) for s in Size] == [0, 0, 0]
assert lot.unpark(car1.id, 90) == 40          # 90 minutes is 2 started hours of a car
assert lot.free_count(Size.MEDIUM) == 1 and car1.spot.vehicle is None
assert lot.park(Vehicle("TRUCK-1", Size.LARGE), 95) is None  # a medium spot is too small
assert lot.unpark(car2.id, 70) == 20          # exactly 1 hour, car rate even in a large spot
truck = lot.park(Vehicle("TRUCK-1", Size.LARGE), 80)
assert truck.spot.id == "B1"
assert raises(lambda: lot.unpark(bike.id, -1))  # exit before entry is refused...
assert lot.unpark(bike.id, 5) == 10            # ...and the ticket still works; minimum 1 hour
assert raises(lambda: lot.unpark(bike.id, 6))  # a ticket can't be used twice
assert raises(lambda: lot.unpark(999, 6))
assert lot.unpark(truck.id, 80 + 181) == 160   # 181 minutes is 4 started hours
assert [lot.free_count(s) for s in Size] == [1, 1, 1]
print("ok")
```

```java
import java.util.ArrayDeque;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

enum Size { SMALL, MEDIUM, LARGE }

record Vehicle(String plate, Size size) {}

class Spot {
    final String id;
    final int floor;
    final Size size;
    Vehicle vehicle;

    Spot(String id, int floor, Size size) {
        this.id = id;
        this.floor = floor;
        this.size = size;
    }
}

record Ticket(int id, Vehicle vehicle, Spot spot, int entryMinute) {}

interface FeePolicy {
    int fee(Ticket ticket, int exitMinute);
}

class HourlyFee implements FeePolicy {
    private final Map<Size, Integer> rates;

    HourlyFee(Map<Size, Integer> rates) {
        this.rates = new EnumMap<>(rates);
    }

    @Override
    public int fee(Ticket ticket, int exitMinute) {
        int minutes = exitMinute - ticket.entryMinute();
        int hours = Math.max(1, (minutes + 59) / 60);
        return hours * rates.get(ticket.vehicle().size());
    }
}

class ParkingLot {
    private final Map<Size, ArrayDeque<Spot>> free = new EnumMap<>(Size.class);
    private final Map<Integer, Ticket> tickets = new HashMap<>();
    private final FeePolicy feePolicy;
    private int nextId = 1;

    ParkingLot(List<Spot> spots, FeePolicy feePolicy) {
        for (Size size : Size.values()) free.put(size, new ArrayDeque<>());
        for (Spot spot : spots) free.get(spot.size).push(spot);
        this.feePolicy = feePolicy;
    }

    synchronized Optional<Ticket> park(Vehicle vehicle, int minute) {
        for (Size size : Size.values()) {
            if (size.compareTo(vehicle.size()) >= 0 && !free.get(size).isEmpty()) {
                Spot spot = free.get(size).pop();
                spot.vehicle = vehicle;
                Ticket ticket = new Ticket(nextId++, vehicle, spot, minute);
                tickets.put(ticket.id(), ticket);
                return Optional.of(ticket);
            }
        }
        return Optional.empty();
    }

    synchronized int unpark(int ticketId, int minute) {
        Ticket ticket = tickets.get(ticketId);
        if (ticket == null) throw new IllegalArgumentException("unknown ticket " + ticketId);
        if (minute < ticket.entryMinute()) throw new IllegalArgumentException("exit is before entry");
        tickets.remove(ticketId);
        ticket.spot().vehicle = null;
        free.get(ticket.spot().size).push(ticket.spot());
        return feePolicy.fee(ticket, minute);
    }

    synchronized int freeCount(Size size) {
        return free.get(size).size();
    }
}

// --- tests ---
class Main {
    static void check(boolean ok, String what) {
        if (!ok) throw new RuntimeException("failed: " + what);
    }

    static boolean raises(Runnable r) {
        try {
            r.run();
        } catch (IllegalArgumentException e) {
            return true;
        }
        return false;
    }

    public static void main(String[] args) {
        ParkingLot lot = new ParkingLot(
            List.of(new Spot("A1", 0, Size.SMALL), new Spot("A2", 0, Size.MEDIUM), new Spot("B1", 1, Size.LARGE)),
            new HourlyFee(Map.of(Size.SMALL, 10, Size.MEDIUM, 20, Size.LARGE, 40)));
        Ticket bike = lot.park(new Vehicle("BIKE-1", Size.SMALL), 0).orElseThrow();
        Ticket car1 = lot.park(new Vehicle("CAR-1", Size.MEDIUM), 0).orElseThrow();
        Ticket car2 = lot.park(new Vehicle("CAR-2", Size.MEDIUM), 10).orElseThrow();
        check(bike.spot().id.equals("A1") && car1.spot().id.equals("A2") && car2.spot().id.equals("B1"), "spots");
        check(lot.park(new Vehicle("TRUCK-1", Size.LARGE), 15).isEmpty(), "full");
        for (Size s : Size.values()) check(lot.freeCount(s) == 0, "no free");
        check(lot.unpark(car1.id(), 90) == 40, "car1 fee");
        check(lot.freeCount(Size.MEDIUM) == 1 && car1.spot().vehicle == null, "car1 freed");
        check(lot.park(new Vehicle("TRUCK-1", Size.LARGE), 95).isEmpty(), "medium too small");
        check(lot.unpark(car2.id(), 70) == 20, "car2 fee");
        Ticket truck = lot.park(new Vehicle("TRUCK-1", Size.LARGE), 80).orElseThrow();
        check(truck.spot().id.equals("B1"), "truck spot");
        check(raises(() -> lot.unpark(bike.id(), -1)), "exit before entry");
        check(lot.unpark(bike.id(), 5) == 10, "bike fee");
        check(raises(() -> lot.unpark(bike.id(), 6)), "used twice");
        check(raises(() -> lot.unpark(999, 6)), "unknown");
        check(lot.unpark(truck.id(), 80 + 181) == 160, "truck fee");
        for (Size s : Size.values()) check(lot.freeCount(s) == 1, "all free");
        System.out.println("ok");
    }
}
```

## How the code works

Line numbers are from the Python tab. The other languages follow the same steps.

Lines 7 to 10 define `Size`. It is an `IntEnum`, an enum whose values are also numbers, so `Size.LARGE >= Size.MEDIUM` works. That comparison is how line 63 checks that a spot is big enough. Lines 13 to 32 are the three data classes. `@dataclass` tells Python to write the boring parts of a class for us, such as the constructor that stores each field.

Lines 35 to 37 are the `FeePolicy` interface. `ABC` and `@abstractmethod` mean "any class that calls itself a FeePolicy must have a `fee` method". Python will refuse to create one that doesn't.

Lines 44 to 47 work out the fee. Line 46 rounds up to whole hours with a small trick: add 59 minutes, then divide by 60 and drop the remainder. 60 minutes gives 119 // 60 = 1 hour. 61 minutes gives 120 // 60 = 2 hours, which is the "started hour" rule. 5 minutes gives 64 // 60 = 1. A stay of 0 minutes gives 59 // 60 = 0, so `max(1, ...)` lifts it to the one-hour minimum. Line 47 multiplies by the rate for the vehicle's size, not the spot's.

Lines 52 to 54 build the three trays: a dictionary from each size to a list, then every spot goes into the list for its size. Line 58 makes a lock. A lock is like the single key to a shop's back room: only the person holding it can go in, and everyone else waits until it is handed back. Every method starts with `with self._lock:`, which takes the key and gives it back at the end of the block, even if an error is raised. So two barriers can never be inside `park` at the same time, and one spot can never be handed out twice. That holds because both barriers call the same program; a lock inside one program can't stop a second copy running on another machine.

Lines 62 to 69 are parking. `for size in Size` goes through small, medium, large in that order. Line 63 skips sizes that are too small and trays that are empty. An empty list counts as false in Python, so `self._free[size]` means "this tray has something in it". Line 64 takes the last spot off the tray, line 65 records the vehicle in it, and lines 66 to 68 make a ticket with the next id and remember it. If no size works, line 70 returns `None`, meaning "no spot big enough".

Lines 74 to 82 are leaving. Lines 75 to 78 check everything before changing anything: an unknown ticket, or one already used, raises an error, and so does a leaving time before the arrival time. Because the checks come first, a bad call leaves the lot exactly as it was. Only then does line 79 forget the ticket, line 80 empty the spot, line 81 put the spot back on its tray, and line 82 ask the fee policy for the price.

Each language says "no spot" in its own way. Python returns `None`, Java returns an empty `Optional<Ticket>`, C++ an empty `std::optional<Ticket>`, JavaScript `null`, and Go returns the ticket plus a `bool` that is `false`. For a bad ticket, Python, Java, C++ and JavaScript throw an exception, while Go returns an `error` value, which is how Go code reports failure.

The lock differs too. Java marks the three methods `synchronized`, which gives each `ParkingLot` object a built-in lock. C++ uses a `std::mutex` with `std::lock_guard`, and Go a `sync.Mutex` with `defer p.mu.Unlock()`, both of which release the lock however the method ends. JavaScript has no lock, because JavaScript runs one piece of code at a time: once `park` starts, nothing else runs until it returns. That stays true only while `park` and `unpark` never wait on anything with `await` halfway through.

In C++, the trays hold pointers to spots stored in a `std::vector`. That is safe here only because the vector is filled once in the constructor and never grows afterwards. A growing vector moves its items to new memory, which would leave the pointers aimed at the old place.

## A walk through one afternoon

Here is the lot from the tests: spot A1 is small and A2 is medium, both on floor 0, and B1 is large, on floor 1. The hourly rates are 10 for small vehicles, 20 for medium and 40 for large. The last column counts free small, medium and large spots after each event.

| Minute | What happens | Result | Free |
|---|---|---|---|
| 0 | Motorcycle BIKE-1 arrives | Small tray has A1: ticket 1 | 0, 1, 1 |
| 0 | Car CAR-1 arrives | Medium tray has A2: ticket 2 | 0, 0, 1 |
| 5 | BIKE-1 leaves after 5 minutes | Pays 10, the one-hour minimum | 1, 0, 1 |
| 10 | Car CAR-2 arrives | Medium tray empty, large has B1: ticket 3 | 1, 0, 0 |
| 15 | Truck TRUCK-1 arrives | Large tray empty: no spot | 1, 0, 0 |
| 70 | CAR-2 leaves after 60 minutes | Pays 20: one hour at the car rate, though it used a large spot | 1, 0, 1 |
| 80 | TRUCK-1 arrives | Large tray has B1 again: ticket 4 | 1, 0, 0 |
| 90 | CAR-1 leaves after 90 minutes | Pays 40: two started hours at 20 | 1, 1, 0 |

At minute 15 a small spot is free, but the truck can't use it, because a vehicle never goes in a spot smaller than itself. At minute 10 the opposite happens: CAR-2 takes the large spot because no medium one is free, and that is exactly why the truck is turned away five minutes later. A smarter lot might keep a few large spots back for large vehicles. That is a fair thing to raise with the interviewer, and it is a trade: cars would be turned away while a large spot sits empty.

## Complexity

Let `S` be the number of spots. Building the lot puts each spot on a tray once, which is O(S) time.

`park` looks at no more than three trays and takes one spot off the end of a list. That is a fixed number of steps however many spots there are, so it is O(1). `unpark` finds the ticket in the hash map, which is O(1) on average, and adds the spot back to the end of a list, which is O(1) on average too: now and then the list has to grow, and the occasional copy is spread across many cheap adds. `free_count` reads a list's length, which every one of the four languages keeps ready, so it is O(1).

The lot uses O(S) memory: the spots, the trays, and the open tickets, of which there can't be more than there are spots.

The lock means calls happen one at a time. That would be a worry if each call took long, but `park` and `unpark` do a few steps each, a few microseconds at most. Even a busy car park sees a few cars a second, so the barriers will almost never queue behind the lock.

## Extensions and follow-ups

Once the basic design works, the interviewer changes the problem to see whether the design bends or breaks. Here are the common ones, with how this design takes each.

### "The same car can't be inside twice"

Add a second hash map, from number plate to ticket. `park` checks it first and refuses a plate that is already inside, and `unpark` removes the plate. Both stay O(1) on average. It is a good one to raise yourself, since a copied ticket or a mis-read plate could otherwise give one car two spots.

### "Give each car the free spot nearest the entrance"

A plain list gives us whichever spot was freed last. To always get the nearest, each tray becomes a heap, also called a priority queue: a structure that always hands back its smallest item, here the spot with the shortest distance to the entrance. Taking from a heap or adding to it costs O(log S) instead of O(1). With 3,000 spots, log₂ 3,000 is about 12 steps, so the price of the nicer behaviour is small.

### "Some spots have electric-vehicle chargers"

Now a spot has a feature as well as a size. We can keep separate trays for charging spots of each size. A vehicle that needs charging looks in the charging trays first, and other vehicles only use charging spots when nothing else is free. The rest of the code doesn't change: it still takes a spot from a tray and puts it back.

### "Weekends cost more" or "the first 30 minutes are free"

This is the change the strategy pattern was for. We write a new class that implements `FeePolicy` and hand it to the lot. A "first 30 minutes free" rule can even wrap the existing one, so the two rules stay separate:

```python
from types import SimpleNamespace


class FeePolicy:
    def fee(self, ticket, exit_minute):
        raise NotImplementedError


class FirstHalfHourFree(FeePolicy):
    def __init__(self, inner):
        self.inner = inner  # the rule to use after 30 minutes

    def fee(self, ticket, exit_minute):
        if exit_minute - ticket.entry_minute <= 30:
            return 0
        return self.inner.fee(ticket, exit_minute)

# --- tests ---
class FlatTen(FeePolicy):
    def fee(self, ticket, exit_minute):
        return 10

policy = FirstHalfHourFree(FlatTen())
ticket = SimpleNamespace(entry_minute=0)
assert policy.fee(ticket, 30) == 0
assert policy.fee(ticket, 31) == 10
print("ok")
```

Wrapping one object in another that has the same methods, to add a little behaviour, is called the decorator pattern. `ParkingLot` hasn't changed at all.

### "Show free spots on a sign on every floor"

The signs could ask `free_count` every few seconds. That is simple, but a sign may be a few seconds out of date and most of the questions are wasted, because nothing changed. Or the lot could keep a list of listeners and tell each one after every park and unpark, which is called the observer pattern. The sign is then always right, at the cost of the lot knowing that listeners exist. For a sign that refreshes every few seconds, asking is fine. For an app showing live spaces to thousands of drivers, telling is better.

### "What happens if the program restarts?"

Everything lives in memory, so a crash forgets every open ticket and nobody can be charged correctly. A real system saves each ticket to a database when it is created and marks it closed when it is paid, and rebuilds the free trays from the database when it starts. The classes stay the same. The lot gets one more thing handed to it, something that saves tickets, in the same way it is handed its fee policy.

## Questions interviewers ask

- **What do you ask before designing?** Spot and vehicle sizes, whether small vehicles may use big spots, how fees work, and how many entrances there are.
- **How do two barriers avoid giving away the same spot?** Taking a spot from the free tray and recording it happen under one lock, as a single step.
- **Why is the fee rule a separate object?** Pricing changes often; a new `FeePolicy` changes the price without touching `ParkingLot` (the strategy pattern).
- **Why pass the current time in instead of reading the clock?** Tests can then use any time they like, and results don't depend on when they run.
- **How does finding a spot stay O(1) as the lot grows?** Free spots are kept in one list per size, so finding one is a pop, not a search.
- **What changes if each entrance runs its own copy of the program?** Free spots must live in a shared store, such as a database row per spot claimed with a conditional update.
