import java.util.ArrayList;
import java.util.List;

// Before: OrderService builds its own EmailSender, so it can only ever send email.
class EmailSender {
    final List<String> outbox = new ArrayList<>(); // a real one would talk to a mail server

    void send(String to, String text) {
        outbox.add("email to " + to + ": " + text);
    }
}

class OrderServiceBefore {
    final EmailSender sender = new EmailSender();

    void place(String customer, String item) {
        sender.send(customer, "your " + item + " is on its way");
    }
}

// After: OrderService depends on the idea of a Notifier and is handed one.
interface Notifier {
    void send(String to, String text);
}

class EmailNotifier implements Notifier {
    final List<String> outbox = new ArrayList<>();

    public void send(String to, String text) {
        outbox.add("email to " + to + ": " + text);
    }
}

class SmsNotifier implements Notifier {
    final List<String> outbox = new ArrayList<>();

    public void send(String to, String text) {
        outbox.add("sms to " + to + ": " + text);
    }
}

class OrderService {
    private final Notifier notifier;

    OrderService(Notifier notifier) {
        this.notifier = notifier;
    }

    void place(String customer, String item) {
        notifier.send(customer, "your " + item + " is on its way");
    }
}

// --- tests ---
class FakeNotifier implements Notifier {
    final List<String> sent = new ArrayList<>();

    public void send(String to, String text) {
        sent.add(to + "|" + text);
    }
}

class Main {
    public static void main(String[] args) {
        OrderServiceBefore old = new OrderServiceBefore();
        old.place("ana", "lamp");
        if (!old.sender.outbox.equals(List.of("email to ana: your lamp is on its way"))) throw new RuntimeException("before");
        EmailNotifier email = new EmailNotifier();
        new OrderService(email).place("ana", "lamp");
        if (!email.outbox.equals(List.of("email to ana: your lamp is on its way"))) throw new RuntimeException("email");
        SmsNotifier sms = new SmsNotifier();
        new OrderService(sms).place("ana", "lamp");
        if (!sms.outbox.equals(List.of("sms to ana: your lamp is on its way"))) throw new RuntimeException("sms");
        FakeNotifier fake = new FakeNotifier();
        new OrderService(fake).place("bo", "pen");
        if (!fake.sent.equals(List.of("bo|your pen is on its way"))) throw new RuntimeException("fake");
        System.out.println("ok");
    }
}
