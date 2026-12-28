# Accounts

A student signs in with Google and keeps their lessons. This page says how that works, and what the owner of a server has to do once to turn it on. The free plans of all three websites are enough for it.

- [How it works](#how-it-works)
- [What you need](#what-you-need)
- [Step 1. The database at Neon](#step-1-the-database-at-neon)
- [Step 2. The sign-in at Google](#step-2-the-sign-in-at-google)
- [Step 3. The three secrets at Cloudflare](#step-3-the-three-secrets-at-cloudflare)
- [Step 4. Try it](#step-4-try-it)
- [When something doesn't work](#when-something-doesnt-work)
- [Later](#later)

## How it works

1. Claude makes a lesson. The server puts a copy of it into Cloudflare's storage for one day, and Claude gives the student its link.
2. The student opens the link and signs in with Google. Google tells the server one number that stands for them, and nothing else.
3. The lesson moves into the database at Neon, into this student's account. From now on the link opens it for them alone. Anyone else reads that it belongs to another account.
4. **My lessons**, at `/lessons`, lists what they have opened. There they can delete a lesson, sign out, or delete the account with everything in it.

In the chat nobody needs an account. When the database is asleep or down, lessons in the chat still come. Only the links have to wait, and their page says so.

Which file does what, and the rules that keep one student's lessons from another, are in [HANDOFF.md](HANDOFF.md#how-the-parts-hang-together).

## What you need

- The server on Cloudflare, with a version that has accounts. See [Host it on Cloudflare](../README.md#host-it-on-cloudflare). Open `https://learn-mcp.wilstang306.workers.dev/privacy` to see whether it is online. "There are no accounts on this server yet" means that it is, and that the secrets are still to come. "Not found. The MCP endpoint is /mcp." means that an older version is online. Then the new one has to go online first, which takes a terminal and the steps in the README. Ask whoever put the server online, or let Claude Code do it. Without the three secrets the new version gives lessons in the chat and no links.
- A Google account, and an account at [Neon](https://neon.com).
- A place for four things you copy on the way, such as a password manager. Never put them in a chat, an email or a file of this project.

The addresses below are for this project's own server. For a server of your own, put its address in place of `https://learn-mcp.wilstang306.workers.dev`.

Nobody has walked these steps on the three websites yet. The names in **bold** come from the websites' help pages, as of December 2026. A name with a star\* was not in them, so the button may be called something else.

## Step 1. The database at Neon

**Make it**

1. Open [console.neon.tech](https://console.neon.tech) and sign in.
2. Press **Create project**. Give it a name, such as `visualize`. Choose a region near you. Leave the rest as it is.

**Make the tables**

3. Open [`db/001.sql`](../db/001.sql) on GitHub and copy the whole file. The button with two small squares\* over the text does that.
4. In Neon, choose **SQL Editor** at the left. Paste the text and press **Run**.
5. Nothing red should show. To run the file twice does no harm.

**Get the server's password**

6. In the same place delete the text, type this line and press **Run**.

   ```sql
   select new_app_password();
   ```

7. It shows 64 letters and digits. Copy them. This is the password of `visualize_app`, the name the server signs in to the database with. You see it only this once.

**Put the address together**

8. Press **Connect** at the top. Neon shows a long line that starts with `postgresql://`. Copy it. If the word `psql` stands before it, leave that and the quotes out.
9. Paste it where you can change it. Take out everything between `//` and `@`. In its place write `visualize_app`, a colon, and the password from step 7, with no spaces. The start then reads like this.

   ```
   postgresql://visualize_app:PASSWORD@
   ```

   Leave everything after the `@` as Neon wrote it.

This whole line is your `DATABASE_URL`. If you leave Neon's own name and password in it, the server works too, but it could then do anything to the database. `visualize_app` can read, add and delete rows. It can't change a table or see its own password. Like any name in Postgres it can still give itself a new password and make tables that are gone when it leaves.

## Step 2. The sign-in at Google

**Make a project**

1. Open [console.cloud.google.com](https://console.cloud.google.com) and sign in.
2. Press the name of the project at the top\*, then **New project**\*. Call it `Visualize` and press **Create**\*. Then choose it at the top.

**Say who asks**

3. Type `Google Auth Platform` into the search box at the top and open it. Press **Get started**\*. A form comes, one part after the other. **Next**\* leads on.
4. The app's name is `Visualize`. Students can see the email address for support, so choose one you don't mind showing. Then go on.
5. For the audience choose **External** and go on. Fill in your own email address and go on. Agree to the rules and press **Create**\*.
6. Open **Branding**. The home page is `https://learn-mcp.wilstang306.workers.dev`. The privacy policy is `https://learn-mcp.wilstang306.workers.dev/privacy`. If it asks for a domain, that is `wilstang306.workers.dev`. Upload no logo, as Google may then want to check the app first. Save.

   Google shows an app's name only after it has checked the app, and these steps leave that check out. So students read `wilstang306.workers.dev` where you wrote `Visualize`. That is no mistake of yours, and the page they sign in on tells them. To have the name shown, ask Google for the check on the same page later. It can take some days.

**Make the client**

7. Open **Clients** and press **Create client**. The type is **Web application**. The name is for you alone.
8. Under **Authorized redirect URIs**\* press **Add URI**\*. An empty field comes. Put this address in. It has to be the same to the letter, with nothing after `back`.

   ```
   https://learn-mcp.wilstang306.workers.dev/signin/google/back
   ```

9. Press **Create**. Copy the client ID and the client secret. Google shows the secret only now.

**Open it to everyone**

10. Open **Audience** and press **Publish app**. Google asks **Push to production?**\* Press **Confirm**\*. It then says **In production**.

The server asks Google for `openid` and nothing more, so there is nothing to add under **Data Access**\*. Google's help pages say that anyone may then sign in, and that they see no warning about an app Google hasn't checked.

## Step 3. The three secrets at Cloudflare

1. Open [dash.cloudflare.com](https://dash.cloudflare.com) and choose **Workers & Pages**, then the Worker `learn-mcp`.
2. Open **Settings**. Under **Variables and Secrets** press **Add**.
3. Choose the type **Secret** each time, and add these three.

   | Name | Value |
   |---|---|
   | `DATABASE_URL` | the line you put together in step 1 |
   | `GOOGLE_CLIENT_ID` | from step 2. It ends in `.apps.googleusercontent.com` |
   | `GOOGLE_CLIENT_SECRET` | from step 2 |

4. Press **Deploy**.

In a terminal, `npx wrangler secret put DATABASE_URL` does the same for one of them, and then asks for the value.

Accounts are on once all three are there. A later deploy keeps them.

## Step 4. Try it

1. Open `https://learn-mcp.wilstang306.workers.dev/privacy`. You should see **What we keep**. If not, it says one of these.
   - "There are no accounts on this server yet." After it stand the names of the secrets that are missing. Look whether each is there and spelled the same.
   - "Not found. The MCP endpoint is /mcp." The secrets have nothing to do with that. The version with accounts is not online yet. See [What you need](#what-you-need).
2. Read that page once. It is what you promise your students. Its last part says where people can write to you. That is this project's page at GitHub, and `ISSUES` in `worker/pages.js` changes it.
3. Open `https://learn-mcp.wilstang306.workers.dev/lessons` and sign in. You should see **My lessons**, with nothing in it.
4. In a new chat with Claude, ask for a lesson. Claude should give you a link with it. Open it. The lesson should open, and **My lessons** over it should now list it.
5. Open the same link in a private window and sign in with another Google account. You should read that the lesson belongs to another account.

## When something doesn't work

The student sees "This didn't work just now". Why it didn't is in the server's log. At Cloudflare open the Worker and then **Logs**\*, start the live log, and try again while it runs. In a terminal `npx wrangler tail` does the same. The log never holds a password, a secret or a student's number.

Each line starts with `[learn-mcp]`. If it is about the database, `The database:` comes next.

| Then it says | What to do |
|---|---|
| DATABASE_URL is not the address of a database | It has to start with `postgresql://`, with nothing before it and no quotes around it. Put it together again |
| it does not take the password in DATABASE_URL | Run `select new_app_password();` again and put the new password in |
| it does not take the role in DATABASE_URL | The name before the colon has to be `visualize_app` |
| it has no database of the name in DATABASE_URL | Copy the line from **Connect** again, and change only what is between `//` and `@` |
| a table is not there: run db/001.sql | Do step 1, lines 3 to 5, in the database whose name is in `DATABASE_URL` |
| the role in DATABASE_URL may not do this: run db/001.sql | The same |
| it is full | Neon's free space is used up. Take a larger plan there |
| no answer in 12 seconds | It may only have been asleep. Try again. If it stays so, see Neon's status page |
| it can't be reached | The same. Also look whether the project is still there |
| it turned a request down | Something this table doesn't foresee. Neon's own pages for the project may say more |

If it is about signing in, `Google:` comes after `[learn-mcp]`.

| Then it says | What to do |
|---|---|
| the client in Google Cloud does not have this server's redirect address | Compare the address in step 2, line 8, letter by letter |
| it does not take GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET | Copy both again, or make a new secret under **Clients** |
| the code is used up or too old | Nothing. Someone waited too long or went back a page. Signing in once more helps |
| anything else | Try again in some minutes. Then look whether the client is still there under **Clients** |

Google itself may show an error before the student is back. Then nothing reaches the log, and the error has a name. `redirect_uri_mismatch` is the redirect address in step 2, line 8. `invalid_client` is `GOOGLE_CLIENT_ID`, so copy it again. If it says that the app is blocked or not for them, look whether it says **In production** under **Audience**. If it says so inside another app, such as Instagram, the student has to open the page in Safari or Chrome. Google signs nobody in there.

## Later

- **A new password for the database.** Run `select new_app_password();` in Neon. The old one stops at once. Put the new one into `DATABASE_URL` at Cloudflare. Until then the links say "This didn't work just now".
- **A new client secret from Google.** Put it into `GOOGLE_CLIENT_SECRET` at Cloudflare. The server also uses it to tell its own sign-ins from made-up ones. So everyone has to sign in once more, and their lessons are the same.
- **A new address for the server.** Add the new redirect address under **Clients** first. Students have to sign in again there, and their lessons are the same. The links Claude gave with the old address work only as long as that one does.
- **To turn accounts off,** delete one of the three secrets. Claude then gives no links, and those it gave stop working. The lessons stay in the database and are back when the secret is.
- **To delete everything,** delete the project at Neon.
- **What the free plans hold.** An account takes 200 lessons. Neon's free 1 GB holds about 50,000 lessons of the usual size. It also has 100 CU-hours of work a month. A CU is the size of the computer. At the smallest size, 0.25, that is about 400 hours, and at the largest, 2, it is 50. So keep it at the smallest. The database sleeps after 5 minutes with nothing to do, and its first answer after that takes a moment longer. It may also send 5 GB a month. That is enough to open lessons of the usual size about 300,000 times. When one of these is used up, the links most likely stop until the next month. Lessons in the chat go on. Cloudflare's free plan takes 1,000 new lessons and research briefs a day, together.
- **What can use the free plans up.** Someone without an account can't reach the database. Someone with one can, as often as they like. A person who opens lessons all day with a program could use up the month. If Neon shows far more work than your students make, that is the first thing to think of.
- **When a student asks you to delete something,** tell them how to do it in **My lessons**. You can't look a person up. The database has no name and no email address.
