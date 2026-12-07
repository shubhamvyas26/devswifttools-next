---
title: Dates and Temporal
summary: >-
  Why Date causes so many bugs: UTC parsing of date-only strings, months
  from zero, mutation and month overflow. And its replacement, Temporal:
  plain dates and times, instants, zoned date-times that survive daylight
  saving, durations, and formatting with Intl.
status: published
updated: '2026-12-06'
level: intermediate
---

# Dates and Temporal

A sign-up form stores the user's birthday as `"2026-03-08"`. The profile page shows it with:

```js
new Date(user.birthday).getDate() // 7, for users in California
```

Everyone west of Greenwich sees their birthday a day early. JavaScript parses a **date-only** ISO string as midnight **UTC**, and `getDate()` reports the day in the computer's **local** time zone. Midnight UTC on 8 March is the afternoon of 7 March in California. Add a date-*time* string without an offset (`"2026-03-08T00:00"`), and it's parsed as local time instead. Same format family, two rules.

`Date` dates from 1995, copied from an early Java API that Java itself replaced long ago. **Temporal** is its replacement. It reached stage 4 in 2026 (slated for ES2027) and already ships in Node 26 and current browsers. This lesson covers `Date`'s traps, since you'll meet it in every codebase, and how Temporal avoids them.

## Date's traps

| Trap | Example |
|---|---|
| Date-only strings parse as UTC; date-times without offset as local | The opening bug |
| Months count from 0 | `new Date(2026, 0, 31)` is 31 January |
| Objects are mutable | `d.setMonth(1)` changes `d` for everyone holding it |
| Overflow rolls over | 31 January plus one month is **3 March** |
| Only local time and UTC | No other time zones, except when formatting |
| Millisecond precision, no durations | Arithmetic is done by hand in milliseconds |

A `Date` is really an **instant**: milliseconds since 1 January 1970 UTC. Its methods then view that instant in either local time or UTC. Most bugs come from mixing the two views, or from using an instant for something that isn't one, like a birthday.

Rules if you must use `Date`:

- Store and send instants as ISO strings with `Z` or an offset (`toISOString()`), or epoch milliseconds.
- Treat a calendar date as a string `"2026-03-08"`, and don't pass it through `new Date` unless you mean UTC midnight.
- Format for people with `Intl.DateTimeFormat`, giving the time zone explicitly when it matters.

## Temporal

![Diagram of Temporal types: Instant is an exact moment; ZonedDateTime is an instant plus a time zone; PlainDate, PlainTime and PlainDateTime are wall-clock values with no time zone; converting between them is always explicit](/diagrams/javascript/dates-and-temporal.svg)

Temporal separates the different things a "date" can mean into separate types:

| Type | Represents | Example |
|---|---|---|
| `Temporal.Instant` | An exact moment, no time zone | A log timestamp |
| `Temporal.ZonedDateTime` | An instant in a specific time zone, with its rules | A meeting at 9:00 in New York |
| `Temporal.PlainDate` | A calendar date, no time or zone | A birthday, a due date |
| `Temporal.PlainTime` | A wall-clock time | Opening hours |
| `Temporal.PlainDateTime` | Date and time without a zone | A form's raw input |
| `Temporal.Duration` | An amount of time | "1 month and 26 days" |

All Temporal objects are **immutable**: methods return new objects. Months start at 1. Parsing is strict.

```js
const birthday = Temporal.PlainDate.from("2026-03-08");
birthday.day; // 8, in every time zone

Temporal.PlainDate.from("2026-01-31").add({ months: 1 }).toString(); // "2026-02-28"
```

Adding a month to 31 January gives 28 February: Temporal clamps to the end of the month by default (pass `{ overflow: "reject" }` to throw instead), where `Date` silently rolls into March.

### Time zones and daylight saving

```js
const meeting = Temporal.ZonedDateTime.from("2026-03-08T01:30[America/New_York]");
meeting.add({ hours: 1 }).toString();
// "2026-03-08T03:30:00-04:00[America/New_York]": clocks skipped 2:00–3:00
```

A `ZonedDateTime` knows its zone's rules, so arithmetic across a daylight-saving change is correct. Adding `{ days: 1 }` keeps the same wall-clock time; adding `{ hours: 24 }` adds exactly 24 hours. With `Date`, you'd have to handle the difference yourself.

Converting an instant to a local view is explicit:

```js
Temporal.Instant.from("2026-12-06T10:00:00Z")
  .toZonedDateTimeISO("Asia/Kolkata")
  .toPlainTime()
  .toString(); // "15:30:00"
```

### Differences and durations

```js
Temporal.PlainDate.from("2026-12-06")
  .until("2027-02-01", { largestUnit: "month" })
  .toString(); // "P1M26D": 1 month, 26 days
```

Durations use the ISO 8601 format (`PT2H30M`), can be rounded and balanced (`Temporal.Duration.from({ minutes: 150 }).round({ largestUnit: "hour" })`), and compared with `Temporal.Duration.compare`. Use `Temporal.PlainDate.compare(a, b)` as a sort comparator; `<` doesn't work on Temporal objects.

## Formatting for people

Both `Date` and Temporal objects format through `Intl`:

```js
new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(date); // "6 Dec 2026"
birthday.toLocaleString("de-DE"); // a German date
new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(-1, "day"); // "yesterday"
```

Don't hand-build date strings from parts; let `Intl` handle language, order and calendar.

## Moving from Date

Libraries such as Moment, date-fns and Luxon filled the gap for years. For new code where Temporal is available, use it. Convert at the boundary: `Temporal.Instant.fromEpochMilliseconds(date.getTime())` from a `Date`, and `new Date(instant.epochMilliseconds)` back for APIs that still need one. Where older browsers must be supported, a polyfill (`@js-temporal/polyfill` or `temporal-polyfill`) provides the same API.

## Questions interviewers ask

- **Why does `new Date("2026-03-08")` show the 7th in some time zones?** Date-only strings parse as UTC midnight, and `getDate()` uses local time.
- **What's wrong with adding a month to 31 January using `Date`?** It overflows into March; Temporal clamps to 28 February.
- **What is a `Date` really?** An instant: milliseconds since the Unix epoch in UTC.
- **What problems does Temporal fix?** Mutability, zero-based months, ambiguous parsing, missing time zones and durations, and daylight-saving arithmetic.
- **`PlainDate` or `ZonedDateTime`?** `PlainDate` for calendar dates like birthdays; `ZonedDateTime` for moments that happen in a particular place.
- **How should dates travel between services?** As ISO 8601 strings with an offset or `Z`, or epoch milliseconds for instants; plain `YYYY-MM-DD` for calendar dates.
- **How should you format dates for users?** With `Intl.DateTimeFormat` or `toLocaleString`, not hand-built strings.
