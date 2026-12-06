---
title: "Chapter 9: SOLID Principles in Go - Writing Code That Lasts"
description: "Apply SOLID principles to Go code with practical examples. Learn how SRP, OCP, LSP, ISP, and DIP make your code maintainable and testable."
topic: "golang"
category: "design-principles"
difficulty: "intermediate"
tags: ["golang", "solid", "design-patterns", "clean-code"]
date: "2024-01-23"
author: "DevSwiftTools Team"
readtime: "30"
---

# Chapter 9: SOLID Principles in Go - Writing Code That Lasts

---

## Introduction

Every developer knows *that* codebase. The one where changing a single line breaks three unrelated features. Where adding a feature requires modifying files across ten packages. Where testing means testing everything because nothing is isolated. Where new developers spend weeks just learning how to make a simple change.

These codebases don't start bad. They rot slowly through thousands of small decisions shortcuts, tight coupling, responsibilities that blur. The pattern is so common it has a name: technical debt. And like financial debt, it compounds.

SOLID principles are five guidelines that prevent this rot. They're not Go-specific, but Go's design philosophy makes them particularly natural to apply. This chapter translates these principles into idiomatic Go.

**Why SOLID matters for Go developers:**

- **Maintainability**: Code that's easy to modify without breaking other parts
- **Testability**: Components that can be tested in isolation
- **Flexibility**: Systems that accommodate change without major rewrites
- **Readability**: Clear responsibilities make code easier to understand
- **Collaboration**: Multiple developers can work on different parts without conflicts

---

## Core Concepts

![Go blog diagram 1](/diagrams/go-blogs/solid-principles/diagram-01.svg)

### What SOLID Represents

SOLID is an acronym for five design principles:

| Letter | Principle | Core Idea |
|--------|-----------|-----------|
| S | Single Responsibility | A type has one reason to change |
| O | Open/Closed | Open for extension, closed for modification |
| L | Liskov Substitution | Subtypes must be substitutable for their base types |
| I | Interface Segregation | Many small interfaces beat one large one |
| D | Dependency Inversion | Depend on abstractions, not concretions |

These principles work together. They're not rules to follow blindly but guidelines that, when applied thoughtfully, lead to better software architecture.

### The Cost of Ignoring SOLID

Consider a "simple" change: adding a new notification channel.

**Without SOLID:**
1. Find all places notifications are sent
2. Add new case to switch statements
3. Hope you found them all
4. Test everything that touches notifications
5. Deploy with fingers crossed

**With SOLID:**
1. Create new implementation of Notifier interface
2. Register it in configuration
3. Test the new implementation
4. Deploy with confidence

The difference compounds with project size and team growth.

---

## S: Single Responsibility Principle

### The Principle

> A type should have only one reason to change.

If a struct handles database storage, email sending, and report generation, it has three reasons to change: database schema changes, email API changes, and report format changes. Each change risks breaking the others.

### The Problem

```go
// PROBLEMATIC: User struct does too many things
type User struct {
    ID    int
    Name  string
    Email string
}

func (u *User) Save() error {
    // Database logic
    return nil
}

func (u *User) SendWelcomeEmail() error {
    // Email logic
    return nil
}

func (u *User) GenerateReport() string {
    // Reporting logic
    return ""
}
```

This User has three responsibilities: data representation, persistence, email, and reporting. Change one, risk breaking others.

### The Solution

```go
// Filename: srp_solution.go
package main

import "fmt"

// User only holds user data
// Responsibility: Represent a user
type User struct {
    ID    int
    Name  string
    Email string
}

// UserRepository handles database operations
// Responsibility: Data persistence
type UserRepository struct {
    // db connection would be here
}

func (r *UserRepository) Save(u *User) error {
    fmt.Printf("Saving user %s to database\n", u.Name)
    return nil
}

func (r *UserRepository) Find(id int) (*User, error) {
    return &User{ID: id, Name: "Found User"}, nil
}

// EmailService handles email operations
// Responsibility: Sending emails
type EmailService struct {
    // SMTP config would be here
}

func (e *EmailService) SendWelcome(u *User) error {
    fmt.Printf("Sending welcome email to %s\n", u.Email)
    return nil
}

// ReportGenerator handles report creation
// Responsibility: Generating reports
type ReportGenerator struct{}

func (r *ReportGenerator) UserReport(u *User) string {
    return fmt.Sprintf("Report for %s (ID: %d)", u.Name, u.ID)
}

func main() {
    user := &User{ID: 1, Name: "Alice", Email: "alice@example.com"}

    repo := &UserRepository{}
    repo.Save(user)

    email := &EmailService{}
    email.SendWelcome(user)

    reports := &ReportGenerator{}
    fmt.Println(reports.UserReport(user))
}
```

