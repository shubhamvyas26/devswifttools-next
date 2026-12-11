# Learn: what else to include for developers around the world

Date: 2026-12-11. Scope: additions to `/learn` as it is on `main`, not a redesign. `feat/learn-hub` has the same Learn structure plus diagrams for every subject; nothing below conflicts with it.

## What Learn has today

- 25 subjects, about 350 lessons. 8 are courses with our own lessons (DSA, HLD, LLD, distributed systems, Go, JavaScript, Node.js and more); the rest are curated reading lists of free books, courses and docs.
- Lessons are static Markdown pages: summary, table of contents, diagrams, code blocks, previous/next, "mark as read". Levels are tagged (213 beginner, 375 intermediate, 133 advanced resources and lessons).
- Progress lives in the browser (`learn:read`). The quiz links its explanations to lessons (`learn` field).
- Constraints that shape every idea: pages stay static, nothing may poll or call the Worker (100k requests a day on the free plan), no accounts needed to learn, lessons follow the approved voice and editorial diagram style.

What's missing, in one line: **Learn is good to read but you can't practise, check yourself, run the code, read it offline, or read it in your own language.**

## What the research says

- Docs are still how most developers learn (68% in the 2025 Stack Overflow survey), and AI use for learning is rising fast (44%, up from 37%). Developers are cutting down to fewer resources, so a site that covers reading, practice and review in one place has an edge.
- Retrieval practice (quizzing yourself) improves learning by about half a standard deviation in classroom studies, and spacing it out makes it last. Execute Program is built entirely on this: every prompt runs code, lessons unlock after you review what they depend on, and old tasks come back on a schedule.
- Learners who hand problems to AI learn less, and so do those who avoid it entirely. Tools that give hints and make you take the next step yourself show real gains.
- In much of Africa and South Asia, mobile data is expensive (about $100 a month for one Ghanaian developer; sub-Saharan Africa has the world's priciest data), many people learn on phones first, and offline lessons (SuaCode) are a deliberate answer.
- Very little programming documentation exists outside English, and non-native readers struggle more. LLM translation is now accurate enough to use, but translations fall behind the English original unless that is planned for.
- roadmap.sh adds project ideas and best-practice checklists to its paths; Exercism adds free human mentoring on submitted solutions.

## Ideas, by what they give the learner

Effort: S = days, M = a week or two, L = several weeks. "Worker cost" is extra Cloudflare Worker requests.

### 1. Practise inside the lesson (biggest gain)

| Idea | What it is | Effort | Worker cost |
|---|---|---|---|
| **Check yourself** | 3 to 5 questions at the end of each lesson, taken from the quiz pool where `learn` already points to that lesson. Same card, hints and explanations as the quiz. | S | None: questions come from jsDelivr like the quiz |
| **Review queue** | A "Due for review" list on `/learn`: lessons you read 1, 3, 7 and 21 days ago, each with two of its questions. Stored in the browser next to `learn:read`. | M | None |
| **Predict, then reveal** | For "what does this print" code blocks, ask for a guess before showing the output. A Markdown flag on the code fence. | S | None |
| **Run the code** | A Run button on code blocks. JavaScript and TypeScript run in a sandboxed iframe; Python loads Pyodide only when pressed; Go sends the code to the official Go playground from the reader's browser. Lessons can mark a block as editable. | M (JS) to L (all) | None: runs in the browser or on go.dev |
| **Build it** | One project per course with a short brief, steps and how to check it works (a rate limiter for HLD, a worker pool for Go). | M per course | None |

### 2. Reach people wherever they are

| Idea | What it is | Effort | Worker cost |
|---|---|---|---|
| **Save a course for offline** | A button that caches a course's lessons and diagrams with a service worker, so it opens with no signal. Also lowers Worker requests, because repeat visits come from the cache. | M | Lower |
| **Download as PDF or EPUB** | One file per course for phones and e-readers, built at deploy time. | M | None (static files) |
| **Light pages** | A weight budget per lesson (for example under 150 KB before images) and "about 12 minutes" reading times. Many readers pay per megabyte. | S | None |
| **Plain-English pass and glossary** | Short sentences, one idea each, no idioms; jargon underlined with a definition on hover and a glossary per subject. Helps non-native readers and beginners alike. | M | None |
| **Translations** | Start with the most-read lessons in Hindi, Spanish, Portuguese and Indonesian: machine-translated, reviewed by a volunteer, and showing which English version they follow, with a note when the English has changed. Static pages per language. | L | None |
| **Accessibility** | Text descriptions for every diagram, readable at 200% zoom, captions on any video, keyboard-only lesson navigation. | M | None |

### 3. Help people find their way

| Idea | What it is | Effort | Worker cost |
|---|---|---|---|
| **Before you start** | Each lesson lists what it assumes ("needs: slices, goroutines") with links, and what you'll be able to do after it. | S to M | None |
| **Skip ahead** | A 10-question placement check per course that marks lessons you already know as read, for experienced developers. | M | None |
| **Learn with AI, the right way** | A short course on using AI as a tutor rather than an answer machine: asking for hints, checking its code, spotting wrong answers. Each lesson could offer a copy-ready "explain this to me" prompt that asks for hints only. | S to M | None |
| **What changed** | A visible "updated for Go 1.26" line and a changelog per course, plus an RSS feed of new and updated lessons. Readers trust current material. | S | None (static feed) |
| **Keep your progress** | Export and import progress as a file, so it moves to another device without an account. | S | None |

### 4. Let the world improve it

| Idea | What it is | Effort | Worker cost |
|---|---|---|---|
| **Edit this lesson / report a mistake** | Links that open the lesson file on GitHub or a prefilled issue, like the quiz's "Wrong? Report it". | S | None |
| **Discuss** | A link per lesson to a GitHub Discussions thread instead of hosted comments. | S | None |
| **Contributor credit** | Show who wrote or fixed a lesson, as the quiz does. `LessonCredit` already exists for sources. | S | None |

### 5. Subjects worth adding as courses

Today's courses lean towards backend and interviews. The most asked-for gaps, all currently reading lists or missing:

1. **Python** (the most used language; pairs with Pyodide for runnable lessons)
2. **SQL** as hands-on lessons (could run in the browser with SQLite compiled to WebAssembly)
3. **Git and the command line**
4. **TypeScript**
5. **Building with LLMs**: prompting, RAG, evaluations, cost
6. **Everyday engineering skills**: reading unfamiliar code, debugging, code review, writing a design doc

## Where to start

If you pick three, I'd pick these. They reuse what already exists and cost no Worker requests:

1. **Check yourself** at the end of lessons (quiz questions already link to lessons).
2. **Edit this lesson / report a mistake** links (an afternoon, and it turns readers into fixers).
3. **Save a course for offline** (helps readers on expensive data, and lowers your Worker requests).

Next: Run the code for JavaScript, then the review queue, then the first new course (Python or SQL).

## What not to do

- No accounts or logins just to learn or save progress.
- No streak pressure or badges for clicking around: reward reviewing and building.
- No AI that writes the answer for the learner.
- No feature that calls the Worker for each visit (live counters, hosted comments, server-side progress).

## Sources

- [Stack Overflow 2025 Developer Survey press release](https://stackoverflow.co/company/press/archive/stack-overflow-2025-developer-survey/) and [summary](https://www.hpcwire.com/bigdatawire/this-just-in/stack-overflows-2025-developer-survey-reveals-trust-in-ai-at-an-all-time-low/)
- [Carpenter & Pan, spacing and retrieval practice (Nature Reviews Psychology)](https://www.nature.com/articles/s44159-022-00089-1.pdf); [retrieval practice in programming classes (NSF)](https://par.nsf.gov/servlets/purl/10620812)
- [Execute Program notes (Andy Matuschak)](https://notes.andymatuschak.org/Execute_Program), [Execute Program FAQ](https://www.executeprogram.com/faq)
- [roadmap.sh repository](https://github.com/nilbuild/developer-roadmap), [Go projects on roadmap.sh](https://roadmap.sh/golang/projects); [Exercism mentoring](https://github.com/exercism/website-copy/blob/master/pages/mentoring_faqs.md)
- [GenAI use and knowledge gains among student programmers](https://arxiv.org/html/2511.13271); [guided AI hints pilot](https://arxiv.org/html/2501.10091v2)
- [Data cost for young Africans (World Economic Forum)](https://weforum.org/agenda/2022/06/as-young-africans-push-to-be-online-data-cost-stands-in-the-way); [SuaCode offline lessons](https://borgenproject.org/suacode/); [learning on phones (DataCamp)](https://www.datacamp.com/blog/a-cellular-story-datacamp-for-mobile-in-the-developing-world); [GitHub and Andela on connectivity](https://github.blog/developer-skills/career-growth/scaling-ai-opportunity-across-the-globe-learnings-from-github-and-andela/)
- [LLM translation of open-source docs](https://arxiv.org/html/2508.02497v2); [OpenStack guide for non-native English readers](https://docs.openstack.org/doc-contrib-guide/non-native-english-speakers.html)
- [Pyodide for CS1 (SIGCSE 2024)](https://sigcse2024.sigcse.org/details/sigcse-ts-2024-Papers-1/34/PyodideU-Unlocking-Python-Entirely-in-a-Browser-for-CS1), [Pyodide offline use](https://ian-bmj.github.io/bmj-ai-rapid-prototype/tutorial/pyodide-wasm-tutorial.html)
