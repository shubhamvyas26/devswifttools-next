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
