---
title: Design an elevator system
summary: >-
  Elevators for an office building: requirements, the LOOK scheduling
  rule that keeps a car moving one way while it has stops ahead, a
  dispatcher that picks which car answers a call, a step-by-step
  simulation you can test, and working code in four languages.
status: published
updated: '2026-12-07'
level: intermediate
---
## The problem

An office building's first elevator software served requests in the order they were pressed. At 9 am the lobby car went up to 12, down to 3, up to 9, down to 2, crossing the same floors again and again. People on the 7th floor watched it pass them twice without stopping. The fix every real elevator uses is simple to state: **keep going in the same direction while there are stops ahead, then turn around.** That rule is called LOOK, and the interview question is about building it cleanly and deciding which car answers a call when there are several.

## Requirements

### What it must do

1. Each car accepts **stops** (from its buttons inside, or assigned by the dispatcher) and serves them.
2. A car keeps moving in its current direction while it has stops ahead; then it reverses; with no stops, it waits.
3. A **hall call** (someone pressing a button on a floor) is assigned to the car that can get there soonest.
4. The system moves in **steps**: each step, every car moves one floor or stops to open its doors.

### What it must be good at

- **Testable:** a simulation step instead of real time, so tests can run a whole morning instantly.
- **Swappable dispatch rule:** buildings tune this; the rule should be its own class.

### Out of scope

Door timing, weight limits, emergency modes and up/down hall-button direction (covered under extensions).

## Core entities

| Entity | Knows | Does |
|---|---|---|
| `Car` | current floor, direction (up, down, idle), set of stops, a log of floors it opened at | `add_stop`, `step` |
| `Dispatcher` | all cars, the cost rule | `call(floor)` picks a car and gives it the stop |
| Cost rule | how long a car would take to reach a floor | `cost(car, floor)` |

## Class diagram

![Class diagram: the Dispatcher has many Cars, each with a floor, direction and stops, plus add_stop and step; it chooses a car using a swappable cost function](/diagrams/lld/elevator.svg)

### The LOOK rule, one step at a time

Each `step`:

1. If the car's current floor is a stop, open the doors there (remove the stop, log it) and don't move.
2. If there are no stops, become idle.
3. If idle, head toward the nearest stop (up on a tie).
4. If no stop lies ahead in the current direction, reverse.
5. Move one floor; if that floor is a stop, open the doors.

### Choosing a car

The cost of sending car C to floor f, in floors travelled:

- **Idle:** the distance `|f − floor|`.
- **Moving toward f:** also the distance; it will pass f on the way.
- **Moving away from f:** it must finish its trip first: distance to its farthest stop ahead, plus from there back to f.

The cheapest car wins; ties go to the lowest-numbered car so results are repeatable.

## Design patterns used, and why

- **Strategy** for the cost rule: a building might prefer fewer stops per car or energy saving, and can swap the rule without touching `Car`.
- **Simulation step** instead of threads and timers: the whole system's behaviour is deterministic, so tests can check exact floor sequences.

## The code

The tests check that a car serves stops in sweep order, that a stop added behind a moving car waits until it turns around, and that the dispatcher picks the car moving toward a call over an idle car farther away.


