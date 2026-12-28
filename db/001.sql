-- The database behind a student's account, for Neon or any other Postgres from version 15 on. Run the whole file once, as the
-- owner of the database. Run again, it changes nothing that is there.
--
-- What it holds of a person is a number, which a way to sign in has for them. No name, no address, no password.

create table if not exists accounts (
  id uuid primary key default gen_random_uuid(),
  made timestamptz not null default now()
);

-- How an account is signed in to: the provider ("google") and the number it has for the person. The account is written after
-- this row in the same transaction, so that of two first sign-ins at once only one makes an account (worker/database.js).
create table if not exists signins (
  provider text not null,
  subject text not null,
  account uuid not null references accounts on delete cascade deferrable initially deferred,
  primary key (provider, subject)
);
create index if not exists signins_of on signins (account);

-- The browsers that are signed in. token is the SHA-256 of a number only the browser holds, so nothing here opens an account.
create table if not exists sessions (
  token text primary key check (token ~ '^[0-9a-f]{64}$'),
  account uuid not null references accounts on delete cascade,
  ends timestamptz not null
);
create index if not exists sessions_of on sessions (account);

-- A lesson as its page takes it: body is JSON, and only ever read whole.
create table if not exists lessons (
  id text primary key check (id ~ '^[0-9a-f]{32}$'),
  account uuid not null references accounts on delete cascade,
  title text not null,
  kind text not null check (kind in ('lesson', 'practice set', 'test')),
  body text not null check (octet_length(body) <= 1000000),
  made timestamptz not null default now()
);
create index if not exists lessons_of on lessons (account, made desc);

-- The lessons that were taken, by their ids alone. A lesson its owner has deleted could still be found where it waited for them,
-- and must not go to someone else. What is older than two days goes when someone signs in.
create table if not exists taken (
  id text primary key,
  at timestamptz not null default now()
);

-- The server signs in to the database as this role, which can read, add and delete rows here. What goes with an account goes by
-- the tables' own rules. Like any role it may also change its own password and make temporary tables.
do $$ begin
  if not exists (select from pg_roles where rolname = 'visualize_app') then
    create role visualize_app;
  end if;
end $$;
grant usage on schema public to visualize_app;
grant select, insert, delete on accounts, sessions, lessons, taken to visualize_app;
grant select, insert on signins to visualize_app;

-- select new_app_password();
-- gives the role a new password and shows it, this one time. The password before it no longer works.
create or replace function new_app_password() returns text language plpgsql as $$
declare
  password text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  execute format('alter role visualize_app with login password %L', password);
  return password;
end $$;
revoke execute on function new_app_password() from public;
