/**
 * Runs in front of the game (build.ts puts it into game.html). Models, pictures and voices come in a few packs: many hosts take only so many files,
 * and some refuse models. The game asks for them by `files['<name>']`, or fetches them as if they lay beside the page or on our server: only the
 * last part of the address counts.
 */
const packs = ['{{packs}}'];
const KINDS = {
  webp: 'image/webp',
  png: 'image/png',
  glb: 'model/gltf-binary',
  mp3: 'audio/mpeg',
  data: 'application/octet-stream',
  manifest: 'application/json',
};
window.files = {};

/** Everything of this page by its address, and what has come by its name too. Handed out from here, because some hosts do not let a page fetch even its own blobs. */
const kept = new Map();
const { createObjectURL, revokeObjectURL } = URL;
URL.createObjectURL = (blob) => {
  const address = createObjectURL.call(URL, blob);
  kept.set(address, blob);
  return address;
};
URL.revokeObjectURL = (address) => {
  kept.delete(address);
  revokeObjectURL.call(URL, address);
};
const load = window.fetch;
window.fetch = async (what, how) => {
  const address = String(what.url ?? what);
  const blob = kept.get(address) ?? kept.get(address.split('/').pop());
  return blob ? new Response(blob) : load(what, how);
};

/**
 * A mouse is one finger, and some moments of the game need two people. So a click leaves a thumb where it was, and the next click on it lifts it again.
 * Real fingers are left alone.
 */
const resting = new Map();
const restsHere = ({ target }) => [...resting.keys()].some((place) => place.contains(target));
window.addEventListener(
  'pointerdown',
  (e) => {
    const place = e.pointerType === 'mouse' && e.target.closest('[data-testid^="thumb-"]');
    if (!place) return;
    const before = resting.get(place);
    if (!before) return resting.set(place, e);
    e.stopImmediatePropagation();
    resting.delete(place);
    const { pointerId, pointerType, clientX, clientY } = before;
    place.dispatchEvent(new PointerEvent('pointerup', { pointerId, pointerType, clientX, clientY, bubbles: true }));
  },
  true,
);
for (const kind of ['pointerup', 'pointermove', 'pointerleave', 'pointerout', 'lostpointercapture'])
  window.addEventListener(kind, (e) => e.isTrusted && restsHere(e) && e.stopImmediatePropagation(), true);

const all = packs.reduce((sum, { bytes }) => sum + bytes, 0);
let here = 0;
async function receive({ name }) {
  const reader = (await load(name)).body.getReader();
  const text = new TextDecoder();
  let json = '';
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    json += text.decode(part.value, { stream: true });
    here += part.value.length;
    document.getElementById('bar').style.width = `${Math.min(100, (here / all) * 100)}%`;
  }
  for (const [file, base64] of Object.entries(JSON.parse(json))) {
    const bytes = Uint8Array.from(atob(base64), (letter) => letter.charCodeAt(0));
    const blob = new Blob([bytes], { type: KINDS[file.split('.').pop()] });
    window.files[file] = URL.createObjectURL(blob);
    kept.set(file, blob);
  }
}
Promise.all(packs.map(receive)).then(() => {
  const game = document.createElement('script');
  game.src = '{{game}}';
  document.body.append(game);
});