```go
package main

import (
	"fmt"
	"slices"
)

type Car struct {
	ID, Floor, Dir int // Dir: +1 up, -1 down, 0 idle
	stops          map[int]bool
	Opened         []int
}

func NewCar(id, floor int) *Car { return &Car{ID: id, Floor: floor, stops: map[int]bool{}} }

func (c *Car) AddStop(f int) { c.stops[f] = true }

func (c *Car) aheadIn(dir int) (farthest int, ok bool) {
	for f := range c.stops {
		if (f-c.Floor)*dir > 0 && (!ok || (f-farthest)*dir > 0) {
			farthest, ok = f, true
		}
	}
	return farthest, ok
}

func (c *Car) open() bool {
	if c.stops[c.Floor] {
		delete(c.stops, c.Floor)
		c.Opened = append(c.Opened, c.Floor)
		return true
	}
	return false
}

// Step moves the car one floor, or opens its doors, following the LOOK rule.
func (c *Car) Step() {
	if c.open() {
		return
	}
	if len(c.stops) == 0 {
		c.Dir = 0
		return
	}
	if c.Dir == 0 {
		nearest, best := 0, -1
		for f := range c.stops {
			d := max(f-c.Floor, c.Floor-f)
			if best == -1 || d < best || (d == best && f > nearest) {
				nearest, best = f, d
			}
		}
		c.Dir = 1
		if nearest < c.Floor {
			c.Dir = -1
		}
	}
	if _, ok := c.aheadIn(c.Dir); !ok {
		c.Dir = -c.Dir
	}
	c.Floor += c.Dir
	c.open()
}

// Cost is the default rule: floors travelled before reaching f.
func Cost(c *Car, f int) int {
	dist := max(f-c.Floor, c.Floor-f)
	if c.Dir == 0 || (f-c.Floor)*c.Dir >= 0 {
		return dist
	}
	far, ok := c.aheadIn(c.Dir)
	if !ok {
		return dist
	}
	return max(far-c.Floor, c.Floor-far) + max(far-f, f-far)
}

type Dispatcher struct {
	Cars []*Car
	Cost func(*Car, int) int
}

func (d *Dispatcher) Call(f int) *Car {
	best := d.Cars[0]
	for _, c := range d.Cars[1:] {
		if d.Cost(c, f) < d.Cost(best, f) {
			best = c
		}
	}
	best.AddStop(f)
	return best
}

func (d *Dispatcher) Step() {
	for _, c := range d.Cars {
		c.Step()
	}
}

// --- tests ---
func run(c *Car, steps int) {
	for range steps {
		c.Step()
	}
}

func main() {
	c := NewCar(1, 0)
	for _, f := range []int{5, 2, 8} {
		c.AddStop(f)
	}
	run(c, 20)
	if !slices.Equal(c.Opened, []int{2, 5, 8}) {
		panic(fmt.Sprint("sweep order: ", c.Opened))
	}

	c = NewCar(1, 0)
	c.AddStop(8)
	run(c, 3) // now at floor 3, going up
	c.AddStop(1)
	c.AddStop(6)
	run(c, 30)
	if !slices.Equal(c.Opened, []int{6, 8, 1}) || c.Dir != 0 {
		panic(fmt.Sprint("finish going up, then come back: ", c.Opened))
	}

	idle, busy := NewCar(1, 0), NewCar(2, 10)
	busy.AddStop(0)
	busy.Step() // floor 9, going down
	d := &Dispatcher{Cars: []*Car{idle, busy}, Cost: Cost}
	if d.Call(6) != busy {
		panic("car 2 passes floor 6 on its way down")
	}
	if d.Call(12) != idle {
		panic("car 2 is heading away from 12")
	}
	for range 40 {
		d.Step()
	}
	if !slices.Equal(idle.Opened, []int{12}) || !slices.Equal(busy.Opened, []int{6, 0}) {
		panic(fmt.Sprint(idle.Opened, busy.Opened))
	}
	fmt.Println("ok")
}
```

