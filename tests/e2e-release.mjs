import { launchTestBrowser, testSite } from './browser-support.mjs';
import { JOBS } from '../src/engineering.js';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';
import os from 'node:os';

// Run after npm run release. This suite uses Chromium's DevTools Protocol.
const engine = process.env.ORBIT_TEST_BROWSER || 'chromium';
if (!['chromium', 'edge', 'chrome'].includes(engine))
  throw new Error('Release checks require Chromium, Edge, or Chrome.');
const output = process.env.ORBIT_QA_DIR;
const here = fileURLToPath(new URL('../', import.meta.url));
const html = await readFile(path.join(here, 'dist/index.html'));
const zip = await readFile(path.join(here, 'dist/Orbit-Warden.zip'));
const digest = (data) => createHash('sha256').update(data).digest('hex');
if (output) await mkdir(output, { recursive: true });
const site = await testSite({
  url: process.env.ORBIT_TEST_URL,
  zipFile: path.join(here, 'dist/Orbit-Warden.zip'),
});
const base = site.url;
const observed = { base, browser: '', sha256: digest(html), cases: [], measurements: {} };
let browser;
const temp = await mkdtemp(path.join(os.tmpdir(), 'orbit-warden-test-'));
const errors = [],
  outbound = [],
  dialogs = [];
