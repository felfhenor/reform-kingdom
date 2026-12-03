// Renders the Steam community and client icons from the shadow dragon sprite; see README.md.
import fs from 'fs-extra';
import path from 'path';
import { chromium } from 'playwright';

const SOURCE = 'D:/gameassets/art/oryx_uf/uf_heroes/dragon_shadow_1.png';
const OUTPUT_DIR = path.resolve('scripts/capsule/output');
const COMMUNITY_SIZE = 184;
const COMMUNITY_BACKGROUND = '#f6e7c8';
const ICO_SIZES = [16, 24, 32, 48, 64, 128, 256];

// Runs in the browser and must be self-contained, since it's sent over as source.
function iconPaint(args: {
  src: string;
  size: number;
  background?: string;
  type: string;
}) {
  return (async () => {
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = args.src;
    });

    const probe = document.createElement('canvas');
    probe.width = img.width;
    probe.height = img.height;
    const probeCtx = probe.getContext('2d')!;
    probeCtx.drawImage(img, 0, 0);
    const alpha = probeCtx.getImageData(0, 0, img.width, img.height).data;
    let [x0, y0, x1, y1] = [img.width, img.height, 0, 0];
    for (let i = 3; i < alpha.length; i += 4) {
      if (!alpha[i]) continue;
      const x = ((i - 3) / 4) % img.width;
      const y = Math.floor((i - 3) / 4 / img.width);
      [x0, y0] = [Math.min(x0, x), Math.min(y0, y)];
      [x1, y1] = [Math.max(x1, x + 1), Math.max(y1, y + 1)];
    }

    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = args.size;
    const ctx = canvas.getContext('2d')!;
    if (args.background) {
      ctx.fillStyle = args.background;
      ctx.fillRect(0, 0, args.size, args.size);
    }

    // whole-number upscales keep the pixel art crisp; below 1x there's no crisp option, so it's smoothed
    const span = Math.max(x1 - x0, y1 - y0);
    const fit = (args.size * 0.9) / span;
    const crisp = span <= args.size;
    const scale = crisp ? Math.max(1, Math.floor(fit)) : fit;
    ctx.imageSmoothingEnabled = !crisp;
    ctx.imageSmoothingQuality = 'high';
    const w = (x1 - x0) * scale;
    const h = (y1 - y0) * scale;
    ctx.drawImage(
      img,
      x0,
      y0,
      x1 - x0,
      y1 - y0,
      Math.round((args.size - w) / 2),
      Math.round((args.size - h) / 2),
      w,
      h,
    );
    return canvas.toDataURL(args.type, 0.95);
  })();
}

// an .ico is a header, one 16-byte entry per size, then each size's PNG bytes
const icoBuild = (pngs: { size: number; data: Buffer }[]) => {
  const header = Buffer.alloc(6 + 16 * pngs.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  let offset = header.length;
  pngs.forEach(({ size, data }, i) => {
    const entry = 6 + 16 * i;
    // 0 means 256 in the one-byte width and height fields
    header.writeUInt8(size % 256, entry);
    header.writeUInt8(size % 256, entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(data.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...pngs.map((png) => png.data)]);
};

const run = async () => {
  const src = `data:image/png;base64,${fs.readFileSync(SOURCE).toString('base64')}`;
  fs.ensureDirSync(OUTPUT_DIR);

  const browser = await chromium.launch();
  const page = await browser.newPage();
  const render = async (size: number, type: string, background?: string) => {
    const url = (await page.evaluate(
      `(${iconPaint.toString()})(${JSON.stringify({ src, size, background, type })})`,
    )) as string;
    return Buffer.from(url.split(',')[1], 'base64');
  };
  const write = (name: string, data: Buffer) => {
    const file = path.join(OUTPUT_DIR, name);
    fs.writeFileSync(file, data);
    console.log(`Wrote ${path.relative(process.cwd(), file)}`);
  };

  write(
    'community-icon.jpg',
    await render(COMMUNITY_SIZE, 'image/jpeg', COMMUNITY_BACKGROUND),
  );
  const pngs = [];
  for (const size of ICO_SIZES)
    pngs.push({ size, data: await render(size, 'image/png') });
  write('client-icon.ico', icoBuild(pngs));

  await browser.close();
};

run();
