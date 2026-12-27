# Marketing plan and business model

Written on 18 December 2026 for `visualize-mcp` ("learn") 0.2.0, MIT. What it says about learn itself was brought up to date on 25 December 2026, for 0.6.0. **Prices, rules, laws, studies and other people's products are as of 18 December 2026**, with links to where they came from; they have not been checked since. Where a source was a third-party summary, or the sources disagreed, the text says so. Numbers marked **hypothesis** are guesses to test, not facts.

A gap to know about: the Cloudflare pricing pages couldn't be opened directly from the research environment. The Cloudflare figures come from search snippets of those pages, so check them on [the Workers pricing page](https://developers.cloudflare.com/workers/platform/pricing/) before relying on them.

---

## 1. Positioning

### One-line pitch

**"Ask your AI to teach you anything. It researches first, then builds you a real lesson right in the chat: diagrams, a 3D model, algorithms that actually run, quizzes, and a check of your own video against a pro's."**

A shorter version for directory listings: *"Research-first interactive lessons inside your AI chat."*

### Who it's for first

**Beachhead 1: self-taught programmers and developers learning CS fundamentals.** This should be the primary audience, for four reasons.
- They already use MCP hosts. The fastest install path (`claude mcp add ... npx -y visualize-mcp`) is a one-liner for Claude Code users, and VS Code with GitHub Copilot is listed as an MCP Apps host ([MCP Apps docs](https://modelcontextprotocol.io/docs/extensions/apps)).
- The strongest computed features suit them: the sorting engine that actually runs, Python run in the browser with predict/run/modify/make tasks (based on PRIMM, [Sentance, Waite & Kallia 2019](https://doi.org/10.1080/08993408.2019.1608781)), and practice that never runs out.
- They're adults. That avoids the age problem in section 6.
- They hang out where launches happen: Hacker News, dev.to and r/learnprogramming.

**Beachhead 2: hobby skill learners with "flow toys" (balisong trainers, yo-yo, cardistry, pen spinning).** This is the secondary audience, chosen for reach rather than revenue.
- The 3D rig plus the pro-versus-you footage comparison is a visual no competitor has. It makes short-form video that people stop scrolling for.
- These communities are tight and share tutorials heavily.
- Caveats: the audience is small, willingness to pay is unknown, and balisongs raise safety and legal issues (section 6). Market it with **trainers** (blunt blades) only.

**Not first: school students.** Claude's consumer terms require users to be 18+ ([Anthropic Consumer Terms](https://www.anthropic.com/legal/archive/99fb8cc5-8a81-4f86-bd11-16ac3503419c)). Targeting under-13s also brings in the amended COPPA Rule, which had a general compliance date of April 22, 2026 ([Federal Register](https://www.federalregister.gov/documents/2025/04/22/2025-05904/childrens-online-privacy-protection-rule)). University students (18+) are fine as a later, third audience.

### The landscape, honestly

| Product | What it does | Price (see notes) | How "learn" differs |
|---|---|---|---|
| ChatGPT Study Mode | Socratic tutoring inside ChatGPT, free for logged-in users since July 2025 ([TechCrunch](https://techcrunch.com/2025/07/29/openai-launches-study-mode-in-chatgpt)) | Free | Study Mode is a conversation style. "learn" adds research gating, cited sources, computed animations, runnable code and footage tracking |
| Claude learning modes | Socratic "Learning" style ([Tom's Guide](https://www.tomsguide.com/ai/claudes-new-learning-modes-take-on-chatgpts-study-mode-heres-what-they-do)) | Included in Claude plans | Same as above. They complement each other: "learn" runs inside Claude |
| NotebookLM | Study aids grounded in sources you upload | Free tier, plus a paid Plus via Google's AI plans ([TechCrunch](https://techcrunch.com/?p=2963132)); current price not confirmed | NotebookLM grounds on *your* uploads. "learn" can start from your notes too and checks them on the web, finds sources itself when you have none, builds interactive lessons, and covers physical skills |
| Khanmigo | AI tutor on Khan Academy's content | $4/month or $44/year for learners, US only ([Toolradar](https://toolradar.com/tools/khanmigo/pricing), third-party) | Khanmigo is a curated K-12 curriculum. "learn" covers any topic, for adults, inside the chat they already use |
| Brilliant | Interactive STEM courses | About $150/year or $25/month, varies by country ([Coddy comparison](https://coddy.tech/vs/brilliant-pricing), third-party) | Brilliant is hand-made, polished and fixed in scope. "learn" covers any topic on demand but is less polished |
| StudyFetch / Turbo AI (TurboLearn) | Turns your notes and lectures into flashcards and quizzes | Around $20/month on their App Store listings ([zemith](https://www.zemith.com/en/learn/studyfetch-pricing), [courseplatformsreview](https://www.courseplatformsreview.com/blog/turbolearn-ai-pricing/)); sources conflict | They turn material into study aids. "learn" turns it into a lesson, checked on the web, and also teaches new topics and skills from researched sources |
| Duolingo | Gamified languages | Super about $84/year, but tested per user ([dealnews](https://www.dealnews.com/features/duolingo/cost)) | Different niche. Duolingo's streaks and spacing are the model for the paid tier |
| Excalidraw MCP App | Hand-drawn diagrams inside Claude ([Claude connector page](https://claude.com/connectors/excalidraw-app-demo)) | Free, MIT | Diagrams only. "learn" is a full lesson with checking |

**Real differentiators:**
1. **Research-first, enforced by the server.** Lessons are refused without 3+ cited sources from 2+ sites (for a lesson on the learner's own notes, those and 2+ web pages), and practice that copies a source's exercise is refused. No competitor above *enforces* citations.
2. **Computed, not imagined.** Sorting runs, Python output and footage comparison (MediaPipe plus dynamic time warping) are computed. A model can't make them up.
3. **On-device video comparison** for physical skills. Clips never leave the device.
4. **No new app and no AI bill.** It runs inside a chat the learner already pays for, on the learner's own model.
5. **Open source and self-hostable.**

**Real weaknesses:**
- It needs an MCP-capable host and some setup.
- Lesson quality depends on the user's model and its web search.
- How a student did isn't kept between lessons, only the research, for 30 days. So there's no spaced repetition. [Dunlosky et al. 2013](https://pubmed.ncbi.nlm.nih.gov/26173288/) rate spacing among the highest-utility techniques.
- Chat hosts can build similar features natively.

**The evidence to cite in marketing:** unguarded GPT-4 access left high-school students doing worse once it was taken away, while a tutor with guardrails largely avoided the harm ([Bastani et al., PNAS 2025](https://knowledge.wharton.upenn.edu/article/without-guardrails-generative-ai-can-harm-education/)). A carefully designed AI tutor beat in-class active learning in a Harvard physics RCT ([Kestin et al., Sci Reports 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12179260/)). Say that design is what made the difference in both studies. Don't claim "learn" has been shown to work: it hasn't been studied.

---

## 2. Business model options

| Option | Pros | Cons | Rough revenue potential | Costs |
|---|---|---|---|---|
| **A. Pure open source + sponsorships** | Nothing to build. Keeps trust. GitHub Sponsors takes 0% from personal accounts ([GitHub docs](https://docs.github.com/en/billing/concepts/third-party-payments/github-sponsors)) | Most maintainers earn little or nothing. 60% of those surveyed are unpaid ([Tidelift via The Register](https://www.theregister.com/2024/09/18/open_source_maintainers_underpaid/)) | Low: realistically tens to a few hundred dollars a month (**hypothesis**) | Hosting the free connector, about $0 to $5/month |
| **B. Open core: free OSS + paid hosted tier** (saved progress, spaced repetition across sessions, lesson library and sharing) | Charges for what genuinely costs money and effort (accounts, storage, sync) and can't be done locally without setup. Spacing is evidence-backed. The core stays MIT | Needs accounts (OAuth), billing, a privacy policy and support. It must not cripple the free version | Medium. Example only: 300 subscribers × $5 ≈ $1,500/month (**hypothesis**, not a forecast) | Cloudflare $5/month plus usage, a domain, Stripe fees, and your time |
| **C. Paid lesson packs / creator marketplace** | Creators (yo-yo or cardistry teachers, CS instructors) could sell curated packs. Revenue share | Needs a library and an audience first. Copyright and quality review. Marketplace dynamics are hard as a solo developer | Unknown until there's traffic. Later stage | Moderation, payouts, tax handling |
| **D. Schools / teams licence** | Larger contracts. Bootcamps and university courses fit | Long sales cycles. Claude's 18+ terms rule out K-12 on consumer accounts. Needs admin, SSO and data-processing agreements. Khanmigo for districts is cheap (sources disagree: $15–35 per student per year, [Toolradar](https://toolradar.com/tools/khanmigo/pricing)) | Potentially high per deal, but slow | Sales time and compliance |
| **E. Affiliate links to skill-gear shops** | Natural fit ("get a trainer"). No product to build | Small volume. Affiliate links inside lessons could look like the research is biased and may conflict with directory policies (the Claude submission requires a financial-transactions acknowledgement, [submission docs](https://claude.com/docs/connectors/building/submission)) | Low (**hypothesis**) | Little, but it costs trust if done inside lessons |

### Recommendation: A now, then B, with C and D as later options

**Stage 0, now to week 6: pure open source plus sponsorships, focused on distribution.** Turn on GitHub Sponsors and run the launch in section 4. Add a "want saved progress? join the list" link to collect intent; this tests willingness to pay before anything is built.

**Stage 1, roughly months 2–4: free hosted connector with optional accounts.** Build this only if the waitlist and usage justify it. Suggested gate (**hypothesis**, set your own): about 300 waitlist sign-ups, or 1,000+ lessons a month on the hosted connector. It adds sign-in (OAuth, which the Claude directory expects where auth is needed, [support article](https://support.claude.com/en/articles/12922490)) and saved progress, free during a beta.

**Stage 2, roughly months 4–8: "Pro" subscription.** Spaced review across sessions (missed items come back on a schedule, as a "Review due" lesson), a personal library of past lessons, shareable lesson links, and progress history. Gate: 20 or more of the beta users say they'd pay (**hypothesis**).

**Stage 3, later: packs and teams.** Shareable links become a library. Curated packs from invited creators come before any open marketplace. A team plan is for bootcamps and university courses (18+).

**Features each paid tier needs that don't exist yet:**

| Feature | Needed for | Status |
|---|---|---|
| User accounts / OAuth on the hosted server | Pro, Teams | Not built. The hosted server deliberately has no sign-in |
| Per-user storage of attempts and missed items (KV or D1) | Pro | Not built. Today only research briefs are kept, for 30 days |
| Spaced-repetition scheduler and a "review due" tool/prompt | Pro | Not built. In-lesson review of missed items exists |
| Lesson library, saved lessons, shareable links | Pro, Packs | Not built. Lessons exist only in the chat (and as local files) |
| Billing (Stripe), entitlements, receipts | Pro | Not built |
| Privacy policy, terms, data export and deletion | Pro | Not written |
| Creator tools: publishing, licence checks, revenue share | Packs | Not built |
| Team admin, seat management, class progress view | Teams | Not built |
| Aggregate usage counters (no personal data) | All stages, for measurement | Not built |

---

## 3. Pricing hypothesis

- **Free forever:** local npx/.mcpb, plus the hosted connector, every lesson type, and in-session review. The core must stay complete. It is the marketing.
- **Pro: $5/month or $40/year (hypothesis).** The reasoning:
  - The learner already pays for a chat model (often around $20/month), so "learn" is an add-on, not a replacement. It should cost a fraction of that.
  - It sits between Khanmigo ($4/month, $44/year) and the study-aid apps (around $20/month) and Brilliant (about $150/year). Charging more than Khanmigo is hard to justify for a solo product without a curriculum. Charging far less than the study apps leaves room to raise prices later.
  - Marginal cost per user is close to zero (section 5), so the price is about perceived value, not cost recovery.
  - Test it: show $5 to some waitlist visitors and $8 to others (a "fake door" or pre-order), and ask what they'd pay in user interviews.
- **Lesson packs:** $5–15 one-off, with a 70/30 split in the creator's favour (**hypothesis**, check against creators' expectations).
- **Teams:** per seat, roughly $3–6 per learner per month for bootcamps (**hypothesis**). Quote annual contracts. Don't publish until there's a pilot.

---

## 4. Go-to-market

### Channels

| Channel | What to do | Notes |
|---|---|---|
| **MCP Registry** | Add `mcpName` to `package.json` (it's missing today), create `server.json` with `mcp-publisher init`, log in with GitHub, then publish | The registry only hosts metadata and checks that the npm package references the name ([quickstart](https://modelcontextprotocol.io/registry/quickstart)). A GitHub Action can automate it ([guide](https://modelcontextprotocol.io/registry/github-actions.md)) |
| **Claude connectors directory** | Submit the hosted URL through the directory submission flow | Needs a paid Claude plan. Test every tool with MCP Inspector and as a custom connector first. Seven policy acknowledgements. Listings start as "community" ([submission](https://claude.com/docs/connectors/building/submission), [review criteria](https://claude.com/docs/connectors/building/review-criteria), [directory](https://claude.com/docs/connectors/directory)). Check whether a server with no auth is accepted |
| **ChatGPT directory** | Submit after testing MCP Apps rendering in ChatGPT | Submissions opened December 2025 ([OpenAI](https://openai.com/index/developers-can-now-submit-apps-to-chatgpt/)). Forum reports describe reviews taking weeks (anecdotal) ([forum](https://community.openai.com/c/chatgpt-apps-sdk/42)) |
| **npm** | Good keywords (`mcp`, `mcp-app`, `learning`, `tutor`, `education`), README synced | Already published |
| **GitHub README** | Top of page: a 10-second GIF of a lesson being built, three install buttons (hosted URL, .mcpb, npx), a "works in" host table | First impression for HN and Reddit traffic |
| **Hacker News (Show HN)** | "Show HN: An MCP server that researches before it teaches (lessons in your chat)". Post a demo link people can try without signing up | Lead with the research gate and the computed engines. HN cares about mechanism |
| **Reddit** | r/learnprogramming, r/learnpython, r/ClaudeAI, r/mcp; for skills r/balisong (trainer content), r/Throwers (yo-yo), r/cardistry, r/penspinning | Read each subreddit's self-promotion rules first. Post a useful lesson, not an ad |
| **YouTube Shorts / TikTok / Reels** | 30–60 second screen recordings of a lesson being built live | Skill-toy content travels best |
| **dev.to / blog** | "How I made an AI refuse to teach without sources", and "Comparing your hand movements to a pro's with MediaPipe and DTW, on-device" | Technical write-ups get backlinks |

### Demo ideas

1. **"Teach me quicksort"**: research shows up, then the bars animate while the learner predicts where each pivot lands. End on "every frame here was computed, not drawn by the AI."
2. **"Watch it refuse"**: ask for a lesson with no research and the server says no, then it researches. This shows the trust angle in 15 seconds.
3. **Balisong Y2K rollover (trainer)**: the 3D rig at ¼ speed, then a side-by-side of a learner's clip and a pro's with the moments where angles differ most highlighted.
4. **"Python lists in 5 minutes"**: predict the output, run it, modify it.
5. **Side by side**: a plain chat answer versus the same question with "learn". The difference is visible immediately.

### 6-week launch plan

| Week | Work |
|---|---|
| 1 | Fix the basics: `mcpName` + `server.json`, publish to the MCP Registry. Deploy the hosted Worker on its own domain. Add aggregate counters. Rewrite the README top. Test in Claude Desktop, claude.ai, Claude Code, VS Code and ChatGPT, and publish what works |
| 2 | Record demos 1–3. Write the dev.to post. Add a waitlist form to the website (`site/`: it is live, with the hosted URL and one-click install). Turn on GitHub Sponsors |
| 3 | Soft launch: r/ClaudeAI, r/mcp, dev.to. Fix the top 5 issues people hit. Submit to the Claude connectors directory |
| 4 | **Show HN** (weekday morning US time). Same week: r/learnprogramming and r/learnpython posts showing a real lesson. Answer everything |
| 5 | Skill-toy push: balisong-trainer, yo-yo and cardistry short videos, posted to the subreddits and TikTok/Shorts. Submit to the ChatGPT directory |
| 6 | Review the numbers. Interview 5–10 users. Decide on Stage 1 using the gates above. Write a public "what's next" issue |

### What to measure

The hosted server keeps nothing about people by design: only research, under random ids, for 30 days. With a lesson on a student's own notes, that research holds in short what the notes teach and their questions; the model is told to leave out names and anything private, which the server can't check. Keep it that way: count **events in aggregate** (for example with Workers Analytics Engine or simple KV counters) and don't track individuals. For local installs, use npm download counts. Add no telemetry unless it's opt-in.

| Metric | Definition | How, without tracking people |
|---|---|---|
| Reach | npm weekly downloads, GitHub stars, site visits, directory installs | npm API, GitHub, site analytics without cookies |
| Research quality | `save_research` accepted / attempted | Server counters (refusals are already computed) |
| **Activation** | First lesson built: a `teach` call succeeds | Daily count of successful `teach` calls; ratio to `save_research` |
| Engagement | Practice sets per lesson; quiz/practice answers sent back | Counters on `practice` calls |
| **Retention** | Second lesson within 7 days | Only measurable once accounts exist (Stage 1). Before then, use opt-in surveys and the share of research ids reused for `practice` on later days |
| Intent to pay | Waitlist sign-ups; pre-orders at each price | Waitlist form |
| Quality | Reported lesson errors per 100 lessons | A GitHub issue template: "lesson got something wrong" |

---

## 5. Costs and unit economics of the hosted tier

**Cloudflare** (check these figures, see the note at the top):
- The Workers Paid plan has a $5/month minimum that covers Workers, KV and Durable Objects usage ([search snippet of the Workers pricing page](https://developers.cloudflare.com/workers/platform/pricing/)).
- KV on Paid includes 10M reads/month (then $0.50 per million) and 1M writes/month (then $5.00 per million) ([KV pricing](https://developers.cloudflare.com/kv/platform/pricing)).
- The free tier is much smaller: KV reads are listed at 100,000/day ([Cloudflare rates](https://www.cloudflare.com/rates/)).
- The free plan gives a request 10 ms of processor time, and a lesson can go over it. The README says where to see the time ("Host it on Cloudflare").
- Check the free-tier **KV write** limit. Each `save_research` is one write, so the daily write cap, not CPU, may be the first free-tier limit hit.

**Per lesson (estimate from the code path, not measured):** one KV write (research), one or two reads (`teach`, `practice`), and perhaps 5–10 HTTP requests (initialize, list tools, resource read, tool calls). On the paid plan's included amounts, that's on the order of hundreds of thousands to a million lessons a month before any overage. **Measure the real request count per lesson in week 1.**

**Fixed costs (estimates):** domain about $10–15/year (registrar prices vary). Cloudflare $0 (free) or $5/month. Email and waitlist tools can be free tiers. A Pro tier adds Stripe fees per transaction (check [Stripe pricing](https://stripe.com/pricing)) and storage for per-user progress, which is small (KB per user).

**Unit economics:** the AI, by far the biggest cost for StudyFetch-style apps, is paid by the learner's own chat subscription. So the hosted marginal cost per active user is likely well under $0.10/month (**hypothesis**). At $5/month the gross margin after payment fees would be high. The real cost is your time: support, moderation and keeping up with host changes.

**Host-support risk:**
- MCP Apps became the first official MCP extension in January 2026 ([MCP blog](https://blog.modelcontextprotocol.io/posts/2026-01-26-mcp-apps/)).
- The docs list Claude, Claude Desktop, VS Code GitHub Copilot, Goose, Postman and MCPJam as hosts ([MCP Apps docs](https://modelcontextprotocol.io/docs/extensions/apps)). ChatGPT support followed in February 2026 per a developer write-up ([dev.to](https://dev.to/abewheeler/sunpeak-is-all-in-on-mcp-apps-2lg8), secondary).
- Multiple hosts lower the risk that one company drops support. The rest is still yours to manage: hosts can change sandbox and CSP rules (footage tracking depends on loading MediaPipe from two CDNs), change directory policies, or ship native lesson features.
- Mitigations: keep the standalone-HTML fallback for local runs; consider self-hosting the MediaPipe assets on your own domain; run `npm run test:host` against new ext-apps releases; and keep a compatibility table in the README.

---

## 6. Risks and mitigations

| Risk | Mitigation |
|---|---|
| **Host support changes** (MCP Apps removed, CSP tightened, directory delisting) | Support several hosts. Keep a standalone-page fallback. Pin and test ext-apps versions. Keep the core useful as plain text if UI is unavailable |
| **A host ships native features** (study modes, native interactive artifacts) | Stay ahead on what hosts are unlikely to build: an enforced research gate, computed engines, on-device footage comparison, and openness. Stay a complement ("works inside Claude"), not a competitor |
| **AI accuracy** (wrong facts, wrong rig keyframes) | The research gate already requires citations. The recap says that the lesson was written by the AI from its sources, and to ask if something looks wrong (already done). Add a "report an error" link. Label rigs as illustrations. Encourage the "explain it in your own words" recap |
| **Copyright of sources** | Lessons link to sources and don't reproduce them. The copy check refuses copied exercises. Pro footage is linked, never hosted, and learners load clips locally. For paid packs, require original content plus a licence attestation from creators, and add a takedown contact. This isn't legal advice: get a lawyer's review before selling packs |
| **Safety for physical skills** (balisong cuts, local knife laws, yo-yo injuries) | Skill briefs already require cited safety advice. Make "use a trainer (no sharp edge)" a default safety step for blade topics. Market only with trainers. Add a line saying knife laws vary by place and the learner is responsible. Avoid demos that glamorise live blades |
| **Children / COPPA** if targeting students | Don't target under-18s while Claude's consumer terms require 18+ ([terms](https://www.anthropic.com/legal/archive/99fb8cc5-8a81-4f86-bd11-16ac3503419c)). The hosted server asks for no personal data and has no sign-in. A lesson on a student's own notes keeps what they teach, in short, for 30 days, and only the model's instructions keep names and private things out of it. Collect no more than that for the free tier. Any accounts feature needs an age gate, and children's data needs COPPA review ([amended rule](https://www.federalregister.gov/documents/2025/04/22/2025-05904/childrens-online-privacy-protection-rule)) |
| **Trademark** | Don't use "Claude" or "Anthropic" in the product name, domain, logo or package name. Saying "works with Claude" in plain text is the accepted pattern ([summary of Anthropic's guidance](https://claudeissues.com/issue/24600-docs-branding-guidelines-should-address-third-party-projects-that-wrap-claude-co), secondary; the official guidelines are linked from [anthropic.com/legal](https://anthropic.com/legal)). Anthropic has pushed a project to rename over a Claude-like name ([trademark blog](https://secureyourtrademark.com/blog/anthropic-forces-clawdbot-to-rebrand-as-moltbot/), secondary). Also note that "learn" is generic: it's hard to search for and to protect. Consider a distinctive brand name before the launch |
| **Abuse of the open hosted URL** (scripted spam filling KV) | Rate-limit per IP at the Worker. Cap brief size (the limits exist). Keep the 30-day expiry |
| **Solo-maintainer burnout** | Keep the free core small. Say no to features outside the beachheads. Use issue templates |

---

## 7. Next 10 actions, in order

1. **Choose the public name and domain.** Something distinctive, without "Claude". Buy the domain and point the Worker at it.
2. **Publish to the MCP Registry:** add `mcpName` to `package.json`, run `mcp-publisher init`, `login github` and `publish`. Add the GitHub Action so each release republishes.
3. **Harden the hosted Worker:** per-IP rate limits and aggregate event counters (`save_research` attempts and accepts, `teach` successes, `practice` calls). Measure requests and KV operations per lesson. Check the free-tier KV write limit and decide on Free or the $5 plan.
4. **Test every host** (claude.ai web and mobile, Claude Desktop, Claude Code, VS Code Copilot, ChatGPT) and put a "works in" table in the README.
5. **Add a GIF to the README top, and a waitlist form to the website** for saved progress and spaced review. Both already give the hosted URL, the .mcpb and npx.
6. **Tighten skill safety:** default trainer guidance for blade topics, a note on local laws, and check the balisong example against it.
7. **Record demos 1–3** (quicksort, "watch it refuse", balisong trainer) and write the dev.to post.
8. **Submit to the Claude connectors directory** after an MCP Inspector pass. Turn on GitHub Sponsors.
9. **Launch:** soft launch (r/ClaudeAI, r/mcp), then Show HN, then r/learnprogramming and r/learnpython, then the skill-toy subreddits and short videos, following the 6-week plan. Submit to the ChatGPT directory.
10. **At week 6:** interview 5–10 users, test the $5 versus $8 pre-order, and decide Stage 1 against the gates. If it's a go, write the spec for accounts (OAuth), per-user progress storage and the spaced-review tool.
