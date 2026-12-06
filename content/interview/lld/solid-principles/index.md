---
title: SOLID principles
description: Five rules for arranging classes so that changing one thing doesn't break five others, each with an everyday picture and a before-and-after example in five languages.
kind: concept
updated: "2026-12-06"
replaces:
  - /blogs/software-design/principles/01-solid-principles-complete-guide
---
## Why code needs rules about its shape

Think of a bicycle. When the chain snaps, you buy a new chain and fit it. You don't throw the bike away, because the chain is a separate part that joins the rest in a standard way. Now imagine a bike welded into one solid lump of metal. Replacing the chain would mean cutting into the frame, and you might damage the brakes on the way.

Programs can be built either way. A program written as one big lump works fine on day one. Then someone asks for a change, and fixing one thing breaks two others, because everything is tangled together. SOLID is a set of five rules for building programs out of separate parts that join in standard ways, so a change stays in one place. Robert C. Martin collected the rules around the year 2000, and a few years later Michael Feathers arranged their first letters into the word SOLID.

The rules talk about classes, objects and interfaces, so here is what those words mean. A **class** is a plan for a kind of thing, such as "invoice", listing the data each one holds and what it can do. An **object** is one actual thing made from that plan, such as the invoice for order 1042. The things an object can do are its **methods**. An **interface** is a promise about methods with no code behind it: "anything that calls itself a Printer has a `print_page` method". A class that keeps that promise is said to implement the interface.

Each language spells interfaces a little differently. Java and Go have a keyword, `interface`. In Go a type implements an interface just by having the right methods, with no need to say so. C++ uses a class whose methods are all marked `= 0`, meaning "no code here, a subclass must supply it". Python uses a class built on `ABC` with methods marked `@abstractmethod`. JavaScript has no interfaces at all: any object that has the right methods is accepted, which people call duck typing ("if it quacks like a duck…"). The examples below show each style.

One more word: **inheritance**, where one class is declared a kind of another and gets its data and methods for free. A `Square` class that inherits from `Rectangle` is a subclass of it. Go has no inheritance, which matters for one of the rules.

Every example below comes in two parts in the same tab: the "before" code that breaks the rule, and the "after" code that keeps it. Read the before first and ask yourself what would go wrong when the program changes. Names in the text are the Python ones; the other tabs use each language's usual spelling, such as `printPage` for `print_page`.

## S: Single responsibility

Picture a small restaurant. The cook cooks, the waiter serves and the cashier takes the money. When the restaurant gets a new card machine, only the cashier needs to learn it. The cook carries on cooking. If one person did all three jobs, every change to any job would land on them, and a mistake learning the card machine could burn the dinner.

The rule says **a class should have one reason to change**. "One reason" means one kind of request, usually from one group of people. It doesn't mean one method.

Look at `InvoiceBefore` in the code below. It adds up the prices, turns the invoice into text and saves that text to a file. Three different people could ask for changes to it. The accountant wants a discount line in the total. The designer wants the layout to change. The operations team wants invoices saved in a database instead of a file. All three edits land in the same class, so a slip while changing the layout can break the totals. Testing the total also drags the file code along with it.

The "after" code splits it into three classes. `Invoice` holds the items and adds them up. `InvoicePrinter` turns an invoice into text. `InvoiceStore` saves text to a file. Each has one reason to change. The designer edits `InvoicePrinter` and can't touch the maths. The database switch replaces `InvoiceStore` and leaves the other two alone.

::solution{approach=srp}

Notice that `total` stayed inside `Invoice`. Adding up an invoice's own items is part of being an invoice, and it changes only when the accountant's rules change. Splitting it out as well would give us more classes without separating any more reasons to change.

The usual mistake with this rule is taking it too far and writing one class per method. Ask "who would ask me to change this?" If the answer is one group of people, it belongs together.

## O: Open for extension, closed for modification

Think of a games console that takes cartridges. When a new game comes out, you push its cartridge into the slot and play. Nobody opens the console and changes its circuits to make room for the new game. The console is closed: its insides stay exactly as they were. But it is open: any cartridge made to fit the slot adds something new.