### Benefits

- Change database logic without touching email code
- Test email sending without setting up a database
- Different teams can work on different responsibilities
- Each type is focused and understandable

---

## O: Open/Closed Principle

![Go blog diagram 2](/diagrams/go-blogs/solid-principles/diagram-02.svg)

### The Principle

> Types should be open for extension but closed for modification.

You should be able to add new behavior without changing existing code. In Go, interfaces make this natural.

### The Problem

```go
// PROBLEMATIC: Adding new notification type requires modifying this
func SendNotification(notificationType string, message string) {
    switch notificationType {
    case "email":
        sendEmail(message)
    case "sms":
        sendSMS(message)
    case "push":
        sendPush(message)  // Had to modify this function!
    case "slack":
        sendSlack(message) // And again!
    }
}
```

Every new channel means modifying this function, retesting it, and risking bugs in existing channels.

### The Solution

```go
// Filename: ocp_solution.go
package main

import "fmt"

// Notifier interface enables extension without modification
type Notifier interface {
    Notify(message string) error
}

type EmailNotifier struct {
    Address string
}

func (e *EmailNotifier) Notify(message string) error {
    fmt.Printf("Email to %s: %s\n", e.Address, message)
    return nil
}

type SMSNotifier struct {
    Phone string
}

func (s *SMSNotifier) Notify(message string) error {
    fmt.Printf("SMS to %s: %s\n", s.Phone, message)
    return nil
}

// SlackNotifier added WITHOUT modifying existing code
type SlackNotifier struct {
    Channel string
}

func (s *SlackNotifier) Notify(message string) error {
    fmt.Printf("Slack to #%s: %s\n", s.Channel, message)
    return nil
}

// NotificationService works with any Notifier
// Closed for modification (no changes needed for new notifiers)
// Open for extension (accepts any Notifier)
type NotificationService struct {
    notifiers []Notifier
}

func (n *NotificationService) Add(notifier Notifier) {
    n.notifiers = append(n.notifiers, notifier)
}

func (n *NotificationService) NotifyAll(message string) {
    for _, notifier := range n.notifiers {
        notifier.Notify(message)
    }
}

func main() {
    service := &NotificationService{}

    service.Add(&EmailNotifier{Address: "user@example.com"})
    service.Add(&SMSNotifier{Phone: "+1234567890"})
    service.Add(&SlackNotifier{Channel: "alerts"})

    service.NotifyAll("System alert!")
}
```

### Go's Natural Fit

Go's implicit interface implementation makes OCP natural:
- Define what you need (interface)
- Existing code uses the interface
- New implementations just work
- No changes to existing code

---

## L: Liskov Substitution Principle

### The Principle

> If S is a subtype of T, objects of type T may be replaced with objects of type S without breaking the program.

In Go terms: any type implementing an interface must behave as the interface promises. No surprises.

### The Problem

The classic example: is a Square a Rectangle?

```go
// PROBLEMATIC: Square breaks Rectangle expectations
type Rectangle interface {
    SetWidth(w int)
    SetHeight(h int)
    Area() int
}

type Square struct {
    side int
}

func (s *Square) SetWidth(w int) {
    s.side = w  // Also changes "height" - breaks expectations!
}

func (s *Square) SetHeight(h int) {
    s.side = h  // Also changes "width" - breaks expectations!
}

// Code expecting Rectangle behavior breaks:
// r.SetWidth(5)
// r.SetHeight(3)
// expect Area() == 15, but get 9!
```

### The Solution

Design interfaces around common behavior, not hierarchies:

```go
// Filename: lsp_solution.go
package main

import "fmt"

// Shape focuses on what all shapes can do
type Shape interface {
    Area() float64
}

// Rectangle is a shape
type Rectangle struct {
    Width  float64
    Height float64
}

func (r Rectangle) Area() float64 {
    return r.Width * r.Height
}

// Square is a shape (not a special Rectangle)
type Square struct {
    Side float64
}

func (s Square) Area() float64 {
    return s.Side * s.Side
}

// Circle is a shape
type Circle struct {
    Radius float64
}

func (c Circle) Area() float64 {
    return 3.14159 * c.Radius * c.Radius
}

// TotalArea works with any shapes
func TotalArea(shapes []Shape) float64 {
    var total float64
    for _, shape := range shapes {
        total += shape.Area()
    }
    return total
}

func main() {
    shapes := []Shape{
        Rectangle{Width: 10, Height: 5},
        Square{Side: 4},
        Circle{Radius: 3},
    }

    fmt.Printf("Total area: %.2f\n", TotalArea(shapes))
}
```

