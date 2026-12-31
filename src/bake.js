// A lesson put into the lesson page, so that the page stands alone: the file on the student's own computer (page.js), and the
// page behind a lesson's link (worker/link.js). Reads no files, so a Worker can run it too.

/**
 * What the page opens (__PARAMS__ in lesson.js), as a script: json, the text of { brief, lesson, media }, and the 3D models of
 * its pictures, each as text by its name. "<" becomes \u003c, so no string can close the tag. home: the address of the
 * student's other lessons, where they have one. nonce: what the page's policy knows it by.
 */
export function bakeParams(json, { models = {}, home, nonce } = {}) {
  const each = Object.entries(models).map(([id, text]) => `${JSON.stringify(id)}:${text}`);
  const more = [each.length && `"models":{${each.join(',')}}`, home && `"home":${JSON.stringify(home)}`].filter(Boolean);
  const all = more.length ? `${[json.slice(0, -1), ...more].join(',')}}` : json;
  return `<script${nonce ? ` nonce="${nonce}"` : ''}>window.__PARAMS__ = ${all.replace(/</g, '\\u003c')};</script>`;
}