```javascript
class Car {
  constructor(id, floor) {
    Object.assign(this, { id, floor, dir: 0, stops: new Set(), opened: [] });
  }

  addStop(f) {
    this.stops.add(f);
  }

  // The farthest stop ahead in a direction, or undefined if there is none.
  aheadIn(dir) {
    const ahead = [...this.stops].filter((f) => (f - this.floor) * dir > 0);
    return ahead.length ? ahead.reduce((a, b) => ((b - a) * dir > 0 ? b : a)) : undefined;
  }

  #open() {
    if (!this.stops.has(this.floor)) return false;
    this.stops.delete(this.floor);
    this.opened.push(this.floor);
    return true;
  }

  // Moves one floor, or opens the doors, following the LOOK rule.
  step() {
    if (this.#open()) return;
    if (this.stops.size === 0) {
      this.dir = 0;
      return;
    }
    if (this.dir === 0) {
      const dist = (f) => Math.abs(f - this.floor);
      const nearest = [...this.stops].reduce((a, b) => (dist(b) < dist(a) || (dist(b) === dist(a) && b > a) ? b : a));
      this.dir = nearest < this.floor ? -1 : 1;
    }
    if (this.aheadIn(this.dir) === undefined) this.dir = -this.dir;
    this.floor += this.dir;
    this.#open();
  }
}

// The default rule: floors travelled before reaching f.
function cost(car, f) {
  const dist = Math.abs(f - car.floor);
  if (car.dir === 0 || (f - car.floor) * car.dir >= 0) return dist;
  const far = car.aheadIn(car.dir);
  return far === undefined ? dist : Math.abs(far - car.floor) + Math.abs(far - f);
}

class Dispatcher {
  constructor(cars, costRule = cost) {
    Object.assign(this, { cars, costRule });
  }
  call(f) {
    const best = this.cars.reduce((a, b) => (this.costRule(b, f) < this.costRule(a, f) ? b : a));
    best.addStop(f);
    return best;
  }
  step() {
    this.cars.forEach((c) => c.step());
  }
}

// --- tests ---
const run = (c, n) => { for (let i = 0; i < n; i++) c.step(); };

let c = new Car(1, 0);
[5, 2, 8].forEach((f) => c.addStop(f));
run(c, 20);
if (c.opened.join() !== '2,5,8') throw new Error(`sweep order: ${c.opened}`);

c = new Car(1, 0);
c.addStop(8);
run(c, 3); // now at floor 3, going up
c.addStop(1);
c.addStop(6);
run(c, 30);
if (c.opened.join() !== '6,8,1' || c.dir !== 0) throw new Error(`finish going up first: ${c.opened}`);

const idle = new Car(1, 0), busy = new Car(2, 10);
busy.addStop(0);
busy.step(); // floor 9, going down
const d = new Dispatcher([idle, busy]);
if (d.call(6) !== busy) throw new Error('car 2 passes floor 6 on its way down');
if (d.call(12) !== idle) throw new Error('car 2 is heading away from 12');
for (let i = 0; i < 40; i++) d.step();
if (idle.opened.join() !== '12' || busy.opened.join() !== '6,0') throw new Error(`${idle.opened} ${busy.opened}`);
console.log('ok');
```

```python
class Car:
    def __init__(self, id, floor):
        self.id, self.floor, self.dir = id, floor, 0  # dir: +1 up, -1 down, 0 idle
        self.stops = set()
        self.opened = []

    def add_stop(self, f):
        self.stops.add(f)

    def ahead_in(self, d):
        """The farthest stop ahead in direction d, or None."""
        ahead = [f for f in self.stops if (f - self.floor) * d > 0]
        return max(ahead, key=lambda f: f * d) if ahead else None

    def _open(self):
        if self.floor in self.stops:
            self.stops.remove(self.floor)
            self.opened.append(self.floor)
            return True
        return False

    def step(self):
        """Moves one floor, or opens the doors, following the LOOK rule."""
        if self._open():
            return
        if not self.stops:
            self.dir = 0
            return
        if self.dir == 0:
            nearest = min(self.stops, key=lambda f: (abs(f - self.floor), -f))
            self.dir = -1 if nearest < self.floor else 1
        if self.ahead_in(self.dir) is None:
            self.dir = -self.dir
        self.floor += self.dir
        self._open()


def cost(car, f):
    """The default rule: floors travelled before reaching f."""
    dist = abs(f - car.floor)
    if car.dir == 0 or (f - car.floor) * car.dir >= 0:
        return dist
    far = car.ahead_in(car.dir)
    return dist if far is None else abs(far - car.floor) + abs(far - f)


class Dispatcher:
    def __init__(self, cars, cost_rule=cost):
        self.cars, self.cost_rule = cars, cost_rule

    def call(self, f):
        best = min(self.cars, key=lambda c: (self.cost_rule(c, f), c.id))
        best.add_stop(f)
        return best

    def step(self):
        for c in self.cars:
            c.step()

# --- tests ---
def run(c, n):
    for _ in range(n):
        c.step()

c = Car(1, 0)
for f in (5, 2, 8):
    c.add_stop(f)
run(c, 20)
assert c.opened == [2, 5, 8], c.opened

c = Car(1, 0)
c.add_stop(8)
run(c, 3)  # now at floor 3, going up
c.add_stop(1); c.add_stop(6)
run(c, 30)
assert c.opened == [6, 8, 1] and c.dir == 0, c.opened

idle, busy = Car(1, 0), Car(2, 10)
busy.add_stop(0)
busy.step()  # floor 9, going down
d = Dispatcher([idle, busy])
assert d.call(6) is busy, "car 2 passes floor 6 on its way down"
assert d.call(12) is idle, "car 2 is heading away from 12"
for _ in range(40):
    d.step()
assert idle.opened == [12] and busy.opened == [6, 0], (idle.opened, busy.opened)
print("ok")
```

