---
title: Adapter pattern
summary: >-
  Fit a class with the wrong interface into code that expects another:
  a checkout written against one payment interface, and a second
  provider's SDK that speaks a different one, joined by an adapter that
  converts amounts, results and errors.
status: published
updated: '2026-12-07'
level: beginner
---
## The change request

A checkout service charges cards through its own small interface:

```text
PaymentGateway
    charge(amount_paise: int, card_token: str) -> charge_id: str
    raises PaymentDeclined if the card is refused
```

The business signs a second payment provider for lower fees. Its SDK, which we can't change, looks nothing like that:

```text
LegacyPaySdk
    make_payment({"amt": "125.50", "tok": "...", "cur": "INR"}) -> {"code": "00", "ref": "LP-123"}
    code "00" = success, "05" = declined, anything else = system error
```

Amounts are rupee strings instead of whole paise, results are status codes instead of exceptions, and the method has a different name and shape. Rewriting checkout to speak both languages would put `if provider == ...` branches everywhere money moves.

## The pattern

An **adapter** is a class that implements the interface your code expects (the **target**) and, inside, calls the class you actually have (the **adaptee**), translating in both directions: arguments going in, results and errors coming out. Your code keeps talking to one interface; the adapter is the only place that knows the other provider exists.

```text
Checkout ──▶ PaymentGateway ◀── implemented by ── LegacyPayAdapter ──▶ LegacyPaySdk
                                                   (converts paise → "125.50",
                                                    "05" → PaymentDeclined)
```

It's the software version of a travel plug adapter: neither the socket nor the device changes.

## The code

`FakeLegacySdk` stands in for the third-party SDK. `LegacyPayAdapter` implements `charge`. The tests check the money conversion (including amounts like 5 paise, where naive float formatting goes wrong), success, a decline, and a system error.


```go
package main

import (
	"errors"
	"fmt"
)

// The target interface the checkout is written against.
type PaymentGateway interface {
	Charge(amountPaise int, cardToken string) (string, error)
}

var ErrDeclined = errors.New("payment declined")

// LegacyPaySdk is the third-party API we can't change.
type LegacyPaySdk interface {
	MakePayment(req map[string]string) map[string]string
}

// LegacyPayAdapter makes LegacyPaySdk look like a PaymentGateway.
type LegacyPayAdapter struct{ sdk LegacyPaySdk }

func (a LegacyPayAdapter) Charge(amountPaise int, cardToken string) (string, error) {
	resp := a.sdk.MakePayment(map[string]string{
		"amt": fmt.Sprintf("%d.%02d", amountPaise/100, amountPaise%100),
		"tok": cardToken,
		"cur": "INR",
	})
	switch resp["code"] {
	case "00":
		return resp["ref"], nil
	case "05":
		return "", ErrDeclined
	default:
		return "", fmt.Errorf("legacy pay error code %q", resp["code"])
	}
}

// --- tests ---
type FakeLegacySdk struct{ last map[string]string }

func (f *FakeLegacySdk) MakePayment(req map[string]string) map[string]string {
	f.last = req
	switch req["tok"] {
	case "declined-card":
		return map[string]string{"code": "05"}
	case "broken":
		return map[string]string{"code": "96"}
	}
	return map[string]string{"code": "00", "ref": "LP-" + req["amt"]}
}

func main() {
	sdk := &FakeLegacySdk{}
	var gw PaymentGateway = LegacyPayAdapter{sdk}

	id, err := gw.Charge(12550, "good-card")
	if err != nil || id != "LP-125.50" || sdk.last["cur"] != "INR" {
		panic(fmt.Sprint(id, err))
	}
	if id, _ := gw.Charge(5, "good-card"); id != "LP-0.05" {
		panic(id)
	}
	if _, err := gw.Charge(100, "declined-card"); !errors.Is(err, ErrDeclined) {
		panic(err)
	}
	if _, err := gw.Charge(100, "broken"); err == nil || errors.Is(err, ErrDeclined) {
		panic(err)
	}
	fmt.Println("ok")
}
```

