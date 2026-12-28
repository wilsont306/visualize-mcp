// What goes wrong with the services behind an account. Their own errors can hold a password: the database's driver writes the whole
// address it was given into some of them. So such an error never goes on. In its place goes one of these, whose words are ours,
// and which the log may have.
export class Trouble extends Error {}

/** How long a service gets to answer, in all. A database that was asleep is there in a second or two. */
export const WAIT = 12_000;

/** Whether an error says that the time was up. */
export const isLate = (err) => [err?.name, err?.sourceError?.name].includes('TimeoutError');

/** What the log gets of any error: the words of a Trouble, and of another one only where in the code it came from. */
export const saidOf = (err) =>
  err instanceof Trouble ? err.message : ['An error that is not foreseen', ...String(err?.stack ?? '').split('\n').filter((line) => /^\s+at /.test(line))].join('\n');
