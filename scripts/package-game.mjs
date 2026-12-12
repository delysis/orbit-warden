// A Windows-friendly ZIP containing exactly the game served online.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { unzipSync, zipSync } from 'fflate';

const dist = new URL('../dist/', import.meta.url);
const html = await fs.readFile(new URL('index.html', dist));
const name = 'Orbit Warden.html';
const zipped = zipSync({ [name]: html }, { level: 9, mtime: new Date(2020, 0, 1, 0, 0, 0) });
const contents = unzipSync(zipped);
assert.deepEqual(Object.keys(contents), [name]);
assert(html.equals(contents[name]), 'The archived game must match dist/index.html');
await fs.writeFile(new URL('Orbit-Warden.zip', dist), zipped);
console.log('Created dist/Orbit-Warden.zip with a verified copy of the game.');
