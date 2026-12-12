import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launchTestBrowser } from './browser-support.mjs';

const project = fileURLToPath(new URL('../', import.meta.url));
const guide = await readFile(path.join(project, 'docs/first-edit.md'), 'utf8');
const original = guide.match(/and find `([^`\n]+)`/)?.[1];
const example = guide.match(/^\s*> (.+)$/m)?.[1].trim();
assert(
  original && example && original !== example,
  'The guide needs a search sentence and a replacement.',
);

// Start like an extracted source download, even when the checkout has an old build.
const folder = await mkdtemp(path.join(tmpdir(), 'Orbit Warden family edit '));
const inputs = [
  'assets',
  'src',
  'scripts',
  'build.mjs',
  'Build game.cmd',
  'LICENSE',
  'package.json',
  'package-lock.json',
];
const windows = process.platform === 'win32';
function build(firstRun) {
  const options = { cwd: folder, stdio: ['ignore', 'inherit', 'inherit'] };
  if (windows) {
    execFileSync(
      process.env.ComSpec || 'cmd.exe',
      ['/d', '/c', 'call "Build game.cmd" --no-open'],
      {
        ...options,
        windowsVerbatimArguments: true,
      },
    );
  } else {
    if (firstRun) execFileSync('npm', ['ci'], options);
    execFileSync('npm', ['run', 'build'], options);
  }
}

let browser;
try {
  for (const name of inputs) {
    await cp(path.join(project, name), path.join(folder, name), { recursive: true });
  }
  build(true);
  browser = await launchTestBrowser(
    process.env.ORBIT_TEST_BROWSER || (windows ? 'edge' : 'chromium'),
    {
      software: true,
      executablePath: process.env.BROWSER_EXECUTABLE || process.env.ORBIT_BROWSER,
    },
  );
  const context = await browser.newContext({ offline: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const game = pathToFileURL(path.join(folder, 'dist/index.html')).href;
  const mission = page.getByRole('button', { name: /Bring Pip home/ });
  const briefing = page.locator('[data-id="brief"]');
  await page.goto(game);
  await mission.click();
  await briefing.waitFor();
  const initialBrief = await briefing.innerText();
  assert(initialBrief.includes(original), 'Pip’s original briefing should match the guide.');

  const missionFile = path.join(folder, 'src/missions.js');
  const source = await readFile(missionFile, 'utf8');
  assert.equal(source.split(original).length, 2, 'The search should find exactly one sentence.');
  await writeFile(
    missionFile,
    source.replace(original, () => example),
  );
  build(false);

  await page.reload();
  await mission.click();
  await briefing.waitFor();
  assert.equal(
    await briefing.innerText(),
    initialBrief.replace(original, () => example),
  );
  await page.getByRole('button', { name: 'Test design', exact: true }).click();
  await page.getByText('Design passed', { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log('PASS: Pip’s edited briefing appears offline and the standard design passes.');
} finally {
  await browser?.close();
  await rm(folder, { recursive: true, force: true, maxRetries: 5 });
}
