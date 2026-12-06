package main

import (
	"fmt"
	"slices"
)

// Before: OrderService builds its own EmailSender, so it can only ever send email.
type EmailSender struct {
	Outbox []string // a real one would talk to a mail server
}

func (e *EmailSender) Send(to, text string) {
	e.Outbox = append(e.Outbox, "email to "+to+": "+text)
}

type OrderServiceBefore struct {
	sender *EmailSender
}

func NewOrderServiceBefore() *OrderServiceBefore {
	return &OrderServiceBefore{sender: &EmailSender{}}
}

func (s *OrderServiceBefore) Place(customer, item string) {
	s.sender.Send(customer, "your "+item+" is on its way")
}

// After: OrderService depends on the idea of a Notifier and is handed one.
type Notifier interface {
	Send(to, text string)
}

type EmailNotifier struct{ Outbox []string }

func (e *EmailNotifier) Send(to, text string) {
	e.Outbox = append(e.Outbox, "email to "+to+": "+text)
}

type SmsNotifier struct{ Outbox []string }

func (s *SmsNotifier) Send(to, text string) {
	s.Outbox = append(s.Outbox, "sms to "+to+": "+text)
}

type OrderService struct {
	notifier Notifier
}

func NewOrderService(n Notifier) *OrderService {
	return &OrderService{notifier: n}
}

func (s *OrderService) Place(customer, item string) {
	s.notifier.Send(customer, "your "+item+" is on its way")
}

// --- tests ---
type FakeNotifier struct{ Sent []string }

func (f *FakeNotifier) Send(to, text string) { f.Sent = append(f.Sent, to+"|"+text) }

func main() {
	old := NewOrderServiceBefore()
	old.Place("ana", "lamp")
	email, sms, fake := &EmailNotifier{}, &SmsNotifier{}, &FakeNotifier{}
	NewOrderService(email).Place("ana", "lamp")
	NewOrderService(sms).Place("ana", "lamp")
	NewOrderService(fake).Place("bo", "pen")
	ok := slices.Equal(old.sender.Outbox, []string{"email to ana: your lamp is on its way"}) &&
		slices.Equal(email.Outbox, []string{"email to ana: your lamp is on its way"}) &&
		slices.Equal(sms.Outbox, []string{"sms to ana: your lamp is on its way"}) &&
		slices.Equal(fake.Sent, []string{"bo|your pen is on its way"})
	if !ok {
		panic("failed")
	}
	fmt.Println("ok")
}