### Key Insight

Liskov Substitution in Go means: if your type claims to implement an interface, it must fulfill the behavioral contract, not just the method signatures. A `Close()` method that doesn't actually release resources violates LSP even if it compiles.

---

## I: Interface Segregation Principle

![Go blog diagram 3](/diagrams/go-blogs/solid-principles/diagram-03.svg)

### The Principle

> Clients should not be forced to depend on interfaces they don't use.

Many small interfaces are better than one large one.

### The Problem

```go
// PROBLEMATIC: Printers shouldn't need Scan or Fax
type AllInOneDevice interface {
    Print(doc string) error
    Scan() (string, error)
    Fax(doc string, number string) error
    Copy(doc string) error
}

// SimplePrinter must implement methods it can't use
type SimplePrinter struct{}

func (p *SimplePrinter) Print(doc string) error { return nil }
func (p *SimplePrinter) Scan() (string, error)  { return "", errors.New("not supported") }
func (p *SimplePrinter) Fax(string, string) error { return errors.New("not supported") }
func (p *SimplePrinter) Copy(doc string) error  { return errors.New("not supported") }
```

### The Solution

```go
// Filename: isp_solution.go
package main

import "fmt"

// Small, focused interfaces
type Printer interface {
    Print(doc string) error
}

type Scanner interface {
    Scan() (string, error)
}

type Faxer interface {
    Fax(doc string, number string) error
}

// SimplePrinter only implements what it can do
type SimplePrinter struct {
    Name string
}

func (p *SimplePrinter) Print(doc string) error {
    fmt.Printf("[%s] Printing: %s\n", p.Name, doc)
    return nil
}

// MultiFunctionPrinter implements multiple interfaces
type MultiFunctionPrinter struct {
    Name string
}

func (m *MultiFunctionPrinter) Print(doc string) error {
    fmt.Printf("[%s] Printing: %s\n", m.Name, doc)
    return nil
}

func (m *MultiFunctionPrinter) Scan() (string, error) {
    fmt.Printf("[%s] Scanning...\n", m.Name)
    return "scanned document", nil
}

func (m *MultiFunctionPrinter) Fax(doc string, number string) error {
    fmt.Printf("[%s] Faxing to %s: %s\n", m.Name, number, doc)
    return nil
}

// Functions accept only what they need
func PrintDocument(p Printer, doc string) {
    p.Print(doc)
}

// Compose interfaces when needed
type PrinterScanner interface {
    Printer
    Scanner
}

func ScanAndPrint(ps PrinterScanner) {
    doc, _ := ps.Scan()
    ps.Print(doc)
}

func main() {
    simple := &SimplePrinter{Name: "HP Basic"}
    multi := &MultiFunctionPrinter{Name: "Canon Pro"}

    // Both work for printing
    PrintDocument(simple, "Invoice.pdf")
    PrintDocument(multi, "Report.pdf")

    // Only multi works for scan and print
    ScanAndPrint(multi)
}
```

### Go's Standard Library Example

The `io` package exemplifies ISP:

```go
type Reader interface { Read(p []byte) (n int, err error) }
type Writer interface { Write(p []byte) (n int, err error) }
type Closer interface { Close() error }

// Composed as needed
type ReadWriter interface { Reader; Writer }
type ReadWriteCloser interface { Reader; Writer; Closer }
```

---

## D: Dependency Inversion Principle

![Go blog diagram 4](/diagrams/go-blogs/solid-principles/diagram-04.svg)

### The Principle

> High-level modules should not depend on low-level modules. Both should depend on abstractions.

Your business logic shouldn't know about MySQL, PostgreSQL, or any specific database. It should depend on an interface that any database can implement.

### The Problem

```go
// PROBLEMATIC: OrderService directly depends on MySQLDatabase
type MySQLDatabase struct{}

func (db *MySQLDatabase) Save(data string) error {
    // MySQL-specific code
    return nil
}

type OrderService struct {
    db *MySQLDatabase  // Tight coupling!
}

func (o *OrderService) CreateOrder(order string) error {
    return o.db.Save(order)  // Can't use PostgreSQL, can't mock for tests
}
```

