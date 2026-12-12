// Run with node tests/e2e-observatory.mjs after node build.mjs.
// Optional ORBIT_TEST_BROWSER=chromium|webkit|edge|chrome, OBS_MOBILE=1,
// OBS_CPU=1, ORBIT_TEST_URL and OBS_ARTIFACT_DIR for different release environments.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { launchTestBrowser } from './browser-support.mjs';
import { createScenario } from '../src/physics.js';

const engine = process.env.ORBIT_TEST_BROWSER || process.env.OBS_ENGINE || 'chromium';
const mobile = process.env.OBS_MOBILE === '1';
const cpu = process.env.OBS_CPU === '1';
const url =
  process.env.ORBIT_TEST_URL ||
  process.env.OBS_URL ||
  new URL('../dist/index.html', import.meta.url).href;
const output = process.env.OBS_ARTIFACT_DIR;
const browser = await launchTestBrowser(engine, {
  software: cpu,
  executablePath:
    process.env.BROWSER_EXECUTABLE ||
    (engine === 'webkit' ? process.env.OBS_WEBKIT_PATH : undefined),
});
const context = await browser.newContext({
  viewport: mobile ? { width: 320, height: 568 } : { width: 1280, height: 720 },
  hasTouch: mobile,
  isMobile: mobile,
  deviceScaleFactor: mobile ? 2 : 1,
  offline: engine !== 'webkit' && url.startsWith('file:'),
  reducedMotion: 'reduce',
});
// Playwright WebKit's offline switch also blocks file navigation. Block network routes directly.
if (engine === 'webkit' && url.startsWith('file:'))
  await context.route(/^https?:/, (route) => route.abort());
const page = await context.newPage();
const failures = [],
  unexpectedRequests = [],
  checkpoints = [];
const info = { engine, version: browser.version(), mobile, cpu, url, checkpoints };
const $ = (s) => page.locator(s);
page.setDefaultTimeout(6000);
page.on('pageerror', (error) => failures.push(error.message));
page.on('request', (request) => {
  if (request.resourceType() !== 'document' && /^https?:/.test(request.url()))
    unexpectedRequests.push(request.url());
});
const check = (name) => {
  checkpoints.push(name);
  console.log(engine, mobile ? 'touch' : 'desktop', name);
};
const action = async (locator) => {
  if (typeof locator === 'string') locator = $(locator);
  if (mobile) await locator.tap();
  else await locator.click();
};
const textAt = async (selector) => (await $(selector).innerText()).trim();
const wait = (fn, arg) => page.waitForFunction(fn, arg, { timeout: 7000 });
const hasText = (selector, expected) =>
  wait(
    ([sel, val]) => document.querySelector(sel)?.textContent.trim() === val,
    [selector, expected],
  );