```javascript
class PaymentDeclined extends Error {}

// Makes the legacy SDK look like our PaymentGateway: charge(amountPaise, cardToken).
class LegacyPayAdapter {
  constructor(sdk) {
    this.sdk = sdk;
  }

  async charge(amountPaise, cardToken) {
    const rupees = Math.floor(amountPaise / 100);
    const paise = String(amountPaise % 100).padStart(2, '0');
    const resp = await this.sdk.makePayment({ amt: `${rupees}.${paise}`, tok: cardToken, cur: 'INR' });
    if (resp.code === '00') return resp.ref;
    if (resp.code === '05') throw new PaymentDeclined('payment declined');
    throw new Error(`legacy pay error code ${resp.code}`);
  }
}

// --- tests ---
class FakeLegacySdk {
  async makePayment(req) {
    this.last = req;
    if (req.tok === 'declined-card') return { code: '05' };
    if (req.tok === 'broken') return { code: '96' };
    return { code: '00', ref: `LP-${req.amt}` };
  }
}

const sdk = new FakeLegacySdk();
const gw = new LegacyPayAdapter(sdk);
if ((await gw.charge(12550, 'good-card')) !== 'LP-125.50' || sdk.last.cur !== 'INR') throw new Error('charge');
if ((await gw.charge(5, 'good-card')) !== 'LP-0.05') throw new Error('small amounts');
const outcome = async (tok) => gw.charge(100, tok).then(() => 'ok', (e) => e);
if (!((await outcome('declined-card')) instanceof PaymentDeclined)) throw new Error('decline');
const broken = await outcome('broken');
if (!(broken instanceof Error) || broken instanceof PaymentDeclined) throw new Error('system error');
console.log('ok');
```

```python
class PaymentDeclined(Exception):
    pass


class LegacyPayAdapter:
    """Implements PaymentGateway.charge(amount_paise, card_token) on top of the legacy SDK."""

    def __init__(self, sdk):
        self.sdk = sdk

    def charge(self, amount_paise, card_token):
        rupees, paise = divmod(amount_paise, 100)
        resp = self.sdk.make_payment({"amt": f"{rupees}.{paise:02d}", "tok": card_token, "cur": "INR"})
        if resp["code"] == "00":
            return resp["ref"]
        if resp["code"] == "05":
            raise PaymentDeclined("payment declined")
        raise RuntimeError(f"legacy pay error code {resp['code']!r}")

# --- tests ---
class FakeLegacySdk:
    def make_payment(self, req):
        self.last = req
        if req["tok"] == "declined-card":
            return {"code": "05"}
        if req["tok"] == "broken":
            return {"code": "96"}
        return {"code": "00", "ref": f"LP-{req['amt']}"}

sdk = FakeLegacySdk()
gw = LegacyPayAdapter(sdk)
assert gw.charge(12550, "good-card") == "LP-125.50" and sdk.last["cur"] == "INR"
assert gw.charge(5, "good-card") == "LP-0.05"
for tok, err in (("declined-card", PaymentDeclined), ("broken", RuntimeError)):
    try:
        gw.charge(100, tok)
        raise AssertionError(tok)
    except err:
        pass
print("ok")
```