```java
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.function.ToIntBiFunction;

class Car {
    final int id;
    int floor, dir; // dir: +1 up, -1 down, 0 idle
    final Set<Integer> stops = new HashSet<>();
    final List<Integer> opened = new ArrayList<>();

    Car(int id, int floor) { this.id = id; this.floor = floor; }

    void addStop(int f) { stops.add(f); }

    /** The farthest stop ahead in direction d, or null. */
    Integer aheadIn(int d) {
        Integer far = null;
        for (int f : stops) if ((f - floor) * d > 0 && (far == null || (f - far) * d > 0)) far = f;
        return far;
    }

    private boolean open() {
        if (!stops.remove(floor)) return false;
        opened.add(floor);
        return true;
    }

    /** Moves one floor, or opens the doors, following the LOOK rule. */
    void step() {
        if (open()) return;
        if (stops.isEmpty()) {
            dir = 0;
            return;
        }
        if (dir == 0) {
            int nearest = 0, best = -1;
            for (int f : stops) {
                int d = Math.abs(f - floor);
                if (best == -1 || d < best || (d == best && f > nearest)) {
                    nearest = f;
                    best = d;
                }
            }
            dir = nearest < floor ? -1 : 1;
        }
        if (aheadIn(dir) == null) dir = -dir;
        floor += dir;
        open();
    }
}

class Dispatcher {
    /** The default rule: floors travelled before reaching f. */
    static int cost(Car c, int f) {
        int dist = Math.abs(f - c.floor);
        if (c.dir == 0 || (f - c.floor) * c.dir >= 0) return dist;
        Integer far = c.aheadIn(c.dir);
        return far == null ? dist : Math.abs(far - c.floor) + Math.abs(far - f);
    }

    final List<Car> cars;
    final ToIntBiFunction<Car, Integer> costRule;

    Dispatcher(List<Car> cars, ToIntBiFunction<Car, Integer> costRule) { this.cars = cars; this.costRule = costRule; }

    Car call(int f) {
        Car best = cars.get(0);
        for (Car c : cars) if (costRule.applyAsInt(c, f) < costRule.applyAsInt(best, f)) best = c;
        best.addStop(f);
        return best;
    }

    void step() { cars.forEach(Car::step); }
}

// --- tests ---
class Main {
    static void run(Car c, int n) { for (int i = 0; i < n; i++) c.step(); }
    static void check(boolean ok, String what) { if (!ok) throw new RuntimeException(what); }

    public static void main(String[] args) {
        Car c = new Car(1, 0);
        for (int f : new int[] {5, 2, 8}) c.addStop(f);
        run(c, 20);
        check(c.opened.equals(List.of(2, 5, 8)), "sweep order: " + c.opened);

        c = new Car(1, 0);
        c.addStop(8);
        run(c, 3); // now at floor 3, going up
        c.addStop(1);
        c.addStop(6);
        run(c, 30);
        check(c.opened.equals(List.of(6, 8, 1)) && c.dir == 0, "finish going up first: " + c.opened);

        Car idle = new Car(1, 0), busy = new Car(2, 10);
        busy.addStop(0);
        busy.step(); // floor 9, going down
        Dispatcher d = new Dispatcher(List.of(idle, busy), Dispatcher::cost);
        check(d.call(6) == busy, "car 2 passes floor 6 on its way down");
        check(d.call(12) == idle, "car 2 is heading away from 12");
        for (int i = 0; i < 40; i++) d.step();
        check(idle.opened.equals(List.of(12)) && busy.opened.equals(List.of(6, 0)), idle.opened + " " + busy.opened);
        System.out.println("ok");
    }
}
```

