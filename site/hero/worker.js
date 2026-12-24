// Cuts the sheets of a scene beside the page, so that nothing on it stops meanwhile. Each part is handed over as soon as it is cut, and at the end nothing.
onmessage = async ({ data: { scene, phone } }) => {
  const { parts } = await import(`./scenes/${scene}-parts.js`), buffers = (o) => Object.values(o ?? {}).flatMap((v) => (ArrayBuffer.isView(v) ? v.buffer : v && typeof v === 'object' ? buffers(v) : []));
  for (const part of parts(phone)) postMessage(part, buffers(part)); postMessage(null);
};
