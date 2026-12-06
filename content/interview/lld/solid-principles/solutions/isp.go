package main

import (
	"errors"
	"fmt"
	"slices"
)

// Before: one big interface makes a simple printer pretend it can scan and fax.
type MachineBefore interface {
	PrintPage(doc string) string
	ScanPage() (string, error)
	Fax(number, doc string) (string, error)
}

type BasicPrinterBefore struct{}

func (BasicPrinterBefore) PrintPage(doc string) string { return "printed " + doc }
func (BasicPrinterBefore) ScanPage() (string, error) {
	return "", errors.New("this printer can't scan")
}
func (BasicPrinterBefore) Fax(number, doc string) (string, error) {
	return "", errors.New("this printer can't fax")
}

// After: small interfaces, and each machine has only what it can do.
type Printer interface {
	PrintPage(doc string) string
}

type Scanner interface {
	ScanPage() string
}

type BasicPrinter struct{}

func (BasicPrinter) PrintPage(doc string) string { return "printed " + doc }

type OfficeMachine struct{}

func (OfficeMachine) PrintPage(doc string) string { return "printed " + doc }
func (OfficeMachine) ScanPage() string            { return "scanned page" }

func PrintAll(p Printer, docs []string) []string {
	out := make([]string, 0, len(docs))
	for _, d := range docs {
		out = append(out, p.PrintPage(d))
	}
	return out
}

// --- tests ---
func main() {
	var m MachineBefore = BasicPrinterBefore{}
	if _, err := m.ScanPage(); err == nil {
		panic("before should fail to scan")
	}
	if !slices.Equal(PrintAll(BasicPrinter{}, []string{"a", "b"}), []string{"printed a", "printed b"}) {
		panic("print")
	}
	if len(PrintAll(OfficeMachine{}, nil)) != 0 || (OfficeMachine{}).ScanPage() != "scanned page" {
		panic("office")
	}
	var p Printer = BasicPrinter{}
	if _, ok := p.(Scanner); ok {
		panic("basic printer is not a scanner")
	}
	fmt.Println("ok")
}