async function runCase(name, action) {
  await action();
  console.log('PASS', name);
  observed.cases.push(name);
}
async function newPage(context) {
  const p = await context.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('dialog', async (d) => {
    dialogs.push(d.type());
    await d.dismiss();
  });
  p.on('request', (req) => {
    const u = new URL(req.url());
    if (/^https?:$/.test(u.protocol) && u.origin !== new URL(base).origin) outbound.push(u.origin);
  });
  return p;
}
try {
  browser = await launchTestBrowser(engine, {
    software: true,
    executablePath: process.env.BROWSER_EXECUTABLE || process.env.ORBIT_BROWSER,
  });
  observed.browser = browser.version();
  const c = await browser.newContext({
    acceptDownloads: true,
    viewport: { width: 1366, height: 768 },
  });
  const p = await newPage(c);
  await runCase('network entry and ZIP exactly match the local release', async () => {
    const pageResponse = await p.goto(base);
    assert.equal(pageResponse.status(), 200);
    assert.equal(digest(await pageResponse.body()), digest(html));
    assert.match(pageResponse.headers()['content-type'], /text\/html/);
    const zipped = await c.request.get(new URL('Orbit-Warden.zip', base).href);
    assert.equal(zipped.status(), 200);
    assert.equal(digest(await zipped.body()), digest(zip));
    await p.getByRole('button', { name: 'Engineering', exact: true }).waitFor();
  });
  const offlineFile = path.join(temp, 'Orbit Warden.html');
  await runCase('header download is an exact standalone game and opens offline', async () => {
    const [download] = await Promise.all([
      p.waitForEvent('download'),
      p.locator('#download').click(),
    ]);
    assert.equal(download.suggestedFilename(), 'Orbit Warden.html');
    await download.saveAs(offlineFile);
    assert.equal(digest(await readFile(offlineFile)), digest(html));
    const offline = await browser.newContext({
      offline: true,
      viewport: { width: 1024, height: 768 },
    });
    const tab = await newPage(offline);
    await tab.goto(pathToFileURL(offlineFile).href);
    assert.equal(await tab.locator('#total').textContent(), '160');
    await tab.getByRole('button', { name: 'Engineering', exact: true }).click();
    await tab.getByRole('button', { name: 'Test design' }).click();
    await tab.getByRole('button', { name: 'Deploy', exact: true }).click();
    await tab.getByRole('button', { name: 'Fast forward' }).click();
    await tab.getByText('Mission complete', { exact: true }).waitFor({ timeout: 20000 });
    await offline.close();
  });
  await runCase(
    'repeated opening and closing releases dialogs, canvases and DOM nodes',
    async () => {
      const start = await p.evaluate(() => ({
        elements: document.querySelectorAll('*').length,
        canvases: document.querySelectorAll('canvas').length,
      }));
      for (let i = 0; i < 12; i++) {
        await p.locator('#engineering').click();
        await p.locator('[data-id="close"]').click();
        await p.locator('#guide').click();
        await p.keyboard.press('Escape');
        await p.locator('#cascade').click();
        await p.keyboard.press('Escape');
      }
      await p.waitForFunction(() => !document.querySelector('dialog'));
      const end = await p.evaluate(() => ({
        elements: document.querySelectorAll('*').length,
        canvases: document.querySelectorAll('canvas').length,
      }));
      assert.deepEqual(end, start);
      observed.measurements.modalCycles = 36;
    },
  );
  await runCase('audio activation, muting, enter and exit full screen', async () => {
    await p.locator('#sound').click();
    assert.equal(await p.locator('#sound').getAttribute('aria-pressed'), 'true');
    await p.locator('#sound').click();
    assert.equal(await p.locator('#sound').getAttribute('aria-pressed'), 'false');
    if (await p.locator('#fullscreen').isVisible()) {
      await p.locator('#fullscreen').click();
      await p.waitForFunction(() => document.fullscreenElement !== null);
      await p.locator('#fullscreen').click();
      await p.waitForFunction(() => document.fullscreenElement === null);
    }
  });
  await runCase(
    'saved-game corruption and storage denial leave all missions playable',
    async () => {
      for (const mode of ['malformed', 'denied']) {
        const ctx = await browser.newContext({ viewport: { width: 1000, height: 620 } });
        await ctx.addInitScript((mode) => {
          if (mode === 'denied')
            for (const id of ['getItem', 'setItem'])
              Object.defineProperty(Storage.prototype, id, {
                value: () => {
                  throw new DOMException('Storage denied', 'SecurityError');
                },
              });
          else localStorage.setItem('orbit-warden-flight-log-v1', '{{broken');
        }, mode);
        const tab = await newPage(ctx);
        await tab.goto(base);
        await tab.locator('#mission-card').click();
        await tab.getByRole('button', { name: 'Test design' }).click();
        await tab.getByRole('button', { name: 'Deploy', exact: true }).click();
        await tab.getByRole('button', { name: 'Fast forward' }).click();
        await tab.getByText('Mission complete', { exact: true }).waitFor();
        assert.equal((await tab.locator('[data-id=log]').innerText()).trim(), '1 / ' + JOBS.length);
        await ctx.close();
      }
    },
  );
  await runCase('live window resizing keeps flight controls and results operable', async () => {
    await p.locator('#mission-card').click();
    await p.getByRole('button', { name: 'Test design' }).click();
    await p.getByRole('button', { name: 'Deploy', exact: true }).click();
    for (const [width, height] of [
      [1280, 720],
      [320, 640],
      [768, 1024],
      [683, 384],
      [1366, 768],
    ]) {
      await p.setViewportSize({ width, height });
      const ok = await p.evaluate(() => {
        const el = document.querySelector('.bay-scroll'),
          b = document.querySelector('.bay');
        return (
          el.scrollWidth <= el.clientWidth + 1 &&
          b.scrollWidth <= b.clientWidth + 1 &&
          document.documentElement.scrollWidth <= innerWidth + 1
        );
      });
      assert(ok, 'horizontal overflow at ' + width + ' × ' + height);
    }
    await p.getByRole('button', { name: 'Fast forward' }).click();
    await p.getByText('Mission complete', { exact: true }).waitFor({ timeout: 20000 });
    await p.locator('[data-id=close]').click();
  });
  await runCase('software graphics under 4× CPU slowdown remains interactive', async () => {
    const cdp = await c.newCDPSession(p);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await p.setViewportSize({ width: 1280, height: 720 });
    await p.locator('#scenario-toggle').click();
    await p.getByRole('button', { name: 'Fragment cloud', exact: true }).click();
    await p.getByRole('button', { name: '1 day', exact: true }).click();
    await p.locator('#zoom-in').click();
    await p.locator('#home').click();
    await p.locator('button[data-speed="600"]').click();
    const frameTimes = await p.evaluate(
      () =>
        new Promise((resolve) => {
          const values = [];
          let before = 0;
          const sample = (now) => {
            if (before) values.push(now - before);
            before = now;
            if (values.length >= 75) resolve(values);
            else requestAnimationFrame(sample);
          };
          requestAnimationFrame(sample);
        }),
    );
    frameTimes.sort((a, b) => a - b);
    observed.measurements.softwareCpu4xMedianFrameMs = +frameTimes[37].toFixed(1);
    observed.measurements.softwareCpu4xP95FrameMs = +frameTimes[71].toFixed(1);
    await p.locator('#play').click();
    assert.equal(await p.locator('#play').getAttribute('aria-label'), 'Play time');
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await cdp.detach();
  });
  await runCase(
    'no runtime exceptions, browser prompts, or third-party network requests',
    async () => {
      assert.deepEqual(errors, []);
      assert.deepEqual(dialogs, []);
      assert.deepEqual(outbound, []);
    },
  );
  await c.close();
} finally {
  await browser?.close();
  await site.close();
  await rm(temp, { recursive: true, force: true });
  observed.errors = errors;
  observed.finishedUtc = new Date().toISOString();
  if (output)
    await writeFile(
      path.join(output, 'release-checks.json'),
      JSON.stringify(observed, null, 2) + '\n',
    );
}
