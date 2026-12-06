from abc import ABC, abstractmethod


# Before: OrderService builds its own EmailSender, so it can only ever send email.
class EmailSender:
    def __init__(self):
        self.outbox = []  # a real one would talk to a mail server

    def send(self, to, text):
        self.outbox.append(f"email to {to}: {text}")


class OrderServiceBefore:
    def __init__(self):
        self.sender = EmailSender()

    def place(self, customer, item):
        self.sender.send(customer, f"your {item} is on its way")


# After: OrderService depends on the idea of a Notifier and is handed one.
class Notifier(ABC):
    @abstractmethod
    def send(self, to, text): ...


class EmailNotifier(Notifier):
    def __init__(self):
        self.outbox = []

    def send(self, to, text):
        self.outbox.append(f"email to {to}: {text}")


class SmsNotifier(Notifier):
    def __init__(self):
        self.outbox = []

    def send(self, to, text):
        self.outbox.append(f"sms to {to}: {text}")


class OrderService:
    def __init__(self, notifier):
        self.notifier = notifier

    def place(self, customer, item):
        self.notifier.send(customer, f"your {item} is on its way")

# --- tests ---
class FakeNotifier(Notifier):
    def __init__(self):
        self.sent = []

    def send(self, to, text):
        self.sent.append((to, text))


old = OrderServiceBefore()
old.place("ana", "lamp")
assert old.sender.outbox == ["email to ana: your lamp is on its way"]
for notifier, want in [(EmailNotifier(), "email to ana: your lamp is on its way"), (SmsNotifier(), "sms to ana: your lamp is on its way")]:
    OrderService(notifier).place("ana", "lamp")
    assert notifier.outbox == [want]
fake = FakeNotifier()
OrderService(fake).place("bo", "pen")
assert fake.sent == [("bo", "your pen is on its way")]
print("ok")
