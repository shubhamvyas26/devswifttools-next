# Quiz: design

Status: draft for the owner's approval, 2026-12-10.

## Intent

A `/quiz` page where anyone can play short quiz rounds. There are tech categories (Go, JavaScript, Node.js, Cloud, AI, System design, LLD, Networking and more) and everyday ones (general knowledge, science, history and so on). The questions live in the public GitHub repo (`shubhamvyas26/devswifttools`), so the community can add and fix them with pull requests. The site also gets a `/contribute` page, which it lacks today, and the public repo's contributing docs cover the quiz.

Why: practice and fun for developers, a reason for non-developers to visit, and a second thing people can contribute to after mock-data schemas.

## Goals

- Play a round of 10 questions from one category, in rising difficulty, with a hint for each question and a detailed explanation after each answer.
- Tech questions can be code: "what does this print?" and "what's wrong with this?".
- An end-of-round results screen with an animation that matches how you did (won, close, lost), and a review of the questions you missed.
- A personal scoreboard kept in the browser: best score per category, recent rounds, streak.
- Questions and categories are contributed through GitHub. A merged pull request goes live on its own, with no site deploy.
- A launch seed of **at least 50 questions per category**.
- **Zero Cloudflare Worker requests** for the whole quiz experience.

## Non-goals

- Shared or global leaderboards, accounts, or any server-side record of players. The owner doesn't want to hold player data.
- Multiplayer, timers against other people, prizes.
- Editing questions on the site. GitHub is the only way in.

## Anti-goals (a failure even if it works)

- The quiz quietly moves onto the Worker, through a dynamic page, an API call or `?_rsc=` navigation.
- Wrong answers in the seed: a code question whose "right" output isn't what the code really prints, or an outdated fact (old Go or Node behaviour).
- A results screen that mocks the player. "Lost" is encouraging, never a fail screen.
- Contributing is so fiddly (escaped JSON, hand-rebuilt indexes) that nobody does it.

## Constraints

