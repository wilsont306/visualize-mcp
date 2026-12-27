# Handoff for T3 Code

For an agent that runs in T3 Code on the owner's own computer. [`HANDOFF.md`](HANDOFF.md) is the handoff: what is live, how the parts hang together, how to test and release, what was never tried and what is open. Here is only what is different on that computer.

## What only that computer can do

- **Publish.** npm and the GitHub releases need the owner's logins, which a cloud session doesn't have. "Release" in `HANDOFF.md` has the steps. Ask the owner before each of them: it is public, and hard to undo.
- **Try a lesson in Claude.** All tests ran in a stand-in chat. Add the hosted address to claude.ai as a connector, or open the bundle in Claude Desktop. Ask for a lesson, and go through it on the computer and on a phone. Then change "Never tried" in `HANDOFF.md`: what worked where, and what didn't.

## Start

`main` holds 0.5.0. What becomes 0.6.0 is on `claude/release-next` until it is merged. In the owner's clone:

```bash
git fetch
git checkout claude/release-next
npm install
npm install -g playwright
npx playwright install chromium
npm test
```

T3 Code can give each piece of work a worktree of its own.

## On Windows

- PowerShell 5 has no `&&`: run each command on its own line.
- It takes `--` only in quotes: `claude mcp add --scope user --transport stdio learn "--" npx -y visualize-mcp`.
- To save the pictures of a page test, name a folder first: `$env:SHOTS = "C:\shots"`. Then run the test.