### The Solution

```go
// Filename: dip_solution.go
package main

import "fmt"

// Database is an abstraction
type Database interface {
    Save(data string) error
    Find(id string) (string, error)
}

// MySQLDatabase is a concrete implementation
type MySQLDatabase struct{}

func (m *MySQLDatabase) Save(data string) error {
    fmt.Println("MySQL: Saving", data)
    return nil
}

func (m *MySQLDatabase) Find(id string) (string, error) {
    return "MySQL result for " + id, nil
}

// PostgresDatabase is another implementation
type PostgresDatabase struct{}

func (p *PostgresDatabase) Save(data string) error {
    fmt.Println("Postgres: Saving", data)
    return nil
}

func (p *PostgresDatabase) Find(id string) (string, error) {
    return "Postgres result for " + id, nil
}

// MockDatabase for testing
type MockDatabase struct {
    SavedData []string
}

func (m *MockDatabase) Save(data string) error {
    m.SavedData = append(m.SavedData, data)
    return nil
}

func (m *MockDatabase) Find(id string) (string, error) {
    return "Mock result", nil
}

// OrderService depends on abstraction
type OrderService struct {
    db Database  // Interface, not concrete type!
}

func NewOrderService(db Database) *OrderService {
    return &OrderService{db: db}
}

func (o *OrderService) CreateOrder(orderID, details string) error {
    return o.db.Save(fmt.Sprintf("Order %s: %s", orderID, details))
}

func main() {
    // Production: use MySQL
    mysql := &MySQLDatabase{}
    prodService := NewOrderService(mysql)
    prodService.CreateOrder("001", "Widget x 5")

    // Development: use Postgres
    postgres := &PostgresDatabase{}
    devService := NewOrderService(postgres)
    devService.CreateOrder("002", "Gadget x 3")

    // Testing: use Mock
    mock := &MockDatabase{}
    testService := NewOrderService(mock)
    testService.CreateOrder("003", "Test item")
    fmt.Println("Mock saved:", mock.SavedData)
}
```

### Dependency Injection Pattern

```go
// Constructor injection
func NewService(db Database, logger Logger) *Service {
    return &Service{db: db, logger: logger}
}

// Usage at composition root (main)
func main() {
    db := NewMySQLDatabase(config.DatabaseURL)
    logger := NewFileLogger(config.LogPath)

    service := NewService(db, logger)
    // service uses abstractions; concrete types chosen here
}
```

---

## Summary

| Principle | Key Idea | Go Implementation |
|-----------|----------|-------------------|
| SRP | One reason to change | Separate structs for different responsibilities |
| OCP | Extend without modifying | Interfaces for extensibility |
| LSP | Substitutable types | Consistent interface implementations |
| ISP | Small focused interfaces | Many small interfaces, composed as needed |
| DIP | Depend on abstractions | Accept interfaces, inject dependencies |

**Key takeaways:**

- SOLID principles prevent code rot and technical debt
- Go's interfaces make OCP and DIP natural
- Small interfaces support ISP
- Testing becomes easier when code is SOLID
- Apply thoughtfully, not dogmatically

---

## Interview Questions

1. Explain the Single Responsibility Principle. How do you identify when a struct has too many responsibilities?

2. How does Go's implicit interface implementation support the Open/Closed Principle?

3. Give an example of a Liskov Substitution violation. How would you fix it?

4. Why does Go's standard library prefer small interfaces like `io.Reader`? How does this relate to ISP?

5. What is dependency injection? How does it relate to the Dependency Inversion Principle?

6. How do SOLID principles improve testability?

7. Can you violate SOLID principles while technically compiling valid Go code? Give an example.

8. How would you refactor a 500-line function that handles user registration, validation, email sending, and logging?

9. Explain the trade-off between following SOLID strictly and over-engineering.

10. How do SOLID principles apply differently in Go compared to traditional OOP languages?

11. What's the relationship between the Interface Segregation Principle and Go's interface composition?

12. Describe a scenario where you'd intentionally violate DIP for practical reasons.

13. How do SOLID principles relate to microservices architecture?

14. Explain how constructor injection enables adherence to DIP.

15. How would you apply SOLID principles to refactor code that uses global variables extensively?