- Cloudflare free plan: 100k Worker requests a day. Prerendered pages are copied into static assets by `scripts/static-pages.ts` and served free. Anything dynamic costs a Worker request. See `docs/cloudflare-worker-requests.md`.
- Use the house `Link` (no prefetch, plain `<a>`), not `next/link`.
- Current versions: tech content must match the latest Go, JS and Node behaviour (the owner's standing rule for Learn content).
- Commits are in the owner's name only, with no Claude trailers.
- The public repo is GPL-2.0, and anyone's contribution becomes public.

## Approaches considered

| | How | Trade-off |
|---|---|---|
| **A. Load from the public repo through jsDelivr at play time (chosen)** | Questions are files in the public repo. A GitHub Action validates pull requests and builds per-category JSON bundles on merge. A static `/quiz` page fetches them from jsDelivr. | A merge goes live with no deploy and no Worker cost. Questions aren't in the page HTML, so search engines see only the page text around them. |
| B. Copy questions into the site at build time | The site build pulls the repo and prerenders a page per category. | Also free on Cloudflare (static), and the questions are indexable. But new questions wait for a deploy, which defeats contributing. |
| C. Both | Prerender for search, refresh at play time. | Two paths to keep in sync. Most work. |

The owner picked **A**: contributions land on their own, it matches how sample schemas already work, and it costs no Worker requests.

## Decided with the owner

- **Questions** live in the public GitHub repo and are contributable there.
- **Rounds** pick questions at random from the category's pool, ordered easy → hard.
- **Scoreboard** is personal, kept in the browser only (option 1). No data about other players.
- **End of round**: a scoreboard and an animation for winning, being close ("good job, you were close") and losing.
- **Seed**: at least 50 questions per category.
- **Tech questions** include code: predict the output, or find what's wrong. Each question has hints and a detailed explanation.
- A **contribution section** on the site (new page) and on GitHub.
- **No Worker requests.**

## Design

### 1. Question files (public repo)

```
quiz/
  categories.yaml                  section, id, name, blurb, order; optional learn link
  tech/go/nil-channel-send.yaml    one question per file
  tech/javascript/...
  everyday/science/...
  dist/index.json                  built: categories + counts per difficulty
  dist/<category>.json             built: every question of one category
scripts/build-quiz.mjs             validates sources, writes dist/ (--check for CI)
```

**YAML, one question per file.** YAML because code blocks are readable in it (JSON would need escaped newlines). One file per question means pull requests never conflict. Contributors never edit `dist/`: the Action builds it.

A question:

```yaml
id: nil-channel-send            # = file name
category: go
difficulty: medium              # easy | medium | hard
type: output                    # choice | output | bug
question: What happens when this program runs?
code: |
  package main
  func main() {
      var ch chan int
      ch <- 1
  }
lang: go                        # go | javascript | node | sql | yaml | bash | text
options:
  - Panics with "send on nil channel"
  - Blocks forever (fatal error: all goroutines are asleep - deadlock!)
  - Compile error
  - Sends 1 and exits
answer: 1                       # index into options, 0-based
hint: A nil channel is never ready.
explanation: |
  A nil channel is never ready for sending or receiving, so the send blocks forever...
  (several sentences; Markdown with inline code allowed)
learn: /learn/go/channels       # optional link to a lesson on the site
author: github-username         # credited under the explanation
```

- `type: choice`: a plain question with 4 options.
- `type: output`: "what does this print / do?". The options are possible outputs.
- `type: bug`: "what's wrong with this code?". The options describe possible problems.
- `hint` is required, one per question (see the builder's calls below).
- `explanation` is required and detailed: why the answer is right and why the tempting wrong one is wrong.

### 2. Checks (public repo CI, on every pull request)

`node scripts/build-quiz.mjs --check` fails on:
- invalid YAML, missing fields, an `id` that doesn't match its file name, duplicate ids;
- not exactly 4 options, duplicate options, `answer` out of range;
- an unknown category or difficulty, or `code` without `lang`;
- a duplicate question text within a category (normalised);
- an explanation under a minimum length;
- `learn` links that aren't `/learn/...` paths.

**Code questions are run.** For `type: output` with `lang: go | javascript | node`, CI runs the snippet (Go via `go run`, JS/Node via `node`) and checks that the answer option contains the real output, or the panic or fatal message. This guards the "wrong answer" anti-goal for the highest-risk questions. Snippets that intentionally don't compile are `type: bug`, which isn't run.

On merge to `main`, the Action rebuilds `quiz/dist/`, commits it as the bot, and purges the jsDelivr cache for `quiz/dist/*` so changes show up within minutes rather than hours.

### 3. The `/quiz` page (site)

- **One static page**, `src/app/quiz/page.tsx`, prerendered. All state (category, round, results) lives on the client. The current category is in the URL hash (`/quiz#go`), so links can be shared and still load the free static page.
- A build check fails if `/quiz` or `/contribute` isn't prerendered (they must appear in `.next/prerender-manifest.json` and be copied by `scripts/static-pages.ts`).
- **Data:** fetches `https://cdn.jsdelivr.net/gh/shubhamvyas26/devswifttools@main/quiz/dist/index.json`, then the chosen category's bundle. Cached in memory for the visit. Same loading and error pattern as `src/lib/mock/schemas.ts`.
- **Screens:**
  1. **Pick a category:** two sections, Tech and Everyday. Each card shows its name, blurb, question count and your best score.
  2. **Play:** "Question 4 of 10", the difficulty, the question and its code (syntax-highlighted, read-only), and 4 options. There's a **Hint** button. After you answer: right or wrong, the correct option marked, the detailed explanation, "Read more" (the `learn` link) and "Added by @author". Then **Next**.
  3. **Results:** the score and the tier animation, a list of the questions you missed (each with its answer and explanation), Play again, Another category, and "Know a good question? Add it on GitHub".
- **Keyboard:** 1–4 or A–D to answer, H for a hint, Enter for Next. Focus moves sensibly between steps, and results are announced to screen readers.

### 4. Picking a round (`src/lib/quiz/pick.ts`, pure, with a self-check)

- 10 questions: **3 easy → 4 medium → 3 hard**, random within each level.
- If a level is short, the gap is filled from the nearest level, keeping the easy → hard order. A category shows on the page only once it has at least 10 questions.
- **Unseen first:** the ids of questions you've seen are stored per category in localStorage. A round draws from unseen questions first, and once the pool is used up the history for that category resets.
- **Options are shuffled** each time, and the correct index is remapped.

### 5. Scoring and results

- 1 point per correct answer, out of 10. The result tiers:
  - **Won, 8–10:** confetti and the score counting up, "Brilliant."
  - **Close, 5–7:** a smaller warm moment, "Good job, you were close", and how many more you needed for a win.
  - **Lost, 0–4:** a light, encouraging message, "Tough round. Try an easier category or play again."
- Animations are CSS or canvas with no new dependency, and respect `prefers-reduced-motion` (show the final state, no motion), as the home showcase already does.

### 6. Personal scoreboard (localStorage only)

- Per category: best score, rounds played, last played.
- Recent rounds (last 20): category, score, date.
- Streak: days in a row with at least one round.
- A "Clear my quiz history" button. Nothing is sent anywhere.

### 7. `/contribute` page (site)

- A static page with three parts:
  1. **Quiz questions:** the file format, an example, types (choice, output, bug), the style guide, and the pull-request steps.
  2. **Mock data schemas:** a summary of today's `CONTRIBUTING.md` section.
  3. **Report a bug, ask for a tool, or buy me a coffee.**
- Linked from the footer, the About page, the quiz results screen, and the site search (`PAGES` in `Navbar.tsx`). Added to the sitemap.

### 8. Public repo docs

- `CONTRIBUTING.md`: a new quiz section (layout, format, types, style guide, the check, the review). The style guide asks for:
  - one clearly right answer and plausible wrong ones;
  - no trick wording;
  - current language versions;
  - code under ~15 lines;
  - no copyrighted question banks.
- `README.md`: a Quiz section, the Contents list, and a pointer in "How to contribute".
- An issue template, "Report a wrong quiz answer", linked from each question ("Wrong? Report it").

### 9. Seed content

- **At least 50 questions per category**, spread over about 15 easy, 20 medium and 15 hard.
- **Tech categories:**
  - Go, JavaScript, Node.js, Cloud, AI, System design, LLD, Networking;
  - Databases and OS & concurrency, from the Learn subjects.
- **Everyday categories:** General knowledge, Science, History, Geography, Sports.
- That's 15 categories, about 750 questions in all.
- Tech categories are roughly a third code questions (output and bug). Every output snippet passes the CI run check.
- Seed questions link to matching Learn lessons where one exists.
- `author` on seed questions is the owner's GitHub username.
- The owner reviews the seed before it's merged into the public repo.

## Left to the builder (calls made, owner may override)

- **Hints:** one hint per question. Using it is allowed, but a correct answer after a hint scores **half a point**, and results show how many hints were used.
- **Category minimum** to appear: 10 questions. The launch target is 50.
- **Difficulty mix** 3/4/3 per round.
- **Win/close/lost** cut-offs at 8 and 5 (half points round down).
- **Code display:** reuse the blog's syntax highlighter (`src/components/blog/SyntaxHighliger.tsx`) if it is light enough for a client page, otherwise CodeMirror read-only as the tools use.
- **Visual design:** follows the site's existing tokens and components; the animations are the one new visual element.
- **YAML** is parsed only in the public repo's build script (`yaml` package there). The site reads the built JSON only.
- **Search:** the `/quiz` and `/contribute` pages are added to the site search's page list, and quiz categories appear as search hits linking to `/quiz#<id>`.
- **Order of work:**
  1. Public repo format, build script and CI.
  2. Site `/quiz` with a small sample.
  3. `/contribute` and the docs.
  4. Seed batches, category by category, each reviewed by the owner.
