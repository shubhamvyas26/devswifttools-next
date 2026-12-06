package main

import "fmt"

// Before: every new kind of discount means editing this function.
func FinalPriceBefore(cents int, customer string) int {
	switch customer {
	case "student":
		return cents * 90 / 100
	case "senior":
		return cents * 80 / 100
	}
	return cents
}

// After: each discount is its own type, and FinalPrice never changes.
type Discount interface {
	Apply(cents int) int
}

type NoDiscount struct{}

func (NoDiscount) Apply(cents int) int { return cents }

type PercentOff struct{ Percent int }

func (p PercentOff) Apply(cents int) int { return cents * (100 - p.Percent) / 100 }

// AmountOff was added later, without touching FinalPrice.
type AmountOff struct{ Off int }

func (a AmountOff) Apply(cents int) int { return max(0, cents-a.Off) }

func FinalPrice(cents int, d Discount) int {
	return d.Apply(cents)
}

// --- tests ---
func main() {
	cases := [][2]int{
		{FinalPriceBefore(2000, "student"), 1800},
		{FinalPriceBefore(2000, "senior"), 1600},
		{FinalPriceBefore(2000, "anyone"), 2000},
		{FinalPrice(2000, NoDiscount{}), 2000},
		{FinalPrice(2000, PercentOff{10}), 1800},
		{FinalPrice(2000, PercentOff{20}), 1600},
		{FinalPrice(2000, AmountOff{500}), 1500},
		{FinalPrice(300, AmountOff{500}), 0},
	}
	for k, c := range cases {
		if c[0] != c[1] {
			panic(fmt.Sprintf("case %d: got %d", k, c[0]))
		}
	}
	fmt.Println("ok")
}
