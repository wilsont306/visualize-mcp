// The lessons that wait for their student, in Workers KV. teach, practice and exam put them here, and nothing they do touches the
// database: it may sleep or be gone, and the lesson comes all the same. The first account that opens one takes it into the
// database (accounts.js), and what nobody opens is over after a day.
//
// KV takes up to a minute to agree with itself. A lesson may not be found yet right after it was made, and may still be found after
// it was taken and dropped. So nobody has a lesson by finding it here: the database says whose it is.
import { Trouble } from './trouble.js';

const HOURS = 24;

/** The most a lesson may weigh, in bytes. The table holds the same (db/001.sql). */
export const MOST_BYTES = 1_000_000;

export function pendingLessons(kv) {
  const key = (id) => `lesson:${id}`;
  return {
    /** Keeps what the page needs of a lesson. kind: what the student calls it, 'lesson', 'practice set' or 'test'. */
    async keep(id, shown, kind) {
      const body = JSON.stringify(shown);
      const size = new TextEncoder().encode(body).length;
      if (size > MOST_BYTES) throw new Error(`it weighs ${size} bytes, and an account takes ${MOST_BYTES}`);
      await kv.put(key(id), body, { expirationTtl: HOURS * 60 * 60, metadata: { title: shown.lesson.topic, kind } });
    },
    /** A lesson that waits, as { title, kind, body }, its body as text, or null. */
    async find(id) {
      const { value, metadata } = await kv.getWithMetadata(key(id), 'text').catch((err) => {
        throw new Trouble(`Workers KV: ${err.message}`);
      });
      return value === null ? null : { ...metadata, body: value };
    },
    drop: (id) => kv.delete(key(id)),
  };
}
