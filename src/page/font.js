// The handwriting face, inlined as base64. Without it the fallback stack still writes by hand.
export async function loadFont(base64) {
  try {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    document.fonts.add(await new FontFace('Patrick Hand', bytes.buffer).load());
  } catch {
    // the fallback faces in --font-hand take over
  }
}