## How the code works

**One rule per step.** `step` either opens the doors at the current floor or moves one floor. Because the car looks for stops **ahead in its current direction** before reversing, a stop behind it waits: in the second test the car is at floor 3 heading for 8 when someone adds 1 and 6. It serves 6 and 8 first, then turns and serves 1, and finally goes idle.

**Choosing a direction from idle.** An idle car heads toward its nearest stop. With stops 5, 2 and 8 from floor 0, the nearest is 2, so it goes up and serves 2, 5, 8 in one sweep, instead of the 5, 2, 8 order they were pressed in.

**Dispatching by cost.** Car 2 is at floor 9 heading down to 0; car 1 is idle at 0. A call at 6 costs car 2 three floors (it passes 6 on the way) and car 1 six, so car 2 gets it. A call at 12 costs car 2 nine floors down plus twelve back up, 21, against twelve for car 1, so car 1 gets it.

## A walk through the second test

| Step | Floor | Direction | Stops | Doors open at |
|---|---|---|---|---|
| start | 0 | idle | 8 | |
| 1–3 | 1, 2, 3 | up | 8 | |
| add 1 and 6 | 3 | up | 1, 6, 8 | |
| 4–6 | 4, 5, 6 | up | 1, 8 | 6 |
| 7–8 | 7, 8 | up | 1 | 8 |
| 9–15 | 7 … 1 | down (no stops above, so it turns) | — | 1 |
| next | 1 | idle | — | |

## Complexity

Each step looks at the car's stops, at most the number of floors F, so a step is O(F) per car. Dispatching a call is O(cars × F). Buildings have tens of floors and a handful of cars.

## Extensions and follow-ups

### "Hall buttons say up or down"

Someone at floor 6 pressing *down* shouldn't be picked up by a car going up past 6. Store hall stops with a direction, and only open for them when the car is moving that way (or is about to turn there). The cost rule treats "moving toward f, in the requested direction" as cheap.

### "Run it with real time and real buttons"

A controller thread calls `dispatcher.step()` every second or so; button presses arrive from other threads. Put one lock around `call` and `step`, or send presses through a queue that the controller thread drains before each step, so only one thread ever touches the cars.

### "Morning rush: everyone at the lobby wants to go up"

Swap the cost rule, or add a parking rule: idle cars return to the lobby between 8 and 10 am. That's a new strategy, not an edit to `Car`.

### "A car is out of service"

Give `Car` an out-of-service flag (or a [state](/learn/lld/state-pattern)) and have the dispatcher skip it.

## Questions interviewers ask

- **Why not serve requests in the order they arrive?** The car would criss-cross the building; LOOK serves everything in one direction before turning around.
- **What's the difference between SCAN and LOOK?** SCAN always travels to the end of the shaft; LOOK turns around at the last stop.
- **How does the dispatcher choose a car?** Estimate floors to reach the caller: direct if idle or moving toward it, otherwise finish the current sweep first.
- **Why simulate in steps?** Tests become deterministic and fast, with no sleeping or timing races.
- **How do you handle real concurrency?** One controller owns the cars; button presses go through a lock or a queue.
