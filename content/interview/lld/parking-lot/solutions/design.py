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
