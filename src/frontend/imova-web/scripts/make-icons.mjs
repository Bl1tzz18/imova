// Makes the site's icons from the logo (public/logo.png):
//   node scripts/make-icons.mjs
// - tab (16–48 px): the logo's house in white on an orange tile — the word IMOVA would be ~3 px
//   tall there, unreadable → src/app/favicon.ico (16, 32, 48) and src/app/icon1.png (32);
// - large (bookmarks, Android, Google results, the iPhone home screen): the house over a full-width
//   IMOVA, white on orange → src/app/icon2.png (192), src/app/apple-icon.png (180; a full square —
//   iOS rounds the corners itself and turns transparency black) and public/icon.png (512).
// Each is drawn at 512 px and scaled down, so the small sizes stay smooth.
import sharp from "sharp";
import { writeFileSync } from "node:fs";

const ORANGE = "#e86a33";
const LOGO = "public/logo.png";
// The logo's two parts, in logo pixels.
const HOUSE = { left: 15, top: 15, width: 417, height: 133 };
const NAME = { left: 33, top: 163, width: 412, height: 93 };
const S = 512;

// A part of the logo in white, fitted into a box given in % of the icon.
async function whitePart(crop, [x, y, w, h]) {
  const alpha = await sharp(LOGO).extract(crop).extractChannel("alpha").toBuffer();
  const white = await sharp({ create: { width: crop.width, height: crop.height, channels: 3, background: "#fff" } })
    .joinChannel(alpha)
    .png()
    .toBuffer();
  const boxW = Math.round((w / 100) * S);
  const boxH = Math.round((h / 100) * S);
  const scale = Math.min(boxW / crop.width, boxH / crop.height);
  const width = Math.round(crop.width * scale);
  const height = Math.round(crop.height * scale);
  const input = await sharp(white).resize(width, height).png().toBuffer();
  return {
    input,
    left: Math.round((x / 100) * S + (boxW - width) / 2),
    top: Math.round((y / 100) * S + (boxH - height) / 2),
  };
}

async function icon(parts, { rounded }) {
  const radius = rounded ? 0.22 * S : 0;
  const tile = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}"><rect width="${S}" height="${S}" rx="${radius}" fill="${ORANGE}"/></svg>`,
  );
  return sharp(tile)
    .composite(await Promise.all(parts.map(([crop, box]) => whitePart(crop, box))))
    .png()
    .toBuffer();
}

const tab = await icon([[HOUSE, [11, 16, 78, 68]]], { rounded: true });
const large = (rounded) => icon([[HOUSE, [22, 12, 56, 34]], [NAME, [9, 50, 82, 38]]], { rounded });
const sized = (png, size) => sharp(png).resize(size, size, { kernel: "lanczos3" }).png({ compressionLevel: 9 }).toBuffer();

// An .ico holding PNG images (every current browser reads these).
function ico(images) {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, png }, i) => {
    const entry = 6 + 16 * i;
    header.writeUInt8(size >= 256 ? 0 : size, entry);
    header.writeUInt8(size >= 256 ? 0 : size, entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(png.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...images.map((image) => image.png)]);
}

const files = {
  "src/app/favicon.ico": ico(await Promise.all([16, 32, 48].map(async (size) => ({ size, png: await sized(tab, size) })))),
  "src/app/icon1.png": await sized(tab, 32),
  "src/app/icon2.png": await sized(await large(true), 192),
  "src/app/apple-icon.png": await sized(await large(false), 180),
  "public/icon.png": await sized(await large(true), 512),
};
for (const [file, data] of Object.entries(files)) {
  writeFileSync(file, data);
  console.log(file, `${Math.round(data.length / 102.4) / 10} KB`);
}
