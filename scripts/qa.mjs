// Playwright run-through of the whole invitation at several viewports.
// Saves a screenshot of every scene and of the start / middle / end of every transition to qa/<size>/.
//   node scripts/qa.mjs [baseUrl] [sizes]
//   e.g. node scripts/qa.mjs http://localhost:4173 390x844,1440x900
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const base = process.argv[2] || 'http://localhost:5174';
const sizes = (process.argv[3] || '360x640,390x844,430x932,1440x900').split(',').map((s) => s.split('x').map(Number));
const only = process.env.ONLY ? process.env.ONLY.split(',') : null;

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const report = [];

for (const [w, h] of sizes) {
  const dir = path.join(ROOT, 'qa', `${w}x${h}`);
  fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(dir)) if (/^\d\d-.*\.jpg$/.test(f)) fs.unlinkSync(path.join(dir, f)); // previous run's shots
  const mobile = w < 768;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
  const page = await ctx.newPage();
  await page.clock.install();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  let n = 0;
  const shot = async (name) => { n++; await page.screenshot({ timeout: 60000, path: path.join(dir, `${String(n).padStart(2, '0')}-${name}.jpg`), type: 'jpeg', quality: 72 }); };
  const wait = (ms) => page.waitForTimeout(ms);
  const until = (fn, arg, t = 20000) => page.waitForFunction(fn, arg, { timeout: t, polling: 100 });
  const center = async (sel) => page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);
  const tap = async (x, y) => { await page.mouse.move(x, y); await page.mouse.down(); await wait(40); await page.mouse.up(); };
  const drag = async (x0, y0, x1, y1, steps, holdShot) => {
    await page.mouse.move(x0, y0); await page.mouse.down();
    for (let i = 1; i <= steps; i++) { await page.mouse.move(x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps); await wait(16); }
    if (holdShot) { await wait(120); await shot(holdShot); }
    await page.mouse.up();
  };
  const fx0 = async () => page.evaluate(() => { const r = document.getElementById('frame').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });

  try {
    await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
    await wait(400);
    await shot('loader');
    await until(() => !document.getElementById('loader'));
    const tInteractive = await page.evaluate(() => performance.now());
    await wait(2600);
    await shot('s1-ready');
    const F = await fx0();

    // transitions are captured in slow motion (GSAP global time scale) so mid-frames are deterministic
    // Transitions are captured with Playwright's fake clock: page time is paused, then stepped
    // to exact moments, so mid-transition frames are deterministic. (resume() lets time flow again.)
    let cur = 0;
    const startSlow = async () => { const now = await page.evaluate(() => Date.now()); await page.clock.pauseAt(now + 120); cur = 0.12; }; // margin: the clock keeps running while we ask
    const at = async (sec, name) => { if (sec > cur) await page.clock.runFor(Math.round((sec - cur) * 1000)); cur = Math.max(cur, sec); await shot(name); };
    const slow = async () => { await page.clock.resume(); };

    // ── scene 1 → ride → 2 → 3
    const [bx, by] = await center('#s1 .pbtn');
    await tap(bx, by);
    await wait(1500); await shot('s1-dial-moving');
    await until(() => document.querySelector('.slab'), null, 15000);
    await startSlow(0.2);
    await at(0.1, 'ride-start', 0.2); await at(0.75, 'ride-mid', 0.2); await at(1.3, 'ride-late', 0.2); await at(1.75, 'ride-bounce', 0.2);
    await slow(1);
    await until(() => window.__app.current && window.__app.current.id === 3, null, 15000);
    await startSlow(0.3);
    await at(0.4, 'arrival-scene2', 0.3); await at(1.25, 's2-to-s3-align-mid', 0.3); await at(2.4, 's3-doors-opening', 0.3); await at(3.6, 's3-doors-open', 0.3);
    await slow(1);
    await wait(1200); await shot('s3-twirl-title');
    await until(() => window.__app.current.id === 3 && window.__app.current.ready, null, 15000);
    await wait(600); await shot('s3-ready');

    // ── 3 → 4 pan (finger scrubbed; screenshot mid-drag)
    await drag(F.x + F.w * 0.85, F.y + F.h * 0.55, F.x + F.w * 0.42, F.y + F.h * 0.55, 12, 'pan-mid-drag');
    await wait(300); await shot('pan-end');
    await until(() => window.__app.current.id === 4 && !window.__app.busy);
    await wait(1200); await shot('s4-ready');

    // ── 4 → 5 doors + portal
    const door = await page.evaluate(() => { const r = window.__app.scenes[4].doors.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * 0.6]; });
    await tap(door[0], door[1]);
    await startSlow(0.3);
    await at(0.9, 's4-doors-swing', 0.3); await at(1.85, 'portal-zoom-start', 0.3); await at(2.45, 'portal-zoom-mid', 0.3); await at(2.95, 'portal-zoom-late', 0.3);
    await slow(1);
    await until(() => window.__app.current.id === 5);
    await shot('portal-zoom-end-s5');
    await wait(3500); await shot('s5-revealing');
    await wait(4500); await shot('s5-ready');

    // ── the scrolling page: invitation → curtain band → date page
    const colState = () => page.evaluate(() => { const c = window.__app.column; return { cur: c.cur, max: c.max, band: c.pages.band, bh: c.pages.bh }; });
    await page.mouse.move(F.x + F.w / 2, F.y + F.h / 2);
    for (let i = 0; i < 3; i++) { await page.mouse.wheel(0, 240); await wait(650); await shot('scroll-' + i); }
    let cs = await colState();
    await page.evaluate(() => { const c = window.__app.column; c.scrollTo(c.pages.band + c.pages.bh / 2 - innerHeight / 2); });
    await wait(1800); await shot('band-ready');
    // pull the pearl strings
    const tas = await page.evaluate(() => { const r = document.getElementById('frame').getBoundingClientRect(); const t = window.__app.scenes[6].tasselPos(); return [r.left + t.x, r.top + t.y]; });
    await drag(tas[0], tas[1], tas[0], tas[1] + 130, 12, 'pull-mid-drag');
    await wait(450); await shot('curtain-opening');
    await wait(1800); await shot('band-open');
    // scratch the gold
    const fb = await page.evaluate(() => { const r = document.querySelector('#s6 .foil').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
    await page.mouse.move(fb.x + fb.w * 0.1, fb.y + fb.h * 0.2); await page.mouse.down();
    for (let row = 0; row < 5; row++) {
      const y = fb.y + fb.h * (0.15 + row * 0.18);
      for (let i = 0; i <= 10; i++) { await page.mouse.move(fb.x + fb.w * (row % 2 ? 0.95 - i * 0.085 : 0.05 + i * 0.085), y); await wait(14); }
      if (row === 1) await shot('scratching');
    }
    await page.mouse.up();
    await wait(1200); await shot('date-revealed');
    // on down to the date page
    await page.mouse.move(F.x + F.w / 2, F.y + F.h * 0.3);
    for (let i = 0; i < 3; i++) { await page.mouse.wheel(0, 260); await wait(450); }
    await page.evaluate(() => window.__app.column.scrollTo(1e6));
    await wait(1400); await shot('date-page');
    await wait(3200); await shot('s7-ready');
    cs = await colState();
    // style guide sheet
    const sgb = await page.evaluate(() => { const b = [...document.querySelectorAll('#s7 .pearl-btn')].pop().getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
    await page.mouse.click(sgb[0], sgb[1]); await wait(900); await shot('style-guide');
    await page.mouse.click(F.x + 30, F.y + 30); await wait(700);

    // ── past the bottom of the page: the lift doors close
    await page.mouse.move(F.x + F.w / 2, F.y + F.h * 0.3);
    await wait(900);
    for (let i = 0; i < 3 && (await page.evaluate(() => window.__app.current.id)) !== 8; i++) { await page.mouse.wheel(0, 260); await wait(60); }
    await until(() => window.__app.current.id === 8, null, 4000);
    await startSlow(0.3);
    await at(0.6, 'doors-closing', 0.3); await at(1.4, 'doors-closed', 0.3); await at(2.6, 'pull-back-mid', 0.3); await at(3.7, 's8-pulled-back', 0.3);
    await slow(1);
    await wait(3500); await shot('s8-ready');
    await until(() => !window.__app.busy, null, 8000).catch(() => {});
    await wait(800); await shot('s8-replay');

    // overlap / clipping checks on the final text
    const issues = await page.evaluate(() => {
      const out = [];
      const fr = document.getElementById('frame').getBoundingClientRect();
      document.querySelectorAll('#s8 .caps, #s8 .script').forEach((e) => {
        const r = e.getBoundingClientRect();
        if (r.left < fr.left - 1 || r.right > fr.right + 1) out.push('s8 text clipped: ' + e.textContent);
      });
      return out;
    });
    report.push({ size: `${w}x${h}`, interactiveMs: Math.round(tInteractive), errors, issues });
  } catch (e) {
    await shot('FAILED');
    report.push({ size: `${w}x${h}`, failed: String(e).slice(0, 400), errors });
  }
  await ctx.close();
}
await browser.close();
fs.writeFileSync(path.join(ROOT, 'qa', 'report.json'), JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1));
