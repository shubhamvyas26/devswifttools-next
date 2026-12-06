package main

import "fmt"

// Before: Go has no inheritance, but the same mistake happens through an
// interface: Square promises to be Resizable and can't keep the promise.
type Resizable interface {
	SetWidth(w int)
	SetHeight(h int)
	Area() int
}

type RectangleBefore struct{ W, H int }

func (r *RectangleBefore) SetWidth(w int)  { r.W = w }
func (r *RectangleBefore) SetHeight(h int) { r.H = h }
func (r *RectangleBefore) Area() int       { return r.W * r.H }

type SquareBefore struct{ Side int }

func (s *SquareBefore) SetWidth(w int)  { s.Side = w }
func (s *SquareBefore) SetHeight(h int) { s.Side = h }
func (s *SquareBefore) Area() int       { return s.Side * s.Side }

func Stretch(r Resizable) int {
	r.SetWidth(5)
	r.SetHeight(4)
	return r.Area() // 20 for a rectangle, 16 for a square
}

// After: shapes promise only what every shape can keep.
type Shape interface {
	Area() int
}

type Rectangle struct{ W, H int }

func (r Rectangle) Area() int { return r.W * r.H }

type Square struct{ Side int }

func (s Square) Area() int { return s.Side * s.Side }

func TotalArea(shapes []Shape) int {
	sum := 0
	for _, s := range shapes {
		sum += s.Area()
	}
	return sum
}

// --- tests ---
func main() {
	if Stretch(&RectangleBefore{1, 1}) != 20 || Stretch(&SquareBefore{1}) != 16 {
		panic("stretch")
	}
	if TotalArea([]Shape{Rectangle{5, 4}, Square{4}}) != 36 || TotalArea(nil) != 0 {
		panic("total")
	}
	fmt.Println("ok")
}
