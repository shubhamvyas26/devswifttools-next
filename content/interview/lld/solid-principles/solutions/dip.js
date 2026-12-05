// Before: OrderService builds its own EmailSender, so it can only ever send email.
class EmailSender {
  outbox = []; // a real one would talk to a mail server

  send(to, text) {
    this.outbox.push(`email to ${to}: ${text}`);
  }
}

class OrderServiceBefore {
  sender = new EmailSender();

  place(customer, item) {
    this.sender.send(customer, `your ${item} is on its way`);
  }
}

// After: OrderService is handed any object with a send(to, text) method.
class EmailNotifier {
  outbox = [];

  send(to, text) {
    this.outbox.push(`email to ${to}: ${text}`);
  }
}

class SmsNotifier {
  outbox = [];

  send(to, text) {
    this.outbox.push(`sms to ${to}: ${text}`);
  }
}

class OrderService {
  constructor(notifier) {
    this.notifier = notifier;
  }

  place(customer, item) {
    this.notifier.send(customer, `your ${item} is on its way`);
  }
}

// --- tests ---
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const old = new OrderServiceBefore();
old.place('ana', 'lamp');
const email = new EmailNotifier();
new OrderService(email).place('ana', 'lamp');
const sms = new SmsNotifier();
new OrderService(sms).place('ana', 'lamp');
const sent = [];
new OrderService({ send: (to, text) => sent.push([to, text]) }).place('bo', 'pen');
const ok = same(old.sender.outbox, ['email to ana: your lamp is on its way'])
  && same(email.outbox, ['email to ana: your lamp is on its way'])
  && same(sms.outbox, ['sms to ana: your lamp is on its way'])
  && same(sent, [['bo', 'your pen is on its way']]);
if (!ok) throw new Error('failed');
console.log('ok');
