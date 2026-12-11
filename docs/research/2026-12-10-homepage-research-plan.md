# Homepage (/) user research plan

Date: 2026-12-10. Surface: https://www.devswifttools.com/ (src/app/page.tsx).

## Why now
The homepage now carries a lot of separate ideas:
- the paste box hand-off (PasteBox);
- a "Most used" / "Your tools" row with pins;
- 605 tools split into Developer and Everyday kinds;
- a category filter;
- the privacy badge, which links to its proof.

Two things are untested: whether a first-time visitor understands what the site is, and whether they can find their tool. The SEO audit adds a constraint: the homepage is a hub, and organic traffic will mostly land on tool pages. So the homepage serves returning users and people who arrive by brand or word of mouth.

## Research questions (ranked)
1. **Five-second clarity.** Within 5 seconds, can a new visitor say what the site does and that it's free and private?
2. **Findability.** Given a job ("turn this CSV into SQL", "compress a PDF"), how do people look for a tool: the paste box, the filter, the category nav, or scrolling? How long does it take, and where do they fail?
3. **Paste box.** Do people notice it? Do they trust pasting real data into it? Does the hand-off to the detected tool match what they expected?
4. **Developer / Everyday split.** Does the split help people scan, or is it noise? Do everyday users feel the site is "not for them"?
5. **Privacy claim.** Do people believe "nothing is uploaded"? Would they open DevTools to check? What would make it believable?
6. **Return use.** Do returning users find their tools faster through the "Your tools" row and pins? Do they discover pins at all?

## Methods
| Method | Answers | Who | Size | Time |
|---|---|---|---|---|
| 5-second test plus first-click test (Lyssna or a shared screenshot) | Q1, Q2 entry point | Mixed, mostly first-time | 30–50 | 1 week |
| Moderated remote usability test (task-based, think aloud) | Q2, Q3, Q4, Q5 | 5 developers and 3 non-developers | 8 | 1–2 weeks |
| Short follow-up interview, same session | Q5, Q6 and motivations | Same 8 | – | – |
| Cloudflare Web Analytics, already on the site | Context: top entry pages, homepage share, devices | All traffic | – | Ongoing |

Not doing:
- **A/B tests:** traffic is too low for statistical significance.
- **On-site surveys:** they would need a backend endpoint (a Worker cost) and a consent UI.
- **Diary studies:** overkill for a free tool site.

## Participants
- **Developers (5):** at least 2 who already use jsonformatter.org, codebeautify or it-tools, and at least 1 who works with sensitive data (fintech or health).
- **Everyday users (3):** have needed to merge or compress a PDF, or resize an image, in the last month.
- **First-time vs returning:** all 8 are first-time. For Q6, add 2–3 returning users recruited from the GitHub repo or the feedback page, if any exist.
- **Recruiting:** dev.to, r/webdev ("15-minute test, free tool site"), friends of friends for the everyday users. No incentive, or a ₹500 / $10 voucher.

## Usability test tasks (desktop for 5, mobile for 3)
Start each session on `/`, with no hints.
1. "You were sent this link. What is this site? What would you use it for?" (Q1)
2. "You have this JSON from an API; make it readable." Hand them a snippet. Watch whether they use the paste box. (Q2, Q3)
3. "Convert this CSV to SQL INSERT statements." (Q2)
4. "Make this PDF smaller so you can email it." Use a sample file, not their own. (Q2, Q4)
5. "Find a tool to check how many days are left until a date." (Q2, Q4: a calculator in the everyday section)
6. "Suppose you'll use the JSON formatter every day. Make it quicker to reach next time." (Q6: do they find Pin?)
7. "Would you paste a production API response with customer data here? Why or why not? How would you check?" (Q5)

For each task, measure:
- success or failure;
- time on task;
- the first click;
- the path taken (paste box, filter, nav or scroll);
- a confidence score from 1 to 5.

## Interview guide (fits into a 45-minute session)
1. **Warm-up (5 min).** Role and work. "What online tools did you use last week?"
2. **Context (10 min).** "Walk me through the last time you formatted or converted something online." Which site, why that one, and anything that annoyed them. Have they ever worried about pasting data online?
3. **Tasks (20 min).** The usability tasks above. Probe after each: "What did you expect would happen?" and "What made you click there?"
4. **Reaction (5 min).** Show the Developer/Everyday labels and the privacy badge explicitly. "What does this tell you? Do you believe it?"
5. **Wrap-up (5 min).** "If you could change one thing on this page, what would it be? Would you come back, and how would you find it again: bookmark, search or history?"

Probes to keep ready:
- "Say more about that."
- "What would you do next?"
- "Where would you expect it to be?"

Don't explain features until a task is over.

## Analysis
- **Affinity map:** sort observations into findability, trust/privacy, paste box, layout and density, and return use.
- **Task matrix:** each participant against each task, coloured by success. Note the first click and time for each cell.
- **Jobs to be done:** for each participant, write "When I ___, I want ___, so I can ___". This checks whether the homepage, a tool page or search is the real front door.
- **Impact/effort matrix:** rank the fixes it produces.

## Decisions this research feeds
- Whether to keep, shrink or move the paste box above the fold.
- Whether to keep the Developer/Everyday split, or replace it with search-first.
- How much of the catalogue the homepage shows (it currently has about 3,680 DOM nodes, which the audit flags as an INP risk).
- Where the Pin control sits, and how it is introduced.
- What privacy proof to show: the badge, a "check it yourself" guide, or an offline demo.

## Timeline
| Week | Work |
|---|---|
| 1 | Set up and launch the 5-second and first-click test; recruit 8 participants; pilot the session with 1 person. |
| 2 | Run 8 sessions of 45 minutes each and log notes the same day. |
| 3 | Synthesize: affinity map, task matrix and a top-5 list of fixes. Write a one-page readout with key quotes. |

## Deliverables
- This plan.
- A filled task matrix and session notes (`docs/research/sessions/`).
- A synthesis readout: themes, insights, and recommendations with evidence.
- A highlight list: 8–12 verbatim quotes, each tied to a finding.
