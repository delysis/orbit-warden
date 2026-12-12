// Run after npm run build. Optional ORBIT_TEST_BROWSER=chromium|firefox|edge|chrome.
// ORBIT_TEST_URL tests a hosted copy; QA_ARTIFACTS records screenshots and a report.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { launchTestBrowser, releaseFile, testSite } from './browser-support.mjs';
import { evaluateDesign, JOBS, SIZES, TECHNOLOGIES } from '../src/engineering.js';

const engine = process.env.ORBIT_TEST_BROWSER || process.env.ENGINE || 'chromium';
const gameFile = resolve(process.env.GAME_FILE || releaseFile);
const artifacts = process.env.QA_ARTIFACTS;
const report = { engine, checks: [], failures: [], browserErrors: [] };
const button = (p, name) => p.getByRole('button', { name, exact: true });
const field = (p, id) => p.locator('.bay [data-id="' + id + '"]');
const visibleButton = async (p, name) => assert(await button(p, name).isVisible(), name);
// Add one known working design per new mission. Extra working sizes belong in passing below.
const missions = [
  ['pip', 'sail', 'standard'],
  ['relay', 'tether', 'standard'],
  ['parcel', 'dock', 'compact'],
  ['tumbler', 'arm', 'large'],
  ['cloudwatch', 'propulsion', 'standard'],
  ['drum', 'net', 'standard'],
];
const passing = new Set([
  ...missions.map((m) => m.join('/')),
  'relay/tether/compact',
  'parcel/dock/standard',
]);
const missionCount = JOBS.length;
const badgeScore = (earned) => earned + ' / ' + missionCount;
assert.deepEqual(
  new Set(missions.map(([id]) => id)),
  new Set(JOBS.map((job) => job.id)),
  'Each mission needs one working design fixture.',
);
const designCount = JOBS.length * TECHNOLOGIES.length * SIZES.length;
async function openBay(page) {
  await button(page, 'Engineering').click();
  await field(page, 'jobs').waitFor();
}
async function choose(page, job, kit, size) {
  await field(page, 'jobs').selectOption(job);
  await page.locator('.bay [data-tech="' + kit + '"]').click();
  await page.locator('.bay [data-size="' + size + '"]').click();
}
async function testDesign(page) {
  await button(page, 'Test design').click();
}
async function fly(page, custom = false) {
  await testDesign(page);
  await button(page, 'Deploy').click();
  await button(page, 'Fast forward').click();
  const feedback = field(page, 'feedback').getByText(
    custom ? 'Trial complete' : 'Mission complete',
    { exact: true },
  );
  await feedback.waitFor({ timeout: 18000 });
  await page.waitForFunction(() =>
    document.querySelector('[data-id="bench-scale"]').textContent.includes('120 km'),
  );
}
async function run(label, fn) {
  try {
    await fn();
    report.checks.push(label);
    console.log('PASS', label);
  } catch (e) {
    report.failures.push({ label, error: e.stack });
    console.error('FAIL', label, e.message);
  }
}
async function nav(page, url) {
  page.on('pageerror', (e) => report.browserErrors.push(String(e)));
  await page.goto(url);
  await openBay(page);
}
async function closeBay(page) {
  await button(page, 'Close engineering bay').click();
  await page.locator('.bay').waitFor({ state: 'detached' });
}
async function pressActive(page, label) {
  assert.equal(await page.evaluate(() => document.activeElement.textContent.trim()), label);
}
function durationNumber(text) {
  return Number(text.replace(/[^\d.]/g, ''));
}
const remoteUrl = process.env.ORBIT_TEST_URL || process.env.GAME_URL;
let site, browser;
try {
  if (artifacts) await mkdir(artifacts, { recursive: true });
  site = await testSite({ url: remoteUrl, htmlFile: gameFile });
  const gameURL = site.url;
  browser = await launchTestBrowser(engine, {
    software: true,
    executablePath: process.env.BROWSER_EXECUTABLE,
  });
  report.version = browser.version();
  report.gameURL = gameURL;
  async function inContext(options, fn) {
    const context = await browser.newContext(options);
    try {
      await fn(context);
    } finally {
      await context.close();
    }
  }
  await run(
    designCount +
      ' design decisions, ' +
      passing.size +
      ' valid builds, explicit failure reasons and ' +
      missionCount +
      ' flown missions',
    async () => {
      await inContext({ viewport: { width: 1366, height: 830 } }, async (context) => {
        const page = await context.newPage();
        await nav(page, gameURL);
        for (const [j, winningTech, winningSize] of missions) {
          await field(page, 'jobs').selectOption(j);
          for (const { id: tech } of TECHNOLOGIES) {
            await page.locator('[data-tech=' + tech + ']').click();
            for (const size of SIZES) {
              await page.locator('[data-size=' + size + ']').click();
              await testDesign(page);
              if (passing.has([j, tech, size].join('/'))) await visibleButton(page, 'Deploy');
              else {
                assert.equal(await button(page, 'Deploy').count(), 0);
                const reasons = await field(page, 'feedback').locator('li').allTextContents();
                assert(reasons.length > 0 && reasons.every((t) => t.length > 20));
                await button(page, 'Revise design').click();
                assert.equal(
                  await page
                    .locator('[data-tech=' + tech + ']')
                    .evaluate((el) => document.activeElement === el),
                  true,
                );
              }
            }
          }
          await choose(page, j, winningTech, winningSize);
          await fly(page);
          const n = missions.findIndex(([id]) => id === j) + 1;
          assert.equal((await field(page, 'log').innerText()).trim(), badgeScore(n));
          assert.match(
            await field(page, 'log').getAttribute('aria-label'),
            new RegExp(badgeScore(n)),
          );
        }
        await page.reload();
        await openBay(page);
        await field(page, 'log').click();
        assert.equal(await field(page, 'log').getAttribute('aria-expanded'), 'true');
        assert.equal(await field(page, 'flight-log').locator(':scope > div').count(), missionCount);
        assert(!(await field(page, 'flight-log').innerText()).includes('Open'));
        await field(page, 'log').click();
        assert.equal(await field(page, 'log').getAttribute('aria-expanded'), 'false');
      });
    },
  );
  await run(
    'keyboard rotation and reset, keyboard-only flight, paused reopening and independent drafts',
    async () => {
      await inContext({ viewport: { width: 1000, height: 680 } }, async (context) => {
        const p = await context.newPage();
        await nav(p, gameURL);
        await choose(p, 'tumbler', 'arm', 'large');
        const canvas = field(p, 'bench'),
          image = () => canvas.evaluate((el) => el.toDataURL());
        await canvas.focus();
        const initial = await image();
        await p.keyboard.press('ArrowRight');
        assert.notEqual(await image(), initial);
        await p.keyboard.press('Home');
        assert.equal(await image(), initial);
        await button(p, 'Test design').focus();
        await p.keyboard.press('Enter');
        await pressActive(p, 'Deploy');
        await p.keyboard.press('Enter');
        await pressActive(p, 'Pause');
        await p.waitForFunction(
          () => document.querySelector('[data-id="flight-progress"]').value > 0.05,
        );
        await p.keyboard.press('Enter');
        await pressActive(p, 'Resume');
        const progress = await field(p, 'flight-progress').evaluate((el) => el.value);
        await p.waitForTimeout(170);
        assert.equal(await field(p, 'flight-progress').evaluate((el) => el.value), progress);
        await p.keyboard.press('Escape');
        await p.locator('.bay').waitFor({ state: 'detached' });
        await openBay(p);
        await pressActive(p, 'Resume');
        assert.equal(await field(p, 'jobs').inputValue(), 'tumbler');
        assert.equal(await p.locator('[data-tech=arm]').getAttribute('aria-pressed'), 'true');
        assert.equal(await p.locator('[data-size=large]').getAttribute('aria-pressed'), 'true');
        assert.equal(await field(p, 'flight-progress').evaluate((el) => el.value), progress);
        await closeBay(p);
        await p.locator('#mission-card').click();
        assert.equal(await field(p, 'jobs').inputValue(), 'pip');
        await field(p, 'jobs').selectOption('tumbler');
        await visibleButton(p, 'Resume');
        await button(p, 'Resume').focus();
        await p.keyboard.press('Enter');
        await pressActive(p, 'Pause');
        await p.keyboard.press('Tab');
        await pressActive(p, 'Fast forward');
        await p.keyboard.press('Enter');
        await pressActive(p, 'Normal speed');
        await field(p, 'feedback')
          .getByText('Mission complete', { exact: true })
          .waitFor({ timeout: 15000 });
        assert(await p.evaluate(() => !!document.activeElement.closest('[data-id="actions"]')));
        await closeBay(p);
        assert(await p.locator('#mission-card').evaluate((el) => document.activeElement === el));
      });
    },
  );
  await run(
    'custom conditions yield physical trends, preserve deadlines, and return to official settings',
    async () => {
      await inContext({ viewport: { width: 1200, height: 840 } }, async (c) => {
        const p = await c.newPage();
        await nav(p, gameURL);
        await choose(p, 'pip', 'sail', 'standard');
        const nominal = durationNumber(await field(p, 'duration').innerText());
        await field(p, 'custom').locator('summary').click();
        await field(p, 'air').selectOption('2');
        const dense = durationNumber(await field(p, 'duration').innerText());
        assert(Math.abs(dense * 2 - nominal) < 0.2);
        await field(p, 'air').selectOption('.5');
        assert(
          Math.abs(durationNumber(await field(p, 'duration').innerText()) / 2 - nominal) < 0.2,
        );
        await field(p, 'alt').focus();
        await p.keyboard.press('End');
        assert.equal(await field(p, 'alt').inputValue(), '800');
        await testDesign(p);
        assert.match(await field(p, 'feedback').innerText(), /Deadline/);
        await field(p, 'restore').click();
        assert.equal(durationNumber(await field(p, 'duration').innerText()), nominal);
        await field(p, 'mass').focus();
        await p.keyboard.press('ArrowRight');
        await field(p, 'air').selectOption('2');
        await closeBay(p);
        await openBay(p);
        assert.equal(await field(p, 'mass').inputValue(), '33');
        assert.equal(await field(p, 'air').inputValue(), '2');
        await fly(p, true);
        assert.equal((await field(p, 'log').innerText()).trim(), badgeScore(0));
        await button(p, 'Try another design').click();
        await field(p, 'restore').click();
        await fly(p);
        assert.equal((await field(p, 'log').innerText()).trim(), badgeScore(1));
      });
    },
  );
  await run('concurrently open tabs retain distinct badges and load legacy records', async () => {
    await inContext({ viewport: { width: 1280, height: 800 } }, async (c) => {
      await c.addInitScript(() => {
        if (!localStorage.getItem('qa-seeded')) {
          localStorage.setItem('qa-seeded', '1');
          localStorage.setItem(
            'orbit-warden-flight-log-v1',
            JSON.stringify({
              drum: { techId: 'net', size: 'standard', days: 11.8 },
              parcel: { techId: 'invalid', size: 'standard', days: -2 },
            }),
          );
        }
      });
      const a = await c.newPage(),
        b = await c.newPage();
      await nav(a, gameURL);
      await nav(b, gameURL);
      await choose(a, 'pip', 'sail', 'standard');
      await fly(a);
      await choose(b, 'relay', 'tether', 'standard');
      await fly(b);
      await a.waitForFunction(
        (score) => document.querySelector('[data-id="log"]').textContent.includes(score),
        badgeScore(3),
      );
      await a.reload();
      await openBay(a);
      assert.equal((await field(a, 'log').innerText()).trim(), badgeScore(3));
      assert(
        await a.evaluate(() => localStorage.getItem('orbit-warden-flight-log-v1').includes('drum')),
      );
    });
  });
  await run(
    'denied storage still allows missions and retains session badge; damaged data recovers',
    async () => {
      for (const denied of [true, false])
        await inContext({}, async (c) => {
          await c.addInitScript(
            ({ denied }) => {
              if (denied)
                for (const name of ['getItem', 'setItem'])
                  Object.defineProperty(Storage.prototype, name, {
                    value: () => {
                      throw new DOMException('Blocked storage', 'SecurityError');
                    },
                  });
              else {
                localStorage.setItem('orbit-warden-flight-log-v1', 'broken');
                localStorage.setItem('orbit-warden-flight-log-v1:pip', '[');
              }
            },
            { denied },
          );
          const p = await c.newPage();
          await nav(p, gameURL);
          await fly(p);
          await closeBay(p);
          await openBay(p);
          assert.equal((await field(p, 'log').innerText()).trim(), badgeScore(1));
        });
    },
  );
  await run(
    'phone/landscape reflow, failure feedback and actions fit the visible dialog',
    async () => {
      await inContext({ viewport: { width: 320, height: 640 }, hasTouch: true }, async (c) => {
        const p = await c.newPage();
        await nav(p, gameURL);
        for (const [w, h] of [
          [320, 640],
          [390, 844],
          [640, 320],
          [768, 640],
        ]) {
          await p.setViewportSize({ width: w, height: h });
          await choose(p, 'tumbler', 'dock', 'large');
          await testDesign(p);
          const dims = await p.locator('.bay').evaluate((d) => {
            const scroller = d.querySelector('.bay-scroll'),
              box = d.getBoundingClientRect(),
              button = d.querySelector('[data-id=actions] button').getBoundingClientRect();
            return {
              outer: document.documentElement.scrollWidth - innerWidth,
              inner: scroller.scrollWidth - scroller.clientWidth,
              buttonWithin: button.top >= box.top && button.bottom <= box.bottom + 1,
              box: box.toJSON(),
            };
          });
          assert(
            dims.outer <= 1 && dims.inner <= 1 && dims.buttonWithin,
            JSON.stringify({ w, h, ...dims }),
          );
          await visibleButton(p, 'Revise design');
          if (artifacts)
            await p.screenshot({
              path: resolve(artifacts, engine + '-' + w + 'x' + h + '-failed.png'),
            });
          await button(p, 'Revise design').click();
        }
        await p.setViewportSize({ width: 320, height: 640 });
        await choose(p, 'pip', 'sail', 'standard');
        await fly(p);
        assert.equal((await field(p, 'log').innerText()).trim(), badgeScore(1));
        if (artifacts)
          await p.screenshot({ path: resolve(artifacts, engine + '-320-complete.png') });
      });
    },
  );
  await run(
    'spacecraft pictures agree with the modeled deployment, towing, and coasting stages',
    async () => {
      await inContext({ viewport: { width: 1100, height: 820 } }, async (context) => {
        const page = await context.newPage();
        const epoch = new Date('2025-03-21T00:00:00Z');
        await page.clock.install({ time: epoch });
        await page.clock.pauseAt(new Date(epoch.getTime() + 1000));
        await page.goto(gameURL);
        await page.locator('#engineering').dispatchEvent('click');
        await page.clock.runFor(48);
        const snapshot = () => field(page, 'bench').evaluate((canvas) => canvas.toDataURL());
        for (const [job, tech, size] of missions) {
          await field(page, 'jobs').evaluate((el, v) => {
            el.value = v;
            el.dispatchEvent(new Event('change'));
          }, job);
          await page.locator('[data-tech=' + tech + ']').dispatchEvent('click');
          await page.locator('[data-size=' + size + ']').dispatchEvent('click');
          await button(page, 'Test design').dispatchEvent('click');
          await button(page, 'Deploy').dispatchEvent('click');
          await page.clock.runFor(48);
          const first = await snapshot();
          const design = evaluateDesign(job, tech, size);
          const service = design.job.phase === 'service';
          const closureMs = service ? (9000 * design.stages[1].day) / design.durationDays : 0;
          const checkpoint = Math.max(620, Math.ceil(closureMs + 90));
          await page.clock.runFor(checkpoint - 48);
          const lower = await snapshot(),
            stage = await field(page, 'stage').innerText();
          // Both samples are above the atmospheric limb in these six missions. A
          // changing picture here would mean a sail still unfurling after "open",
          // a burning thruster during a coast, or a capture continuing during tow.
          await page.clock.runFor(570);
          assert.equal(await snapshot(), lower, job);
          if (service) {
            assert.notEqual(first, lower);
            assert.match(stage, /Tug lowering/);
          } else {
            assert.equal(first, lower);
            assert.match(stage, /Orbit shrinking|Coasting on ellipse/);
          }
          await page.clock.runFor(9100 - checkpoint - 570);
          assert.match(await field(page, 'feedback').innerText(), /Mission complete/);
        }
      });
    },
  );
  if (!remoteUrl)
    await run(
      'double-click offline file renders distinct 3D workbench models for every technology',
      async () => {
        await inContext({}, async (c) => {
          await c.setOffline(true);
          const p = await c.newPage();
          const requests = [];
          p.on('request', (r) => {
            if (/^https?:/.test(r.url())) requests.push(r.url());
          });
          await nav(p, pathToFileURL(gameFile).href);
          const images = new Set();
          for (const [j, t, s] of missions) {
            await choose(p, j, t, s);
            images.add(await field(p, 'bench').evaluate((el) => el.toDataURL()));
          }
          assert.equal(images.size, TECHNOLOGIES.length);
          assert.deepEqual(requests, []);
        });
      },
    );
  assert.deepEqual(report.browserErrors, []);
} finally {
  if (artifacts) {
    await mkdir(artifacts, { recursive: true });
    await writeFile(resolve(artifacts, engine + '-report.json'), JSON.stringify(report, null, 2));
  }
  await browser?.close();
  await site?.close();
}
if (report.failures.length || report.browserErrors.length) process.exitCode = 1;
