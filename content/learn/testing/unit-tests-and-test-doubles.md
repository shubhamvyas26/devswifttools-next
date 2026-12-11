---
title: Unit tests and test doubles
summary: >-
  Writing unit tests that stay useful: stubs, fakes and mocks and when each
  fits, designing code with seams for time, randomness and I/O, and the
  over-mocking habits that make tests brittle.
status: published
updated: '2026-12-11'
level: intermediate
---

# Unit tests and test doubles

A test for a subscription service mocks the repository, the payment client, the email sender and the clock, then asserts that each mock was called with specific arguments. It's 80 lines long and passes. In production, renewals fail: the real repository returns subscriptions sorted differently from what the mock assumed. The test proved the code matched the test author's beliefs about its dependencies, not that it worked.

Test doubles are essential for fast, deterministic unit tests. Used carelessly, they make tests that only check themselves. The skill is choosing the lightest double that gives you control, and keeping real behaviour where you can.

## Kinds of test double

![Flowchart: when code under test needs a dependency, you can use a stub, which returns canned answers; a fake, a working lightweight version such as an in-memory repository; or a mock, which verifies calls were made and should be used for side effects only](/diagrams/tst-unit/doubles.svg)

- **Stub**: returns fixed answers. "The exchange-rate service returns 1.08." Use it to control inputs.
- **Fake**: a real, simplified implementation, like an in-memory repository or a fake email sender that collects messages in a list. Fakes behave like the real thing, so tests stay realistic and readable. They're often the best choice.
- **Mock**: records calls and lets the test assert on them. Use mocks for **outgoing side effects** you can't otherwise observe ("an email was sent to the customer"), not for queries.
- **Spy**: wraps a real object and records calls.

Rules of thumb: don't mock what you don't own (wrap third-party clients in a small interface of your own, and fake that); don't mock values or simple pure functions; and if a test needs five mocks, the code probably has too many responsibilities.

## Inject what you need to control

![Flowchart: the trial expiry logic depends on a Clock interface passed in, not time.Now() called inside; production uses the real clock, and tests use a fixed clock saying it is 1 March 2026](/diagrams/tst-unit/seam.svg)

Code is easy to test when its sources of non-determinism come in from outside. These are called **seams**:

- **Time**: pass a clock or a `now` value rather than calling `time.Now()` or `Date.now()` deep inside. Libraries help: Go 1.25's `testing/synctest` runs tests with a fake clock for goroutines, Vitest and Jest have fake timers, and Python has `time-machine` and `freezegun`.
- **Randomness**: pass a seeded random source or an ID generator.
- **I/O**: depend on small interfaces (`OrderStore`, `Mailer`) passed in through constructors.
- **Configuration**: pass values in instead of reading environment variables in the middle of logic.

A good shape is "functional core, imperative shell": keep business rules in pure functions that take data and return decisions, which need no doubles at all, and keep the thin shell that does I/O for integration tests.

```go
func TrialExpired(start time.Time, now time.Time) bool {
	return now.Sub(start) > 14*24*time.Hour
}

func TestTrialExpired(t *testing.T) {
	start := time.Date(2026, 2, 1, 0, 0, 0, 0, time.UTC)
	if !TrialExpired(start, start.Add(15*24*time.Hour)) {
		t.Fatal("15 days in should be expired")
	}
}
```

## Mistakes that bite

- **Asserting on every call**: tests break when the implementation changes, even though behaviour didn't.
- **Mocks that drift from reality**: the real dependency changed, the mock didn't. Back fakes with **contract tests** that run the same suite against the fake and the real implementation.
- **Testing the framework**: no need to test that the ORM saves a field. Test your logic.
- **Shared mutable fixtures**: tests that pass alone and fail together. Build fresh data per test with small factory helpers.

## Questions interviewers ask

- **Stub versus mock versus fake?** Canned answers, call verification, and a working simplified implementation.
- **When should you use a mock?** To verify outgoing side effects that can't be observed another way.
- **Why "don't mock what you don't own"?** Your mock encodes assumptions about someone else's API. Wrap it and fake your wrapper instead.
- **How do you test code that depends on the current time?** Inject a clock or the current time, or use a fake-time facility.
- **What is a contract test?** A shared test suite run against both a fake and the real implementation to keep them consistent.
