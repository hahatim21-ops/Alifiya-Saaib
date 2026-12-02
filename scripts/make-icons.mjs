// Renders the "A&S" monogram favicon / touch icon (script font on blush) with headless Chromium.
//   node scripts/make-icons.mjs
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const font = (p) => 'data:font/woff2;base64,' + fs.readFileSync(path.join(ROOT, 'node_modules', p)).toString('base64');
const html = (size) => `<!doctype html><html><head><style>
@font-face{font-family:P;src:url(${font('@fontsource/pinyon-script/files/pinyon-script-latin-400-normal.woff2')})}
@font-face{font-family:G;src:url(${font('@fontsource/great-vibes/files/great-vibes-latin-400-normal.woff2')})}
html,body{margin:0;background:transparent}
.i{width:${size}px;height:${size}px;border-radius:${size * 0.22}px;background:radial-gradient(circle at 40% 32%,#fbf1e8,#f3e3d6 60%,#e8cdb9);
display:flex;align-items:center;justify-content:center;font:${size * 0.36}px/1 P;color:#a8676f;letter-spacing:-.06em;padding-right:${size * 0.06}px;box-shadow:inset 0 0 0 ${Math.max(1, size * 0.03)}px #c9a35f}
.i b{font:${size * 0.27}px/1 G;color:#b8893f;margin:0 .02em;font-weight:400;position:relative;top:-.08em}
</style></head><body><div class="i">A<b>&amp;</b>S</div></body></html>`;

const browser = await chromium.launch();
for (const [size, name] of [[64, 'favicon.png'], [180, 'apple-touch-icon.png']]) {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  await page.setContent(html(size));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(200);
  await page.locator('.i').screenshot({ path: path.join(ROOT, 'public', name), omitBackground: true });
  await page.close();
}
await browser.close();
console.log('icons written');
