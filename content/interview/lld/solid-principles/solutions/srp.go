package main

import (
	"fmt"
	"os"
	"strings"
)

type Item struct {
	Name  string
	Price int
}

// Before: one type adds up, formats and saves.
type InvoiceBefore struct {
	Items []Item
}

func (inv InvoiceBefore) Total() int {
	sum := 0
	for _, it := range inv.Items {
		sum += it.Price
	}
	return sum
}

func (inv InvoiceBefore) Text() string {
	var b strings.Builder
	for _, it := range inv.Items {
		fmt.Fprintf(&b, "%s: %d\n", it.Name, it.Price)
	}
	fmt.Fprintf(&b, "Total: %d", inv.Total())
	return b.String()
}

func (inv InvoiceBefore) Save(path string) error {
	return os.WriteFile(path, []byte(inv.Text()), 0o644)
}

// After: three types, each with one reason to change.
type Invoice struct {
	Items []Item
}

func (inv Invoice) Total() int {
	sum := 0
	for _, it := range inv.Items {
		sum += it.Price
	}
	return sum
}

type InvoicePrinter struct{}

func (InvoicePrinter) Text(inv Invoice) string {
	var b strings.Builder
	for _, it := range inv.Items {
		fmt.Fprintf(&b, "%s: %d\n", it.Name, it.Price)
	}
	fmt.Fprintf(&b, "Total: %d", inv.Total())
	return b.String()
}

type InvoiceStore struct{}

func (InvoiceStore) Save(text, path string) error {
	return os.WriteFile(path, []byte(text), 0o644)
}

// --- tests ---
func main() {
	dir, err := os.MkdirTemp("", "srp")
	if err != nil {
		panic(err)
	}
	defer os.RemoveAll(dir)
	items := []Item{{"pen", 3}, {"book", 12}}
	want := "pen: 3\nbook: 12\nTotal: 15"
	old := InvoiceBefore{items}
	if err := old.Save(dir + "/a.txt"); err != nil {
		panic(err)
	}
	inv := Invoice{items}
	if err := (InvoiceStore{}).Save(InvoicePrinter{}.Text(inv), dir+"/b.txt"); err != nil {
		panic(err)
	}
	for _, f := range []string{"a.txt", "b.txt"} {
		got, err := os.ReadFile(dir + "/" + f)
		if err != nil || string(got) != want {
			panic("text " + f)
		}
	}
	if old.Total() != 15 || inv.Total() != 15 || (InvoicePrinter{}).Text(Invoice{}) != "Total: 0" {
		panic("total")
	}
	fmt.Println("ok")
}
