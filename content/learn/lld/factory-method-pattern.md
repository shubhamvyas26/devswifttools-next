---
title: Factory pattern
summary: >-
  Keep "which class do I create?" decisions in one place: notification
  code that built email, SMS and push senders with scattered if-statements,
  rebuilt around a factory with a registry that new channels can join
  without edits.
status: published
updated: '2026-12-07'
level: beginner
---
## The change request

A notification system can send by email, SMS or push. Three different places in the code create a sender:

```python
class Email:
    def send(self, to, text):
        return f"email to {to}: {text}"


class Sms:
    def send(self, to, text):
        return f"sms to {to}: {text}"


def notify_signup(user):
    sender = Email() if user["channel"] == "email" else Sms()
    return sender.send(user["contact"], "Welcome!")

# --- tests ---
assert notify_signup({"channel": "email", "contact": "a@b.c"}) == "email to a@b.c: Welcome!"
assert notify_signup({"channel": "sms", "contact": "+91"}) == "sms to +91: Welcome!"
print("ok")
```

The password-reset code has the same `if`, and so does the order-shipped code. When push notifications are added, someone updates two of the three and forgets the third: push users silently get SMS for shipping updates. Worse, the `else` means **any** unknown channel, including a typo, becomes SMS.

## The pattern

A **factory** is one place whose job is creating objects. Callers ask it for "a sender for this channel" and get back something that satisfies the `Sender` interface, without knowing or naming the concrete class. The decision about which class to build lives in exactly one spot, and an unknown channel is an error, not a silent default.

The textbook **factory method** pattern puts the creation step in an overridable method of a base class. In everyday code, the most common form is a **simple factory**: a function or object that maps a key to a constructor. This lesson uses that form, with a **registry** so new channels can be added without editing the factory.

![Flowchart: notify_signup asks SenderFactory.create("push"); the factory looks up push in its registry of email, sms and push and returns a Push object typed as a Sender](/diagrams/lld/factory-method-pattern.svg)

## The code

`SenderFactory` keeps a map from channel name to a function that builds a sender. `register` adds channels; `create` looks one up and fails loudly for unknown names. The tests register `push` from outside the factory, then show that every caller gets the right sender.


```go
package main

import (
	"errors"
	"fmt"
)

type Sender interface {
	Send(to, text string) string
}

type Email struct{}

func (Email) Send(to, text string) string { return "email to " + to + ": " + text }

type Sms struct{}

func (Sms) Send(to, text string) string { return "sms to " + to + ": " + text }

type SenderFactory struct{ makers map[string]func() Sender }

func NewSenderFactory() *SenderFactory {
	f := &SenderFactory{makers: map[string]func() Sender{}}
	f.Register("email", func() Sender { return Email{} })
	f.Register("sms", func() Sender { return Sms{} })
	return f
}

func (f *SenderFactory) Register(channel string, build func() Sender) { f.makers[channel] = build }

var ErrUnknownChannel = errors.New("unknown channel")

func (f *SenderFactory) Create(channel string) (Sender, error) {
	build, ok := f.makers[channel]
	if !ok {
		return nil, fmt.Errorf("%w: %q", ErrUnknownChannel, channel)
	}
	return build(), nil
}

func notifySignup(f *SenderFactory, channel, contact string) (string, error) {
	s, err := f.Create(channel)
	if err != nil {
		return "", err
	}
	return s.Send(contact, "Welcome!"), nil
}

// --- tests ---
type Push struct{}

func (Push) Send(to, text string) string { return "push to " + to + ": " + text }

func main() {
	f := NewSenderFactory()
	f.Register("push", func() Sender { return Push{} }) // a new channel, no edits above

	for channel, want := range map[string]string{
		"email": "email to u1: Welcome!", "sms": "sms to u1: Welcome!", "push": "push to u1: Welcome!",
	} {
		if got, err := notifySignup(f, channel, "u1"); err != nil || got != want {
			panic(fmt.Sprint(channel, got, err))
		}
	}
	if _, err := notifySignup(f, "emial", "u1"); !errors.Is(err, ErrUnknownChannel) {
		panic("typo should fail")
	}
	fmt.Println("ok")
}
```

```javascript
class Email {
  send(to, text) {
    return `email to ${to}: ${text}`;
  }
}

class Sms {
  send(to, text) {
    return `sms to ${to}: ${text}`;
  }
}

class SenderFactory {
  #makers = new Map([
    ['email', () => new Email()],
    ['sms', () => new Sms()],
  ]);

  register(channel, make) {
    this.#makers.set(channel, make);
  }

  create(channel) {
    const make = this.#makers.get(channel);
    if (!make) throw new Error(`unknown channel: ${channel}`);
    return make();
  }
}

function notifySignup(factory, channel, contact) {
  return factory.create(channel).send(contact, 'Welcome!');
}

// --- tests ---
class Push {
  send(to, text) {
    return `push to ${to}: ${text}`;
  }
}

const factory = new SenderFactory();
factory.register('push', () => new Push()); // a new channel, no edits above
for (const ch of ['email', 'sms', 'push']) {
  const got = notifySignup(factory, ch, 'u1');
  if (got !== `${ch} to u1: Welcome!`) throw new Error(got);
}
let failed = false;
try {
  notifySignup(factory, 'emial', 'u1');
} catch {
  failed = true;
}
if (!failed) throw new Error('typo should fail');
console.log('ok');
```