The rule says **code should be open for extension but closed for modification**. You add new behaviour by adding new code, not by editing code that already works. Bertrand Meyer first wrote this rule down in 1988.

`final_price_before` in the code below works out a price with a chain of `if`s: students get 10% off, seniors 20%. When the shop adds a staff discount, someone must edit this function, and a slip there could break the student price that worked yesterday. Every new kind of discount means editing it again, retesting all the old ones, and the function grows longer each time.

In the "after" code, a discount is anything with an `apply` method that takes a price and returns the new one. `NoDiscount`, `PercentOff` and `AmountOff` each implement it, and `final_price` just calls `apply`. `AmountOff` stands for the discount that arrives later: it was added as a new class, and `final_price` was not edited at all.

::solution{approach=ocp}

Prices here are whole numbers of cents, so 20.00 is 2000. That isn't part of the rule, but it is a good habit. Decimal numbers in computers, called floating-point numbers, can't hold values like 0.1 exactly, so adding prices picks up tiny errors, such as 0.1 + 0.2 coming out as 0.30000000000000004. Whole cents never have that problem. Dividing whole numbers drops the remainder in Python (`//`), Java, C++ and Go (`/`), so 10% off 20.05 gives 18.04, not 18.045. JavaScript's `/` keeps the fraction, so its version rounds down with `Math.floor` to match.

The trap here is building extension points for changes that never come. A single `if` for a single discount is fine. When the second and third kinds arrive and the chain keeps growing, that is the moment to switch to the "after" shape.

## L: Liskov substitution

When you rent a car, you expect the brake on the left and the accelerator on the right, whatever car you are given. A car with the two pedals swapped would still be a car, but your habits would crash it. Any car the company hands you has to work the way a car is expected to work.

The rule says **anywhere code uses a type, any subtype must work in its place without the code noticing**. Barbara Liskov described it in 1987, and it carries her name. "Without noticing" means more than "has the same methods". The subtype must also keep the same promises about what those methods do.

The classic example is the square and the rectangle. In maths, a square is a rectangle whose sides are equal, so making `SquareBefore` a subclass of `RectangleBefore` feels right. But `RectangleBefore` makes a promise: `set_width` changes the width and leaves the height alone. A square can't keep that promise, so `SquareBefore.set_width` changes both sides to stay square.

Now look at `stretch`. It was written for rectangles: set the width to 5, the height to 4, and the area must be 20. Hand it a `RectangleBefore` and it gets 20. Hand it a `SquareBefore`, which the language happily accepts because a square is a kind of rectangle, and setting the height to 4 also sets the width to 4. The area comes out as 16. Nothing crashed. The program just gave a wrong answer, which is worse, because nobody notices.

The "after" code removes the broken promise. `Shape` promises only `area`, which every shape can keep. `Rectangle` and `Square` are separate shapes with no parent-child link, and neither offers a way to set one side alone. Code that needs areas takes any `Shape`, and every shape gives the right answer.

::solution{approach=lsp}

Go has no inheritance, so its "before" code makes the same mistake a different way. It declares an interface, `Resizable`, with `SetWidth`, `SetHeight` and `Area`, and `SquareBefore` implements it. In Go, any type that implements an interface can stand in for it, so the rule applies in exactly the same way.

Three signs that a subtype breaks this rule: a method in the subtype throws "not supported", a method quietly does nothing, or calling code starts checking which exact type it was given before using it. Each one means the subtype can't keep a promise its parent makes. The next rule is often the cure.

## I: Interface segregation

Picture a job advert for a swimming-pool lifeguard that also says "must fly a plane and perform surgery". A strong swimmer who would be a perfect lifeguard can't honestly apply. To get the job they would have to tick boxes they can't do, and then everyone finds out on the first day a plane needs flying. Three short adverts, one per job, would let each person apply for exactly what they can do.

The rule says **no class should be forced to depend on methods it doesn't use**. In practice: prefer several small interfaces to one big one.

