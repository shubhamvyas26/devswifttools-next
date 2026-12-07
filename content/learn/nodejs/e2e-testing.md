---
title: End-to-end testing
summary: >-
  Testing the whole system the way users and clients use it: Playwright
  for browser journeys and API checks, choosing which journeys deserve
  an end-to-end test, stable selectors, waiting without sleeps, test
  data and environments, flaky tests, and smoke tests after deployment.
status: published
updated: '2026-12-06'
level: intermediate
---

# End-to-end testing

An end-to-end test signs up, adds an item to the cart and checks out. It passes nine runs out of ten. The tenth time, it clicks "Pay" before the price has finished updating, and fails. The team adds `await page.waitForTimeout(2000)`, which makes it pass more often and makes the suite two seconds slower. Then the CI machines get busier, and two seconds stop being enough.

Fixed sleeps are the most common cause of flaky end-to-end tests. Wait for the condition you actually need instead:

```js
await page.getByRole("button", { name: "Pay £42.00" }).click();
await expect(page.getByText("Order confirmed")).toBeVisible();
```

Playwright's locators retry until the element exists, is visible and enabled, and has stopped moving. Its `expect` assertions retry until they pass or time out. Waiting for "the button that says £42.00" waits for exactly the state a user would wait for.

## What end-to-end tests are for

![Diagram: many fast unit tests at the bottom, fewer integration tests in the middle, and a handful of end-to-end tests at the top that cover the critical user journeys such as sign-up and checkout](/diagrams/nodejs/e2e-testing.svg)

They run the real system (browser, front end, API, database) and catch what nothing else does: broken wiring between the parts, configuration, routing, authentication flows and real browser behaviour. They're also the slowest, most expensive and most brittle tests you have.

So keep them for **critical journeys**: sign-up and login, the core workflow, checkout and payment, anything whose failure costs money or trust. A few dozen good journeys beat hundreds of thin ones. Push everything else down to [integration](/learn/nodejs/integration-testing) and [unit](/learn/nodejs/unit-testing-jest) tests.

## Playwright

```js
import { test, expect } from "@playwright/test";

test("a new user can sign up and see the dashboard", async ({ page }) => {
  const email = `user-${crypto.randomUUID()}@test.example`;
  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("a long test password");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Welcome" })).toBeVisible();
});
```

It runs Chromium, Firefox and WebKit in parallel, headless in CI, and records traces (DOM snapshots, network, console) that show exactly what happened when a test failed. `npx playwright codegen` records a first draft of a test as you click through the app.

## Selectors that survive redesigns

| Prefer | Avoid |
|---|---|
| `getByRole("button", { name: "Save" })` | `.btn-primary > span` |
| `getByLabel("Email")` | `#input-3` |
| `getByText("Order confirmed")` | XPath into the layout |
| `getByTestId("cart-total")` for elements with no accessible name | Selectors tied to CSS frameworks |

Role and label selectors also check accessibility: if a test can't find the button by its name, neither can a screen reader.

## Test data and state

- **Create data through the API**, not the UI, in setup; only the journey being tested should go through the browser.
- **Log in once** and reuse the saved session (`storageState`) across tests, instead of typing credentials every time.
- **Use unique data per test** (random emails, order references), so tests can run in parallel and re-run safely.
- **Use a dedicated environment** with seeded reference data, reset regularly. Never run tests that change data against production data.

## API end-to-end tests

Not every end-to-end test needs a browser. For APIs, send requests to the deployed service, through the real load balancer, authentication and database: Playwright's `request` fixture, or plain `fetch` with `node:test`. They're fast and catch deployment and configuration problems.

## Flaky tests

A flaky test is a bug, either in the test or in the app (race conditions happen to real users too).

- Re-run the failure with the trace and look at what state the page was in.
- Replace sleeps with waits on conditions; wait for network responses with `page.waitForResponse` when a UI state isn't enough.
- Isolate shared state: tests that depend on each other's data fail when run in parallel.
- Quarantine a flaky test (tag it and track it) while you fix it, rather than letting it erode trust in the whole suite. Automatic retries hide problems; if you use them, report the tests that only passed on retry.

## After deployment

Run a small **smoke suite** against each environment right after deploying: the home page loads, login works, the core API responds. Run synthetic checks of the same journeys on a schedule in production, so you find out a journey broke before users tell you ([monitoring](/learn/nodejs/logging-monitoring)).

## Questions interviewers ask

- **Why avoid fixed sleeps in end-to-end tests?** They're slow and still flaky; wait for the specific condition instead.
- **Which flows deserve end-to-end tests?** Critical user journeys where failure is costly; the rest belongs in lower-level tests.
- **Why select elements by role and label?** They survive layout changes and check accessibility.
- **How do you make end-to-end tests independent?** Unique data per test, setup through the API, and no reliance on other tests.
- **How do you debug a flaky Playwright test?** Use the trace to see the page state at failure, then wait for the right condition.
- **What is a smoke test?** A small set of checks run right after deployment to confirm the core works.
