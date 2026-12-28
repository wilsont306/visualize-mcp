# Handoff: what comes after 0.8.0

For whoever takes this over, a person or an agent such as T3 Code, Codex or a new Claude session. As of 28 December 2026, 07:10 UTC. [`HANDOFF.md`](HANDOFF.md) has how the project hangs together, how to test and how to release. This file has only what is being worked on now.

## Where things stand

| What | State |
|---|---|
| 0.8.0 | Out everywhere: `main`, npm, the GitHub release, the hosted server, the website |
| Small fixes for the 3D eye, the can and the VS Code button | Done and tested on `claude/after-080`. Not merged |
| A page for each lesson at an address of its own | Being built on `claude/lesson-links`. Unfinished work is saved now and then on `claude/unfinished-lesson-links` |
| Accounts, with lessons saved in a Neon database | Planned, see below. Not started |

Nothing of this is live. Merging into `main`, the hosted server, the website, npm and releases each need the owner's yes first.

## Why lessons need an address

Some chats don't show the lesson. In the Code tab of the Claude app on an iPhone the hosted server built a lesson, but nothing of it was seen. Claude said it was open, asked a question from it, and at last built a poorer page by hand. The hosted server gives Claude no link and no file to hand over. The server on one's own computer does: it writes each lesson as a file.

## What to build

1. Every lesson from the hosted server gets an address, `/l/<random id>`, and Claude always gives it to the student.
2. Lessons are private. To open one, the student signs in to an account. The first account that opens a lesson owns it. Anyone else who has the address sees that it belongs to another account.
3. Accounts and lessons are kept in a Neon Postgres database. The owner chose Neon.
4. Learning in a chat works without an account, as now. Only opening a lesson by its address and keeping it needs one.
5. Claude no longer says that a lesson is open, since it can't know. It doesn't build a lesson again as a page of its own. It doesn't ask in the chat what the lesson is about to ask.

### How it is meant to work

- `teach` puts a finished lesson in the KV namespace for 24 hours under a random id of at least 128 bits. It does not wait for the database, so a slow or missing database never stops a lesson.
- The page at `/l/<id>` asks the student to sign in if they are not. Then it moves the lesson into the database under their account, in one insert that only the first account can win. A copy that is never opened is gone after 24 hours.
- A page "My lessons" lists them. The student can delete a lesson, sign out, and delete the account with everything in it.
- No passwords: the free plan gives a request 10 ms of processor time, too little to hash one safely. The way to sign in is being looked into (a code by email through Neon's own sign-in, or Google).
- Kept about a person: the email address, the lessons, and when a session ends. A short privacy page says so in plain words.
- The database address is a secret of the Worker, `DATABASE_URL`. It is never written into code, a chat, a log or a file.

### Before it goes live

Tests with one account trying to open another's lesson, a review for safety and one as a student on a phone, the README and `HANDOFF.md` saying truly what is kept, and the owner's yes.

## What only the owner can do

1. Make a Neon account and a project at [neon.com](https://neon.com). The free plan is enough to start.
2. In Cloudflare, open the Worker `learn-mcp`, then its settings, then variables and secrets. Add a secret named `DATABASE_URL` and paste the connection string from Neon.

The code has to be finished first, so there is no hurry with either.

## Deploying from a machine that can't upload assets

A cloud session with a key store in between gets 401 when `wrangler deploy` uploads the 3D model files. 0.8.0 went out another way: the 22 files from `worker/assets/models` lie in the KV namespace as `model:0.8.0:<name>`, and [`scripts/deploy-without-assets/entry.js`](../scripts/deploy-without-assets/entry.js) hands them to the Worker, which is otherwise the one in the repository. For another release change `RELEASE` in it, run `npm run build:worker`, put the files into KV under the new name, then run `npx wrangler deploy --config scripts/deploy-without-assets/wrangler.toml`. From a computer where `npx wrangler login` was run, `npm run deploy:worker` does it all and none of this is needed.

## Going on from here

```bash
git clone https://github.com/wilsont306/visualize-mcp
cd visualize-mcp
npm install
git checkout claude/lesson-links
npm test
```

Then read `HANDOFF.md` and this file, and go on with the first row above that is not done.