```python
class Email:
    def send(self, to, text):
        return f"email to {to}: {text}"


class Sms:
    def send(self, to, text):
        return f"sms to {to}: {text}"


class SenderFactory:
    def __init__(self):
        self._makers = {"email": Email, "sms": Sms}

    def register(self, channel, make):
        self._makers[channel] = make

    def create(self, channel):
        try:
            make = self._makers[channel]
        except KeyError:
            raise ValueError(f"unknown channel: {channel!r}") from None
        return make()


def notify_signup(factory, channel, contact):
    return factory.create(channel).send(contact, "Welcome!")

# --- tests ---
class Push:
    def send(self, to, text):
        return f"push to {to}: {text}"

factory = SenderFactory()
factory.register("push", Push)  # a new channel, no edits above
for ch in ("email", "sms", "push"):
    assert notify_signup(factory, ch, "u1") == f"{ch} to u1: Welcome!"
try:
    notify_signup(factory, "emial", "u1")
    raise AssertionError("typo should fail")
except ValueError:
    pass
print("ok")
```

```java
import java.util.HashMap;
import java.util.Map;
import java.util.function.Supplier;

interface Sender {
    String send(String to, String text);
}

class Email implements Sender {
    public String send(String to, String text) { return "email to " + to + ": " + text; }
}

class Sms implements Sender {
    public String send(String to, String text) { return "sms to " + to + ": " + text; }
}

class SenderFactory {
    private final Map<String, Supplier<Sender>> makers = new HashMap<>();

    SenderFactory() {
        register("email", Email::new);
        register("sms", Sms::new);
    }

    void register(String channel, Supplier<Sender> make) { makers.put(channel, make); }

    Sender create(String channel) {
        Supplier<Sender> make = makers.get(channel);
        if (make == null) throw new IllegalArgumentException("unknown channel: " + channel);
        return make.get();
    }
}

// --- tests ---
class Push implements Sender {
    public String send(String to, String text) { return "push to " + to + ": " + text; }
}

class Main {
    static String notifySignup(SenderFactory f, String channel, String contact) {
        return f.create(channel).send(contact, "Welcome!");
    }

    public static void main(String[] args) {
        SenderFactory f = new SenderFactory();
        f.register("push", Push::new); // a new channel, no edits above
        for (String ch : new String[] {"email", "sms", "push"}) {
            String got = notifySignup(f, ch, "u1");
            if (!got.equals(ch + " to u1: Welcome!")) throw new RuntimeException(got);
        }
        try {
            notifySignup(f, "emial", "u1");
            throw new RuntimeException("typo should fail");
        } catch (IllegalArgumentException expected) {
            // unknown channels are an error, not a silent default
        }
        System.out.println("ok");
    }
}
```

## How the code works

Callers depend only on the `Sender` interface and the factory. The map from channel name to **constructor function** is the whole decision: Python stores the classes themselves (a class is callable), Java stores `Supplier<Sender>` method references like `Email::new`, and Go and JavaScript store small functions. Each call to `create` builds a **new** sender; a factory could just as well return a shared instance, a pooled one, or one configured from settings, and callers wouldn't notice.

An unknown channel is an error. The original `else: Sms()` turned typos into wrong behaviour that nobody noticed; failing loudly turns them into a bug report on day one.

## Factory method versus simple factory versus abstract factory

These three names get mixed up, so it's worth being precise:

| Name | Shape | Use it when |
|---|---|---|
| Simple factory | one function or object that picks a class by a key | most everyday code, as here |
| Factory method | a base class calls an overridable `create_x()` method; subclasses decide the class | a framework class needs its subclasses to supply a part |
| Abstract factory | an object that creates a **family** of related objects (button, checkbox, menu for one theme) | several objects must match each other |

## When not to use it

- **One concrete class.** If there's only `Email` and no sign of others, calling `Email()` directly is clearer.
- **Constructors with many options.** A factory hides *which* class; if the problem is *how* to configure one class with many settings, use the [builder pattern](/learn/lld/builder-pattern).
- **Dependency injection already covers it.** If a framework wires dependencies for you, a hand-written factory can duplicate that work.

## Questions interviewers ask

- **What does a factory give you over calling constructors?** One place for the "which class" decision, and callers that depend only on an interface.
- **How do you add a new type without editing the factory?** Let it register new constructors, as with `register("push", Push)`.
- **What's the difference between factory method and abstract factory?** Factory method lets subclasses choose one product; abstract factory creates a matching family of products.
- **Should a factory return new objects or shared ones?** Either; that choice is hidden from callers, which is part of the point.
- **What should happen for an unknown key?** Fail with a clear error, never fall back to a default silently.
