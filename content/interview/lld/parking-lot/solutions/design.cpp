#include <algorithm>
#include <array>
#include <map>
#include <memory>
#include <mutex>
#include <optional>
#include <stdexcept>
#include <string>
#include <unordered_map>
#include <utility>
#include <vector>

enum class Size { Small, Medium, Large };

struct Vehicle {
    std::string plate;
    Size size;
};

struct Spot {
    std::string id;
    int floor;
    Size size;
    std::optional<Vehicle> vehicle;
};

struct Ticket {
    int id;
    Vehicle vehicle;
    Spot* spot;
    int entryMinute;
};

class FeePolicy {
public:
    virtual ~FeePolicy() = default;
    virtual int fee(const Ticket& ticket, int exitMinute) const = 0;
};

class HourlyFee : public FeePolicy {
public:
    explicit HourlyFee(std::map<Size, int> rates) : rates_(std::move(rates)) {}

    int fee(const Ticket& ticket, int exitMinute) const override {
        int minutes = exitMinute - ticket.entryMinute;
        int hours = std::max(1, (minutes + 59) / 60);
        return hours * rates_.at(ticket.vehicle.size);
    }

private:
    std::map<Size, int> rates_;
};

class ParkingLot {
public:
    ParkingLot(std::vector<Spot> spots, std::unique_ptr<FeePolicy> feePolicy)
        : spots_(std::move(spots)), feePolicy_(std::move(feePolicy)) {
        // spots_ never grows after this, so these pointers stay valid.
        for (Spot& spot : spots_) free_[index(spot.size)].push_back(&spot);
    }

    std::optional<Ticket> park(const Vehicle& vehicle, int minute) {
        std::lock_guard<std::mutex> lock(mu_);
        for (int s = index(vehicle.size); s < 3; s++) {
            if (!free_[s].empty()) {
                Spot* spot = free_[s].back();
                free_[s].pop_back();
                spot->vehicle = vehicle;
                Ticket ticket{nextId_++, vehicle, spot, minute};
                tickets_[ticket.id] = ticket;
                return ticket;
            }
        }
        return std::nullopt;
    }

    int unpark(int ticketId, int minute) {
        std::lock_guard<std::mutex> lock(mu_);
        auto it = tickets_.find(ticketId);
        if (it == tickets_.end()) throw std::invalid_argument("unknown ticket");
        if (minute < it->second.entryMinute) throw std::invalid_argument("exit is before entry");
        Ticket ticket = it->second;
        tickets_.erase(it);
        ticket.spot->vehicle.reset();
        free_[index(ticket.spot->size)].push_back(ticket.spot);
        return feePolicy_->fee(ticket, minute);
    }

    int freeCount(Size size) {
        std::lock_guard<std::mutex> lock(mu_);
        return static_cast<int>(free_[index(size)].size());
    }

private:
    static int index(Size size) { return static_cast<int>(size); }

    std::vector<Spot> spots_;
    std::array<std::vector<Spot*>, 3> free_;
    std::unordered_map<int, Ticket> tickets_;
    std::unique_ptr<FeePolicy> feePolicy_;
    int nextId_ = 1;
    std::mutex mu_;
};

// --- tests ---
#include <iostream>

static void check(bool ok, const char* what) {
    if (!ok) {
        std::cerr << "failed: " << what << std::endl;
        std::exit(1);
    }
}

template <class F>
static bool raises(F f) {
    try {
        f();
    } catch (const std::invalid_argument&) {
        return true;
    }
    return false;
}

int main() {
    ParkingLot lot({{"A1", 0, Size::Small, {}}, {"A2", 0, Size::Medium, {}}, {"B1", 1, Size::Large, {}}},
                   std::make_unique<HourlyFee>(std::map<Size, int>{{Size::Small, 10}, {Size::Medium, 20}, {Size::Large, 40}}));
    Ticket bike = *lot.park({"BIKE-1", Size::Small}, 0);
    Ticket car1 = *lot.park({"CAR-1", Size::Medium}, 0);
    Ticket car2 = *lot.park({"CAR-2", Size::Medium}, 10);
    check(bike.spot->id == "A1" && car1.spot->id == "A2" && car2.spot->id == "B1", "spots");
    check(!lot.park({"TRUCK-1", Size::Large}, 15), "full");
    for (Size s : {Size::Small, Size::Medium, Size::Large}) check(lot.freeCount(s) == 0, "no free");
    check(lot.unpark(car1.id, 90) == 40, "car1 fee");
    check(lot.freeCount(Size::Medium) == 1 && !car1.spot->vehicle, "car1 freed");
    check(!lot.park({"TRUCK-1", Size::Large}, 95), "medium too small");
    check(lot.unpark(car2.id, 70) == 20, "car2 fee");
    Ticket truck = *lot.park({"TRUCK-1", Size::Large}, 80);
    check(truck.spot->id == "B1", "truck spot");
    check(raises([&] { lot.unpark(bike.id, -1); }), "exit before entry");
    check(lot.unpark(bike.id, 5) == 10, "bike fee");
    check(raises([&] { lot.unpark(bike.id, 6); }), "used twice");
    check(raises([&] { lot.unpark(999, 6); }), "unknown");
    check(lot.unpark(truck.id, 80 + 181) == 160, "truck fee");
    for (Size s : {Size::Small, Size::Medium, Size::Large}) check(lot.freeCount(s) == 1, "all free");
    std::cout << "ok" << std::endl;
}