const focused = (selector) => wait((sel) => document.activeElement.matches(sel), selector);
async function capture(label) {
  if (output) await page.screenshot({ path: path.join(output, label + '.png'), fullPage: true });
}
async function snapshot() {
  // A browser click can schedule a repaint for the next animation frame.
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
  return $('#globe canvas:last-child').evaluate((c) => {
    const pixels = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    const tiles = new Array(12 * 12).fill(0);
    for (let y = 0; y < c.height; y += 2) {
      for (let x = 0; x < c.width; x += 2) {
        const tile = Math.floor((12 * y) / c.height) * 12 + Math.floor((12 * x) / c.width);
        tiles[tile] += pixels[4 * (y * c.width + x) + 3];
      }
    }
    return tiles;
  });
}
// Independent canvas backends can differ by one alpha level after rereading pixels.
async function compareFrame(expected, same) {
  const actual = await snapshot();
  const error =
    actual.reduce((n, a, i) => n + Math.abs(a - expected[i]), 0) /
    Math.max(
      1,
      expected.reduce((a, b) => a + b, 0),
    );
  assert.ok(
    same ? error < 0.003 : error > 0.01,
    'Render comparison ' + error + ' (same=' + same + ')',
  );
}
async function bounds() {
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    'horizontal overflow',
  );
  const speed = await $('#speed-buttons [data-speed="1"]').boundingBox();
  assert.ok(speed.width >= 24 && speed.height >= 24, 'unusable warp target');
}
async function openScenario(id) {
  await action('#scenario-toggle');
  await action('#scenario-menu [data-scenario=' + id + ']');
}
async function pickGlyph() {
  const box = await $('#globe').boundingBox(),
    scale = Math.min(box.width * 0.365, box.height * 0.35);
  const lon = (-23 * Math.PI) / 180,
    lat = -lon,
    c = Math.cos(lon),
    s = Math.sin(lon),
    h = Math.cos(lat),
    v = Math.sin(lat);
  const axes = [
    [-s, c, 0],
    [-c * v, -s * v, h],
    [c * h, s * h, v],
  ];
  const world = createScenario('watch');
  const objects = world.objects
    .map((o) => {
      const [x, y, z] = axes.map(
        (axis) => axis.reduce((sum, value, index) => sum + value * o.position[index], 0) / 6371,
      );
      return {
        o,
        x: box.width / 2 + scale * x,
        y: box.height / 2 - scale * y,
        visible: x * x + y * y >= 1 || z >= Math.sqrt(Math.max(0, 1 - x * x - y * y)),
      };
    })
    .filter((o) => o.visible);
  const t = objects.find(
    (p) =>
      p.o.id !== world.focusId &&
      p.o.kind === 'satellite' &&
      p.x > 55 &&
      p.x < box.width - 50 &&
      p.y > 80 &&
      p.y < box.height - 80 &&
      objects.every((n) => n === p || Math.hypot(n.x - p.x, n.y - p.y) > 14),
  );
  assert.ok(t);
  const canvas = $('#globe canvas:last-child');
  if (mobile) await canvas.tap({ position: { x: t.x, y: t.y } });
  else await canvas.click({ position: { x: t.x, y: t.y } });
  await hasText('#obj-name', t.o.name);
}
try {
  if (output) await fs.mkdir(output, { recursive: true });
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  await hasText('#total', '160');
  await hasText('#obj-name', 'Kestrel-1');
  await hasText('#run-state', 'Paused');
  await bounds();
  assert.equal(await textAt('#clock'), '00:00:00');
  assert.match(await $('#legend').ariaSnapshot(), /Active satellites 28/);
  assert.match(await $('#legend').ariaSnapshot(), /Debris fragments 118/);
  assert.match(await $('#legend').ariaSnapshot(), /Inactive craft 14/);
  const fake = await $('#globe canvas:nth-child(2)').evaluate((c) => c.getContext('2d') !== null);
  info.softwareRenderer = fake;
  if (cpu) assert.equal(fake, true);
  await capture('watch');
  await pickGlyph();
  check('entry, census, reduced motion, picking a visible glyph');

  await action('#reset');
  await hasText('#obj-name', 'Kestrel-1');
  const initial = await snapshot();
  const canvas = $('#globe canvas:last-child');
  await canvas.focus();
  await page.keyboard.press('ArrowRight');
  await compareFrame(initial, false);
  await page.keyboard.press('Home');
  await compareFrame(initial, true);
  await page.keyboard.press('+');
  await compareFrame(initial, false);
  await action('#home');
  await compareFrame(initial, true);
  const boundsCanvas = await canvas.boundingBox();
  if (mobile && engine !== 'webkit') {
    const cdp = await context.newCDPSession(page);
    const x = boundsCanvas.x + boundsCanvas.width / 2,
      y = boundsCanvas.y + boundsCanvas.height / 2;
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [
        { x: x - 30, y, id: 4 },
        { x: x + 30, y, id: 7 },
      ],
    });
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [
        { x: x - 60, y, id: 4 },
        { x: x + 60, y, id: 7 },
      ],
    });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
    await compareFrame(initial, false);
    await action('#home');
    check('two-finger pinch on a touch viewport');
  } else {
    const x = boundsCanvas.x + boundsCanvas.width * 0.5,
      y = boundsCanvas.y + boundsCanvas.height * 0.5;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 53, y + 21, { steps: 5 });
    await page.mouse.up();
    await compareFrame(initial, false);
    await action('#home');
  }
  await action('#tracks');
  await compareFrame(initial, false);
  await action('#tracks');
  for (let i = 0; i < 7; i++) await action('#zoom-in');
  const maximum = await snapshot();
  await action('#zoom-in');
  await compareFrame(maximum, true);
  for (let i = 0; i < 15; i++) await action('#zoom-out');
  const minimum = await snapshot();
  await action('#zoom-out');
  await compareFrame(minimum, true);
  await action('#home');
  await compareFrame(initial, true);
  check('rotation, zoom limits, orbit paths and exact camera reset');

  for (const k of ['spent', 'debris', 'satellite']) await action('#legend [data-kind=' + k + ']');
  await hasText('#obj-name', 'No selection');
  await hasText('#velocity', '—');
  await $('#object-anchor').waitFor({ state: 'hidden' });
  await action('#objects');
  const input = $('#object-menu input');
  await input.fill('no such object');
  assert.equal(await textAt('.object-list'), 'No matching objects');
  await input.fill('  kEsTrEl-1  ');
  await input.press('Enter');
  await hasText('#obj-name', 'Kestrel-1');
  await focused('#objects');
  assert.equal(await $('#legend [data-kind=satellite]').getAttribute('aria-pressed'), 'true');
  await $('#object-anchor').waitFor({ state: 'visible' });
  await action('#objects');
  await input.fill('Metal shard');
  await input.press('ArrowDown');
  await focused('.object-list button');
  await page.keyboard.press('End');
  const last = await page.evaluate(() => document.activeElement.textContent);
  await page.keyboard.press('Home');
  assert.notEqual(await page.evaluate(() => document.activeElement.textContent), last);
  await page.keyboard.press('ArrowUp');
  assert.equal(await page.evaluate(() => document.activeElement.textContent), last);
  await page.keyboard.press('Enter');
  await hasText('#obj-name', last);
  await action('#objects');
  await input.fill('Kestrel');
  await input.press('Tab');
  await focused('.object-list button');
  await page.keyboard.press('Tab');
  await $('#object-menu').waitFor({ state: 'hidden' });
  await action('#objects');
  await input.press('Escape');
  await focused('#objects');
  check(
    'catalogue, missing matches, roving focus, unique Enter, filter auto-restore and dismissal',
  );

  await action('#reset');
  await action('#speed-buttons [data-speed="600"]');
  await wait(() => document.querySelector('#clock').textContent !== '00:00:00');
  await action('#play');
  await hasText('#run-state', 'Paused');
  await page.waitForTimeout(220);
  const pausedClock = await textAt('#clock');
  await page.waitForTimeout(320);
  assert.equal(await textAt('#clock'), pausedClock);
  await action('#sound');
  assert.equal(await $('#sound').getAttribute('aria-pressed'), 'true');
  await action('#sound');
  assert.equal(await $('#sound').getAttribute('aria-pressed'), 'false');
  if (!mobile && (await $('#fullscreen').isVisible())) {
    await action('#fullscreen');
    await wait(
      () => document.fullscreenElement !== null || !document.querySelector('#toast').hidden,
    );
    if (await page.evaluate(() => !!document.fullscreenElement)) {
      await action('#fullscreen');
      await wait(() => !document.fullscreenElement);
      check('fullscreen enter and exit');
    } else assert.equal(await $('#toast').isVisible(), true);
  }
  check('play, pause, high time warp and audio switch');

  await $('#guide').focus();
  await page.keyboard.press('Enter');
  await focused('#guide-tab-guide');
  await page.keyboard.press('ArrowRight');
  await focused('#guide-tab-cascade');
  assert.equal(await $('#guide-panel').getAttribute('aria-labelledby'), 'guide-tab-cascade');
  const slider = $('#guide-slider');
  await slider.focus();
  await slider.press('Home');
  await hasText('#guide-unmanaged', '120');
  await hasText('#guide-managed', '120');
  await slider.press('End');
  await hasText('#guide-unmanaged', '485');
  await hasText('#guide-managed', '192');
  assert.match(await slider.getAttribute('aria-valuetext'), /50/);
  await action('.guide-details summary');
  assert.equal(await $('#guide-experiment').isVisible(), true);
  await capture('cascade');
  await action('#guide-tab-model');
  assert.match(await textAt('#guide-panel'), /two-body/);
  assert.equal(await $('#guide-panel a').count(), 4);
  assert.ok(
    await $('#guide-panel a').evaluateAll((a) =>
      a.every((x) => x.target === '_blank' && x.rel.includes('noopener') && /^https:/.test(x.href)),
    ),
  );
  await page.keyboard.press('Escape');
  await focused('#guide');
  // Native dialog close events are queued. Reopening within the same task must keep the new session.
  await page.evaluate(() => {
    const trigger = document.querySelector('#guide');
    trigger.click();
    document.querySelector('dialog[open]').close();
    trigger.click();
  });
  await page.waitForTimeout(80);
  assert.equal(await $('dialog[open] #guide-tab-guide').count(), 1);
  assert.equal(await $('dialog.orbit-guide').count(), 1);
  await action('dialog[open] #guide-panel [data-scenario=cloud]');
  await hasText('#scenario-title', 'Fragment cloud');
  await action('#scenario-actions button:has-text("Start")');
  const cloud0 = await snapshot();
  for (const [label, t] of [
    ['1 h', '01:00:00'],
    ['6 h', '06:00:00'],
    ['1 day', '1d 00:00:00'],
  ]) {
    await action($('#scenario-actions button').getByText(label, { exact: true }));
    await hasText('#clock', t);
  }
  await compareFrame(cloud0, false);
  await bounds();
  await capture('cloud');
  check('guide tabs, keyboard timeline, sources, focus return and all breakup presets');

  await openScenario('clean');
  await hasText('#total', '129');
  await hasText('#obj-name', 'Pip-2');
  await action('#scenario-actions button');
  await action('#speed-buttons [data-speed="600"]');
  await action('#objects');
  await input.fill('pip');
  await page.waitForFunction(() => document.querySelector('#total').textContent === '128', null, {
    timeout: 18000,
  });
  assert.equal(await textAt('.object-list'), 'No matching objects');
  assert.equal(await input.inputValue(), 'pip');
  await input.fill('');
  assert.equal(await $('.object-list button').count(), 128);
  assert.equal(await $('.object-list button').filter({ hasText: 'Pip-2' }).count(), 0);
  await input.press('Escape');
  await action('#reset');
  await hasText('#total', '129');
  await hasText('#obj-name', 'Pip-2');
  await openScenario('watch');
  await hasText('#total', '160');
  await hasText('#clock', '00:00:00');
  check('complete disposal, live catalogue removal, replay and return to watch');

  if (!fake) {
    const lost = await $('#globe canvas:nth-child(2)').evaluate((c) => {
      const gl = c.getContext('webgl');
      const ext = gl?.getExtension('WEBGL_lose_context');
      if (!ext) return false;
      ext.loseContext();
      return true;
    });
    if (lost) {
      await wait(
        () => document.querySelector('#globe canvas:nth-child(2)').getContext('2d') !== null,
      );
      await action('#zoom-in');
      await action('#home');
      await pickGlyph();
      check('live GPU context loss recovers into pickable software Earth');
    }
  }
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.reload();
  await hasText('#run-state', 'Running');
  await wait(() => document.querySelector('#clock').textContent !== '00:00:00');
  await action('#guide');
  await page.waitForTimeout(200);
  const dialogClock = await textAt('#clock');
  await page.waitForTimeout(300);
  assert.equal(await textAt('#clock'), dialogClock);
  await page.keyboard.press('Escape');
  await wait((t) => document.querySelector('#clock').textContent !== t, dialogClock);
  check('ordinary autoplay, implicit pause with the notebook open and resume');
  assert.deepEqual(failures, []);
  assert.deepEqual(unexpectedRequests, []);
  check('no page exceptions or external runtime dependencies');
} finally {
  if (output) {
    await fs.mkdir(output, { recursive: true });
    await fs.writeFile(
      path.join(output, 'results.json'),
      JSON.stringify({ ...info, failures, unexpectedRequests }, null, 2),
    );
  }
  await browser.close();
}
