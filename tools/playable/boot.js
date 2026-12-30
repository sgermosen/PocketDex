/**
 * Runs in front of the game (build.ts puts it into game.html). Models and pictures come in a few packs: many hosts take only so many files, and
 * some refuse models. The game asks for them by `files['<name>']`, or fetches them as if they lay beside the page or on our server: only the
 * last part of the address counts.
 */
const packs = ['{{packs}}'];
const KINDS = {
  webp: 'image/webp',
  png: 'image/png',
  glb: 'model/gltf-binary',
  data: 'application/octet-stream',
  manifest: 'application/json',
};
window.files = {};

const load = window.fetch;
window.fetch = (what, how) =>
  load(
    window.files[
      String(what.url ?? what)
        .split('/')
        .pop()
    ] ?? what,
    how,
  );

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
    window.files[file] = URL.createObjectURL(new Blob([bytes], { type: KINDS[file.split('.').pop()] }));
  }
}
Promise.all(packs.map(receive)).then(() => {
  const game = document.createElement('script');
  game.src = '{{game}}';
  document.body.append(game);
});
