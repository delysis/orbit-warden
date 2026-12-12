import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium, firefox, webkit } from 'playwright-core';

export const releaseFile = fileURLToPath(new URL('../dist/index.html', import.meta.url));

// A clean install uses the browser installed by "npx playwright-core install chromium".
// The Edge/Chrome channels find a system browser on Windows, macOS or Linux.
export function launchTestBrowser(engine, { software = false, executablePath } = {}) {
  const options = { headless: true, executablePath };
  if (engine === 'firefox') return firefox.launch(options);
  if (engine === 'webkit') return webkit.launch(options);

  if (!['chromium', 'edge', 'chrome'].includes(engine)) {
    throw new Error('Unknown test browser: ' + engine);
  }
  const channel = { edge: 'msedge', chrome: 'chrome' }[engine];
  const args = software ? ['--disable-webgl'] : ['--enable-unsafe-swiftshader'];
  return chromium.launch({ ...options, channel, args });
}

// Serve exactly the release files on a free loopback port. This keeps browser
// storage available in engineering tests and exercises real HTTP downloads.
export async function testSite({ url, htmlFile = releaseFile, zipFile } = {}) {
  if (url) return { url, close: async () => {} };
  const html = await readFile(htmlFile);
  const zip = zipFile ? await readFile(zipFile) : undefined;
  const server = createServer((request, response) => {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    if (pathname === '/' || pathname === '/index.html') {
      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      response.end(html);
    } else if (pathname === '/Orbit-Warden.zip' && zip) {
      response.writeHead(200, { 'Content-Type': 'application/zip' });
      response.end(zip);
    } else {
      response.writeHead(404);
      response.end();
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return {
    url: 'http://127.0.0.1:' + server.address().port + '/',
    close: () =>
      new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
      }),
  };
}
