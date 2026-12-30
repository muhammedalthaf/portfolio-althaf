// Run with Node and sharp installed on fresh transparent Blender renders.
// Example: node scripts/pack-light.cjs light/frames/tv-[0-9]*.webp
const fs = require('node:fs/promises');
const sharp = require('sharp');

async function pack(file) {
  const match = file.match(/([a-z]+)-(\d+)\.webp$/);
  if (!match) return;
  const phone = match[1] === 'phone';
  const still = match[2] === '0';
  const {data, info: {width, height}} = await sharp(file).ensureAlpha().raw()
    .toBuffer({resolveWithObject:true});

  // Bake the shadow catcher's opacity curve and edge falloff into alpha.
  // This replaces the SVG gamma filter and two CSS masks on every frame.
  const alpha = Uint8Array.from({length:256}, (_, a) => Math.round(255 * (a / 255) ** 1.85));
  for (let i = 3; i < data.length; i += 4) {
    if (!data[i]) continue;
    const pixel = i >> 2;
    const x = (pixel % width + .5) / width;
    const y = (Math.floor(pixel / width) + .5) / height;
    const fade = phone
      ? Math.min(1, x/.09, (1-x)/.08) * Math.min(1, y/.04, (1-y)/.05)
      : Math.max(0, Math.min(1, (1 - Math.hypot((x-.5)/.5, (y-.49)/.51))/.12));
    data[i] = Math.round(alpha[data[i]] * fade);
  }
  const image = sharp(data, {raw: {width, height, channels:4}});
  if (still) {
    await image.clone().resize(800).webp({quality:89}).toFile(file.replace('-0.', '-small.'));
  }
  const quality = still || (phone && match[2] === '10') ? 94 : 86;
  await fs.writeFile(file, await image.webp({quality, effort:5}).toBuffer());
}

(async () => {
  for (const file of process.argv.slice(2)) await pack(file);
})().catch(error => { console.error(error); process.exitCode = 1; });
