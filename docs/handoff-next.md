# Handoff: what comes after 0.8.0

For whoever takes this over, a person or an agent such as T3 Code, Codex or a new Claude session. As of 28 December 2026, 11:50 UTC. [`HANDOFF.md`](HANDOFF.md) has how the project hangs together, how to test and how to release. This file has only what is being worked on now.

## Where things stand

| What | State |
|---|---|
| 0.8.0 | Out everywhere: `main`, npm, the GitHub release, the hosted server, the website |
| 0.9.0: a link for each lesson, accounts with lessons kept in Neon, and clearer names on two 3D pictures | Ready on `claude/next-090`, with its release note in `docs/releases/0.9.0.md`. Two reviews, a repair and a last check are done. On the joined version (`626f235a`) every test passes: `npm test` 1084, `test:host` 921, `test:worker` 12, `test:python` 25, the website's check 134. It waits for the owner's yes |
| Neon, Google and the three secrets | For the owner to set up, by `docs/accounts.md` on `claude/next-090`. Not done yet |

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
- Sign in with Google, done by hand in the Worker with its OpenID Connect code flow (PKCE, state, nonce). No passwords: the free plan gives a request 10 ms of processor time, too little to hash one safely. Codes by email need a domain of one's own, which there isn't yet: Neon's shared mail address is meant for development only.
- A lesson's page is served with a `sandbox` policy without `allow-same-origin`, so code in a lesson can't use the student's session.
- Kept about a person: the number Google gives for the account (`sub`), the lessons, and when a session ends. No name, no email address. A short privacy page says so in plain words.
- Tables in Postgres over `@neondatabase/serverless` by HTTP, lessons as `text`, a role for the app that can do only what it needs. Some errors of that driver hold the whole connection string with its password, so they are never logged as they are.
- Three secrets of the Worker: `DATABASE_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`. They are never written into code, a chat, a log or a file. While one is missing, the server works as 0.8.0 does.

### Found on the way

Claude Code reads only the data of a tool's reply, not its text. What Claude has to know there stands in the data too, as the link does now. `teach`'s other remarks and the words after `save_research` still stand only in the text.

The words Claude gets with a lesson were tried on four fresh Claudes that played such chats. They gave the link, didn't say the lesson was open, and asked how it went. One built a page of its own, when the student asked for it. No real app was in that trial.

### Before it goes live

1. The owner's yes.
2. The table at the top of `HANDOFF.md`, then one pull request from `claude/next-090` into `main`, put in as one commit.
3. The hosted server (see below), npm, the GitHub release. The website only has a small fix, for the name in its VS Code button.
4. With the three secrets set, step 4 of `docs/accounts.md` on a computer and on an iPhone. Signing in was only tried with stand-ins for Google and Neon, and only in Chromium. Look first at whether Google takes the `workers.dev` address, whether its page opens from a link in the Claude app, and whether the lesson opens after signing in.
5. The processor time on Cloudflare. `teach` took 11 to 17 ms here, and the free plan gives 10 ms a request. It was about the same in 0.8.0, which runs.

Without the secrets 0.9.0 gives lessons in the chat and no links, so it can go live before they are set.

## What only the owner can do

1. Make a Neon account and a project at [neon.com](https://neon.com). The free plan is enough to start.
2. Make a web client for signing in with Google in the Google Cloud console.
3. In Cloudflare, open the Worker `learn-mcp`, then its settings, then variables and secrets. Add the three secrets named above.

`docs/accounts.md` on `claude/next-090` has each click. Its steps 1 to 3 can be done at any time, before or after 0.9.0 is live.

## Deploying from a machine that can't upload assets

A cloud session with a key store in between gets 401 when `wrangler deploy` uploads the 3D model files. 0.8.0 went out another way: the 22 files from `worker/assets/models` lie in the KV namespace as `model:0.8.0:<name>`, and [`scripts/deploy-without-assets/entry.js`](../scripts/deploy-without-assets/entry.js) hands them to the Worker, which is otherwise the one in the repository. For another release change `RELEASE` in it, run `npm run build:worker`, put the files into KV under the new name, then run `npx wrangler deploy --config scripts/deploy-without-assets/wrangler.toml`. From a computer where `npx wrangler login` was run, `npm run deploy:worker` does it all and none of this is needed.

## Going on from here

```bash
git clone https://github.com/wilsont306/visualize-mcp
cd visualize-mcp
npm install
git checkout claude/next-090
npm test
```

Then read `HANDOFF.md` and this file, and go on with the first row above that is not done.