`MachineBefore` in the code below is that job advert. It demands `print_page`, `scan_page` and `fax`. A basic printer can only print, but to call itself a machine it must still supply the other two, so it fills them with code that throws an error. Now a caller holding a `MachineBefore` can't tell from its type whether `scan_page` will work. It finds out by crashing. That is also a broken promise of the kind the Liskov rule warns about.

The "after" code splits the big interface into `Printer` and `Scanner`. `BasicPrinter` implements only `Printer`. `OfficeMachine` implements both. `print_all` asks for a `Printer`, because printing is all it does, so it accepts either machine. A function that needs scanning asks for a `Scanner`, and a basic printer can't be passed to it by mistake. In Java, C++ and Go that mistake is caught before the program even runs. A fax interface would be one more small interface, and we left it out because neither machine here can fax.

::solution{approach=isp}

Go programmers follow this rule almost by habit. Go's standard library is full of one-method interfaces, such as `io.Reader`, whose only method is `Read`. Small interfaces are easy to implement and easy to fake in tests. In JavaScript, with no interfaces, the rule shows up as "don't give an object methods that only throw": either an object has `scanPage` or it doesn't, and callers can check.

## D: Dependency inversion

Picture two bakeries. The first built its own flour mill in the back room. It can only ever bake with that mill's flour, and the day the mill breaks, there is no bread. The second bakery writes down what it needs, "25 kg of fine white flour", and buys from any supplier who can deliver that. It can change supplier tomorrow without changing a single recipe. Notice who decides: the bakery writes the description, and the suppliers meet it.

The rule says **high-level code should not depend on low-level details; both should depend on an abstraction**. High-level code is the part that says what the business does: "place an order, tell the customer". Low-level details are how: "connect to a mail server and send an email". An abstraction is the bakery's written description, an interface that says what is needed without saying how.

`OrderServiceBefore` in the code below creates its own `EmailSender` inside its constructor. It has built its own mill. When the shop wants text messages instead of email, someone must edit the order code. And a test of placing an order can't avoid sending a real email, because the order code builds the real sender itself.

In the "after" code, `OrderService` asks for a `Notifier`, an interface with one method, `send`, and is handed one when it is created. `EmailNotifier` and `SmsNotifier` both implement it. Switching to text messages means handing in a different object, and `OrderService` doesn't change. Handing an object the things it depends on, instead of letting it build them, is called **dependency injection**.

::solution{approach=dip}

The hidden tests for this example do exactly what a real test would do. They hand `OrderService` a fake notifier that only writes each message into a list, then check the list. No email is sent, and the test takes a fraction of a millisecond.

The word "inversion" is about which way the arrows point. Before, the order code pointed at the email code: it knew the email code existed and depended on it. After, both point at `Notifier`, and `Notifier` is shaped by what the order code needs. The detail now depends on the high-level code's idea, instead of the other way round.

::diagram{name=dip}

One detail differs in C++. `OrderService` keeps a reference to the notifier it is handed, not a copy, so the notifier must live at least as long as the service does. In Python, Java, JavaScript and Go, the service keeps the notifier alive simply by holding on to it.

## How the five work together

The rules lean on each other. Splitting a class by responsibility gives you small pieces. Small interfaces between them make substitution safe. Depending on those interfaces, and having the pieces handed in, lets you add new behaviour by writing a new class, which is the open/closed rule.

You can see this in [Design a parking lot](/interview/lld/parking-lot). The price rule there is an interface, `FeePolicy`, handed to the parking lot when it is created. A new price rule is a new class (open/closed), the lot never builds its own rule (dependency inversion), and the lot only ever calls `fee`, which every rule can keep (Liskov).

## When the rules hurt

Each rule adds classes and interfaces, and every one of them is something a reader must find and understand. An interface with one implementation that will never get a second one is a cost with no payback. A 50-line script doesn't need any of this.

The good moment to apply a rule is when the change it protects against actually shows up, or when you can name it with confidence. "Prices will change every season" is a real reason to make pricing pluggable. "Maybe one day we'll support a different database" usually isn't.

In an interview, name the rule as you use it and give the reason in one sentence: "I'll make the fee rule an interface, because pricing changes often and I don't want to edit the parking code each time". That shows you know the rule and also know why it is there.

::quiz
