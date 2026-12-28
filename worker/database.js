// The accounts and their lessons, in Neon's Postgres (db/001.sql has the tables). Each function here is one request to it over
// HTTP. A browser is known by its token, the SHA-256 of what its cookie holds, and each question that takes one looks the account up
// itself: a lesson is only ever read or deleted together with the session of the account it belongs to.
import { neon } from '@neondatabase/serverless';
import { isLate, Trouble, WAIT } from './trouble.js';

/** The most lessons one account holds. */
export const MOST_LESSONS = 200;
/** How long a browser stays signed in. */
export const SESSION_DAYS = 90;

// What the log says for the errors an owner can mend, by Postgres's codes. The errors' own words stay here: see Trouble.
const SAID = {
  '28P01': 'it does not take the password in DATABASE_URL',
  '28000': 'it does not take the role in DATABASE_URL',
  '3D000': 'it has no database of the name in DATABASE_URL',
  '42P01': 'a table is not there: run db/001.sql',
  '42501': 'the role in DATABASE_URL may not do this: run db/001.sql',
  '53100': 'it is full',
};
const trouble = (err) =>
  new Trouble(`The database: ${isLate(err) ? `no answer in ${WAIT / 1000} seconds` : SAID[err?.code] ?? (err?.code ? 'it turned a request down' : 'it can’t be reached')}`);

const isAddress = (text) => {
  try {
    const { protocol, username, password, hostname, pathname } = new URL(text);
    return /^postgres(ql)?:$/.test(protocol) && Boolean(username && password && hostname && pathname.length > 1);
  } catch {
    return false;
  }
};

export function database(address) {
  const known = isAddress(address);
  // Asks one thing after the other in one transaction, each as [text, parameters], and gives the rows of each.
  async function ask(...questions) {
    if (!known) throw new Trouble('The database: DATABASE_URL is not the address of a database');
    try {
      const sql = neon(address, { fetchOptions: { signal: AbortSignal.timeout(WAIT) } });
      return await sql.transaction(questions.map(([text, given]) => sql.query(text, given)));
    } catch (err) {
      throw Object.assign(trouble(err), { turnedDown: Boolean(err?.code) });
    }
  }
  // The same for one question that changes nothing. Where no answer came it is asked once more.
  async function read(text, given) {
    const [rows] = await ask([text, given]).catch((err) => {
      if (!known || err.turnedDown) throw err;
      return ask([text, given]);
    });
    return rows;
  }

  return {
    /** A lesson for whoever is signed in: null where nobody is, else { account, body, theirs }: body is null where it is not in this account, and theirs says that it is in another one. */
    async lesson(token, id) {
      const [row] = await read(
        `select s.account, l.body, exists (select from lessons where id = $2 and account <> s.account) as theirs
         from sessions s left join lessons l on l.id = $2 and l.account = s.account
         where s.token = $1 and s.ends > now()`,
        [token, id],
      );
      return row ?? null;
    },

    /**
     * Puts a lesson into an account, if it is the first to open it: 'own' where it is there now, 'theirs' where another account
     * was first, 'gone' where its owner has deleted it, 'full' where the account holds all it can.
     * Two accounts may ask at once. The row in taken decides, which only one of them can write: the other one waits for it, and then
     * finds it there. It stays when the lesson is deleted.
     */
    async take(account, id, { title, kind, body }) {
      const [, [now]] = await ask(
        [
          `with first as (
             insert into taken (id) select $1 where (select count(*) from lessons where account = $2) < $6
             on conflict do nothing returning id
           )
           insert into lessons (id, account, title, kind, body) select id, $2, $3, $4, $5 from first on conflict do nothing`,
          [id, account, title, kind, body, MOST_LESSONS],
        ],
        ['select (select account = $2 from lessons where id = $1) as own, exists (select from taken where id = $1) as taken', [id, account]],
      );
      if (now.own !== null) return now.own ? 'own' : 'theirs';
      return now.taken ? 'gone' : 'full';
    },

    /** The lessons of whoever is signed in, newest first, as { id, title, kind, made }, or null where nobody is. */
    async lessons(token) {
      const rows = await read(
        `select l.id, l.title, l.kind, l.made from sessions s left join lessons l on l.account = s.account
         where s.token = $1 and s.ends > now() order by l.made desc, l.id`,
        [token],
      );
      return rows.length ? rows.filter((row) => row.id !== null) : null;
    },

    /** Deletes a lesson, if it is in the account of whoever is signed in. */
    async deleteLesson(token, id) {
      await ask(['delete from lessons l using sessions s where s.token = $1 and s.ends > now() and l.account = s.account and l.id = $2', [token, id]]);
    },

    /**
     * Signs a browser in as the person a provider knows by subject, who gets an account the first time. was: the session the
     * browser had before, if any, which ends. What is over goes too: sessions past their days, and ids in taken that nothing
     * waits under any longer (pending.js).
     */
    async signIn({ provider, subject, token, was = null }) {
      const [, , , , signedIn] = await ask(
        ['delete from sessions where ends <= now() or token = $1', [was]],
        [`delete from taken where at < now() - interval '2 days'`, []],
        ['insert into signins (provider, subject, account) values ($1, $2, gen_random_uuid()) on conflict do nothing', [provider, subject]],
        ['insert into accounts (id) select account from signins where provider = $1 and subject = $2 on conflict do nothing', [provider, subject]],
        [
          `insert into sessions (token, account, ends) select $3, account, now() + make_interval(days => $4) from signins where provider = $1 and subject = $2
           returning account`,
          [provider, subject, token, SESSION_DAYS],
        ],
      );
      if (!signedIn.length) throw new Trouble('The database: the account was deleted while someone signed in to it');
    },

    async signOut(token) {
      await ask(['delete from sessions where token = $1', [token]]);
    },

    /** Deletes the account of whoever is signed in, and with it its sessions and its lessons. Says whether anyone was. */
    async deleteAccount(token) {
      const [gone] = await ask(['delete from accounts a using sessions s where s.token = $1 and s.ends > now() and a.id = s.account returning a.id', [token]]);
      return gone.length > 0;
    },
  };
}
