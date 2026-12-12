import { build } from 'esbuild';
import fs from 'node:fs/promises';
import path from 'node:path';
const src = (name) => fs.readFile(path.join('src', name), 'utf8');
const icons = [
  'download',
  'orbit',
  'wrench',
  'book-open',
  'volume-x',
  'volume-2',
  'maximize',
  'minimize',
  'chart-no-axes-combined',
  'layers-3',
  'chevron-down',
  'minus',
  'plus',
  'focus',
  'pause',
  'play',
  'rotate-ccw',
  'radar',
  'scan-line',
  'list-filter',
  'globe-2',
  'info',
  'check',
  'satellite',
  'waypoints',
  'shield-check',
  'x',
  'flag',
  'check-circle-2',
  'gauge',
  'wind',
  'cable',
  'magnet',
  'component',
  'rocket',
  'network',
  'chevron-right',
  'activity',
  'circle-check',
  'circle-x',
  'box',
  'flask-conical',
  'hammer',
  'trophy',
  'clock-3',
  'scale',
  'zap',
  'badge-check',
  'folder-open',
  'circle-help',
  'package',
  'search',
  'chevrons-right',
  'move-up-right',
  'skip-forward',
  'circle-dot',
  'crosshair',
  'eye',
  'graduation-cap',
  'circle-play',
];
const iconMap = {};
for (const name of icons) {
  const raw = await fs.readFile('node_modules/lucide-static/icons/' + name + '.svg', 'utf8');
  iconMap[name] = raw
    .replace(/<!--[\s\S]*?-->/g, '')
    .trim()
    .replace('<svg', '<svg aria-hidden="true" class="ico"');
}
const fonts = [
  [
    'Bricolage',
    '@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2',
    '200 800',
  ],
  ['Inter', '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2', '100 900'],
  [
    'IBM Plex Mono',
    '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2',
    '400 600',
  ],
];
let css = '';
for (const [name, file, weight] of fonts) {
  const data = await fs.readFile('node_modules/' + file);
  css +=
    "@font-face{font-family:'" +
    name +
    "';font-weight:" +
    weight +
    ';font-style:normal;font-display:swap;src:url(data:font/woff2;base64,' +
    data.toString('base64') +
    ") format('woff2')}";
}
for (const file of ['main.css', 'guide.css', 'bay.css', 'responsive.css']) css += await src(file);
const js = await build({
  entryPoints: ['src/app.js'],
  write: false,
  bundle: true,
  format: 'iife',
  target: 'es2020',
  minify: true,
  legalComments: 'inline',
  loader: { '.jpg': 'dataurl' },
  define: { __APP_ICONS__: JSON.stringify(iconMap) },
});
const script = js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const template = await src('index.template.html');
for (const slot of ['/*STYLES*/', '/*APP*/', '</head>']) {
  if (template.split(slot).length !== 2)
    throw new Error('src/index.template.html needs one ' + slot + ' marker.');
}
let html = template.replace('/*STYLES*/', () => css).replace('/*APP*/', () => script);
const licenses = await Promise.all(
  [
    'lucide-static',
    '@fontsource-variable/bricolage-grotesque',
    '@fontsource-variable/inter',
    '@fontsource/ibm-plex-mono',
  ].map(
    async (name) => name + '\n' + (await fs.readFile('node_modules/' + name + '/LICENSE', 'utf8')),
  ),
);
const projectLicense = await fs.readFile('LICENSE', 'utf8');
const notes = await fs.readFile('assets/earth-imagery.txt', 'utf8');
html = html.replace(
  '</head>',
  () =>
    '<script type="text/plain" id="asset-credits">' +
    [projectLicense, notes, ...licenses].join('\n\n').replace(/<\/script/gi, '< /script') +
    '</script></head>',
);
await fs.mkdir('dist', { recursive: true });
await fs.writeFile('dist/index.html', html);
console.log('Built offline HTML:', (Buffer.byteLength(html) / 1048576).toFixed(2), 'MiB');
