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