```java
import java.util.HashMap;
import java.util.Map;

// The target interface the checkout is written against.
interface PaymentGateway {
    String charge(long amountPaise, String cardToken);
}

class PaymentDeclined extends RuntimeException {
    PaymentDeclined() { super("payment declined"); }
}

// The third-party API we can't change.
interface LegacyPaySdk {
    Map<String, String> makePayment(Map<String, String> req);
}

class LegacyPayAdapter implements PaymentGateway {
    private final LegacyPaySdk sdk;
    LegacyPayAdapter(LegacyPaySdk sdk) { this.sdk = sdk; }

    public String charge(long amountPaise, String cardToken) {
        String amt = String.format("%d.%02d", amountPaise / 100, amountPaise % 100);
        Map<String, String> resp = sdk.makePayment(Map.of("amt", amt, "tok", cardToken, "cur", "INR"));
        return switch (resp.get("code")) {
            case "00" -> resp.get("ref");
            case "05" -> throw new PaymentDeclined();
            default -> throw new IllegalStateException("legacy pay error code " + resp.get("code"));
        };
    }
}

// --- tests ---
class FakeLegacySdk implements LegacyPaySdk {
    Map<String, String> last;
    public Map<String, String> makePayment(Map<String, String> req) {
        last = req;
        Map<String, String> resp = new HashMap<>();
        switch (req.get("tok")) {
            case "declined-card" -> resp.put("code", "05");
            case "broken" -> resp.put("code", "96");
            default -> {
                resp.put("code", "00");
                resp.put("ref", "LP-" + req.get("amt"));
            }
        }
        return resp;
    }
}

class Main {
    public static void main(String[] args) {
        FakeLegacySdk sdk = new FakeLegacySdk();
        PaymentGateway gw = new LegacyPayAdapter(sdk);
        if (!gw.charge(12550, "good-card").equals("LP-125.50") || !sdk.last.get("cur").equals("INR")) {
            throw new RuntimeException("charge");
        }
        if (!gw.charge(5, "good-card").equals("LP-0.05")) throw new RuntimeException("small amounts");
        try {
            gw.charge(100, "declined-card");
            throw new RuntimeException("decline");
        } catch (PaymentDeclined expected) {
            // mapped from code "05"
        }
        try {
            gw.charge(100, "broken");
            throw new RuntimeException("system error");
        } catch (IllegalStateException expected) {
            // any other code is a system error, not a decline
        }
        System.out.println("ok");
    }
}
```

## How the code works

The adapter does three translations:

1. **Arguments in.** Whole paise become a rupee string with exactly two decimals, using integer division and remainder. Converting through floating point (`12550 / 100` → `125.5`) is how money bugs start: it drops the trailing zero, and other amounts don't divide exactly in binary. Five paise must become `"0.05"`, which the tests check.
2. **Results out.** The provider's `ref` becomes our charge id.
3. **Errors out.** Code `"05"` becomes our `PaymentDeclined`, which checkout already handles by asking for another card. Every other code becomes a system error, so a provider outage is **not** shown to the customer as "your card was declined".

Checkout code is unchanged: it was written against `PaymentGateway` and receives a `LegacyPayAdapter`. The fake SDK in the tests also shows the other benefit: the adapter can be tested without the real provider.

## When not to use it

- **When you own both sides.** If you can change the class to match the interface, do that instead of adding a layer.
- **When the gap is semantic, not syntactic.** An adapter converts shapes and names. If the other API simply can't do what the interface promises (say, no refunds), wrapping it hides a real limitation; the interface itself needs rethinking.

## Related patterns

- **Decorator** keeps the **same** interface and adds behaviour; adapter **changes** the interface.
- **Facade** gives a complicated subsystem a **simpler** interface, rather than matching an existing one.
- **Anti-corruption layer**, a term from domain-driven design, is a set of adapters at the boundary with another system, so its concepts don't leak into yours.

## Questions interviewers ask

- **What does an adapter do?** Implements the interface your code expects by translating calls to a class with a different interface.
- **Adapter versus decorator?** An adapter changes the interface; a decorator keeps it and adds behaviour.
- **Adapter versus facade?** A facade simplifies a subsystem; an adapter makes one interface match another.
- **What's easy to get wrong when adapting payment APIs?** Money conversions (use integers, not floats) and mapping errors so outages don't look like declines.
- **How do you test an adapter?** Against a fake of the third-party API, checking every translation, including edge cases.
