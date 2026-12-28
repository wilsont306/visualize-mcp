// A lesson put into the lesson page, so that the page stands alone: the file on the student's own computer (page.js), and the
// page behind a lesson's link (link.js). Reads no files, so a Worker can run it too.

/**
 * What the page opens (__PARAMS__ in lesson.js), as a script: { brief, lesson, media }, and the 3D models of its pictures,
 * each as text by its name. "<" becomes \u003c, so no string can close the tag. nonce: what the page's policy knows it by.
 */
export function bakeParams(shown, models = {}, nonce = '') {
  const json = JSON.stringify(shown);
  const each = Object.entries(models).map(([id, text]) => `${JSON.stringify(id)}:${text}`);
  const all = each.length ? `${json.slice(0, -1)},"models":{${each.join(',')}}}` : json;
  return `<script${nonce && ` nonce="${nonce}"`}>window.__PARAMS__ = ${all.replace(/</g, '\\u003c')};</script>`;
}
