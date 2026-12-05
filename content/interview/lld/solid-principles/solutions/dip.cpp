#include <string>
#include <vector>

// Before: OrderService builds its own EmailSender, so it can only ever send email.
class EmailSender {
public:
    std::vector<std::string> outbox;  // a real one would talk to a mail server
    void send(const std::string& to, const std::string& text) { outbox.push_back("email to " + to + ": " + text); }
};

class OrderServiceBefore {
public:
    EmailSender sender;
    void place(const std::string& customer, const std::string& item) {
        sender.send(customer, "your " + item + " is on its way");
    }
};

// After: OrderService depends on the idea of a Notifier and is handed one.
class Notifier {
public:
    virtual ~Notifier() = default;
    virtual void send(const std::string& to, const std::string& text) = 0;
};

class EmailNotifier : public Notifier {
public:
    std::vector<std::string> outbox;
    void send(const std::string& to, const std::string& text) override { outbox.push_back("email to " + to + ": " + text); }
};

class SmsNotifier : public Notifier {
public:
    std::vector<std::string> outbox;
    void send(const std::string& to, const std::string& text) override { outbox.push_back("sms to " + to + ": " + text); }
};

class OrderService {
public:
    explicit OrderService(Notifier& notifier) : notifier_(notifier) {}
    void place(const std::string& customer, const std::string& item) {
        notifier_.send(customer, "your " + item + " is on its way");
    }

private:
    Notifier& notifier_;
};

// --- tests ---
#include <iostream>

class FakeNotifier : public Notifier {
public:
    std::vector<std::string> sent;
    void send(const std::string& to, const std::string& text) override { sent.push_back(to + "|" + text); }
};

int main() {
    using V = std::vector<std::string>;
    OrderServiceBefore old;
    old.place("ana", "lamp");
    EmailNotifier email;
    OrderService(email).place("ana", "lamp");
    SmsNotifier sms;
    OrderService(sms).place("ana", "lamp");
    FakeNotifier fake;
    OrderService(fake).place("bo", "pen");
    bool ok = old.sender.outbox == V{"email to ana: your lamp is on its way"} &&
              email.outbox == V{"email to ana: your lamp is on its way"} &&
              sms.outbox == V{"sms to ana: your lamp is on its way"} && fake.sent == V{"bo|your pen is on its way"};
    if (!ok) {
        std::cerr << "failed" << std::endl;
        return 1;
    }
    std::cout << "ok" << std::endl;
}
