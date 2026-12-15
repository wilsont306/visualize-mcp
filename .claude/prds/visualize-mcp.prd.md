# Visualize MCP

## Problem
Learners using their own Claude get text answers, or a one-off generated visual of uneven quality and unchecked physics. Good 3D learning demos exist (Every Joule) but each is a hand-directed showpiece, not something anyone can run for their own topic.

## Evidence
- Every Joule and the Perplexity Computer physics textbook drew attention as demos, which shows interest in the format.
- No reusable Skill or MCP that does this was found in a prior-art search (2026-12-14).
- Assumption — that learners want this from their own Claude needs validation via prototype.

## Users
- **Primary**: a student learning introductory mechanics who already uses Claude and asks it to explain a topic.
- **Not for**: teachers building full courses, or subjects outside mechanics (v1).

## Hypothesis
We believe **a tool that returns a verified, interactive 3D simulation for a mechanics topic** will **make the concept clearer than a text answer or a free-form generated visual** for **students using their own Claude**.
We'll know we're right when **the tool's scene beats a cold "show me a 3D visual of X" prompt in a side-by-side on all five topics**.

## Success Metrics
| Metric | Target | How measured |
|---|---|---|
| Topics with a working scene | 5 of 5 | Open each, screenshot |
| Physics correctness | Each simulation matches its closed-form answer | Automated checks |
| Beats cold Claude output | 5 of 5, owner's judgment | Side-by-side comparison |
| Setup | One install step | Fresh install test |

## Scope
**MVP** — one tool that takes a mechanics topic and parameters and returns an interactive 3D scene for: collision, projectile, pendulum, orbit, spring. Physics comes from equations in code; the model supplies only parameters.

**Out of scope**
- Other subjects — prove the format on one first.
- Saved book, progress tracking — only worth it if the scenes are good.
- Cheat sheets and 2D diagrams — second tool, later.
- Accounts, hosting, payments — nothing to host yet.
- Free-form generated scenes — this is where correctness drops.

## Delivery Milestones
| # | Milestone | Outcome | Status | Plan |
|---|---|---|---|---|
| 1 | Five verified scenes | Asking Claude about any of the five topics shows an interactive 3D scene | pending | — |
| 2 | Side-by-side test | Decision: continue, change approach, or stop | pending | — |
| 3 | More subjects and saved lessons | Only if milestone 2 says continue | pending | — |

## Open Questions
- [ ] Which chat apps render the scene inline today, and what is the fallback where they don't?
- [ ] Do fixed templates beat free-form Claude output? (milestone 2 answers this)
- [ ] How does the model pick a template when the topic is phrased loosely ("why do pool balls bounce")?

## Risks
| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Model labs ship this natively | High | High | Compete on verified physics and consistency, not novelty |
| Templates feel rigid next to free-form output | Medium | High | Milestone 2 side-by-side before investing further |
| Inline rendering unsupported in the user's app | Medium | Medium | Fall back to a file the user opens |

---
*Status: DRAFT — requirements only. Implementation planning pending via /plan.*
