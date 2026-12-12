import { compareShells } from './physics.js';

const ESA = 'https://www.esa.int/articles/space-debris-faq-frequently-asked-questions';
const NASA = 'https://www.nasa.gov/odpo/faqs/';
const topics = [
  ['guide', 'Field guide'],
  ['cascade', 'Cascade lab'],
  ['model', 'Model notes'],
];
const icons = {
  book: '<path d="M3 4.5c3.3-.9 6.2-.2 9 1.6 2.8-1.8 5.7-2.5 9-1.6v14c-3.1-.8-6.3-.1-9 1.7-2.7-1.8-5.9-2.5-9-1.7z"/><path d="M12 6.4v13"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  external:
    '<path d="M14 4h6v6M20 4l-9 9"/><path d="M11 6H5a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6"/>',
  orbit:
    '<circle cx="12" cy="12" r="4"/><path d="M5.9 16.5c-2.3.3-3.7-.1-4-1.1-.6-2 3.3-5.4 8.8-7.6 5.5-2.1 10.5-2.3 11.1-.3.5 1.6-2.6 4.5-6.7 6.6"/>',
  lab: '<path d="M9 3h6m-5 0v6l-6 10c-.5.9.1 2 1.2 2h13.6c1.1 0 1.7-1.1 1.2-2L14 9V3M7 15h10"/>',
};
function icon(name) {
  return (
    '<svg class="guide-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
    icons[name] +
    '</svg>'
  );
}
function source(name, url) {
  return (
    '<a class="guide-source" href="' +
    url +
    '" target="_blank" rel="noopener noreferrer">' +
    name +
    icon('external') +
    '</a>'
  );
}
function sceneButton(id, label) {
  return (
    '<button type="button" class="guide-action" data-scenario="' +
    id +
    '">' +
    icon('orbit') +
    label +
    '</button>'
  );
}

function fieldPage() {
  return `
    <article class="guide-page">
      <h3>Where do the pieces go?</h3>
      <p class="guide-lead">Picture a loose bolt floating beside a satellite. Both are falling toward Earth. Both are moving sideways so fast that the ground curves away beneath them. The bolt has an orbit of its own.</p>
      <div class="guide-fact"><strong>7–8 <span>km/s</span></strong><p>Typical speed in low Earth orbit. By the time you finish saying “one Mississippi,” the bolt has flown several kilometres.</p></div>
      <section><h4>One cloud, many paths</h4>
        <p>When a satellite breaks apart, the pieces start close together. Some take slightly longer to go around Earth. After many laps the little differences add up, and the cloud stretches around the planet.</p>
        ${sceneButton('cloud', 'Fragment cloud')}
      </section>
      <section><h4>Can junk make more junk?</h4>
        <p>A piece can hit another spacecraft and create even more pieces. If enough collisions feed the next ones, scientists call the chain reaction <strong>Kessler syndrome</strong>. It can build over decades in a crowded band around Earth. A rocket can still pass through that band. A satellite that lives there has to cross the same busy paths lap after lap.</p>
        <button type="button" class="guide-action" data-topic="cascade">${icon('lab')}Cascade lab</button>
      </section>
      <section><h4>What does “ASAT” mean?</h4>
        <p>It’s short for <strong>anti-satellite</strong>. In 2007, a destructive test broke up a weather satellite. Trackers found more than 3,000 pieces from that one event. Those pieces kept orbiting, sharing space with satellites that people use.</p>
      </section>
      <section><h4>How do we protect the next mission?</h4>
        <p>Trackers watch for close passes. Working satellites can sometimes move out of the way. Engineers can also plan a satellite’s trip home before it launches. Lower down, traces of air slow it down and bring it back sooner.</p>
        ${sceneButton('clean', 'Clean orbit')}
      </section>
      <footer class="guide-sources">${source('NASA · Orbital debris', NASA)}${source('ESA · Space debris', ESA)}</footer>
    </article>`;
}

function modelPage() {
  return `
    <article class="guide-page">
      <h3>Inside the simulation</h3>
      <p class="guide-lead">The spacecraft are fictional. Their paths follow the same rules that give a real satellite its lap time.</p>
      <section><h4>Gravity and time</h4>
        <p>The globe uses an ideal spherical Earth and two-body gravity. Each object follows an ellipse with Earth’s centre at one focus. It speeds up a little on the low part and slows down on the high part. A circular path 650 km above Earth takes about 98 minutes per lap.</p>
        <p>Time acceleration changes how many simulated seconds pass in one real second. Telemetry reports speed relative to Earth’s centre.</p>
      </section>
      <section><h4>Reading the globe</h4>
        <p>Orbit heights use the same scale as Earth. Object markers and orbit lines are enlarged so you can see them. The globe hides objects behind it. Two paths can cross on your screen while the objects are thousands of kilometres apart.</p>
        <p>The three-dimensional view shows sample objects and a selection of their paths. Its dots follow prescribed orbits. They don’t generate new collisions. The Cascade lab explores that slow process in a separate model.</p>
      </section>
      <section><h4>Reading the lab</h4>
        <p>The two curves start with the same imaginary population in one band. The lab estimates average collisions and fragment counts across the whole band. It doesn’t follow individual encounters. Counts are rounded for display.</p>
        <p>The inputs are chosen to make a decades-long feedback loop visible. Real forecasts need measurements of the objects and orbits in each band.</p>
      </section>
      <section><h4>Earth imagery</h4>
        <p>Daylight comes from NASA’s Blue Marble mosaic by Reto Stöckli and Robert Simmon. The night side uses 2012 Suomi NPP satellite observations from NASA and NOAA. The surface rotates under a fixed Sun in the simulator. The clouds and city lights are still images.</p>
        <div class="guide-sources">${source('NASA · Blue Marble', 'https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/')}${source('NASA · Night lights', 'https://science.nasa.gov/earth/earth-observatory/night-lights-2012-map-79765/')}</div>
      </section>
      <footer class="guide-sources">${source('NASA · Orbital debris', NASA)}${source('ESA · Kessler syndrome', ESA)}</footer>
    </article>`;
}

const number = new Intl.NumberFormat('en', { maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

function cascadePage() {
  return `
    <article class="guide-page">
      <h3>Can a few pieces change the future?</h3>
      <p class="guide-lead">Imagine two copies of the same busy band around Earth. In one, old spacecraft stay up. In the other, crews take up to two old objects out each year. Neither band gets any new launches. Compare what happens to the pieces over 50 years.</p>
      <figure class="guide-chart">
        <figcaption>Fragments in the orbital band</figcaption>
        <svg class="guide-plot" viewBox="0 0 560 218" role="img" aria-label="Line chart comparing fragment counts over fifty years"></svg>
        <div class="guide-series">
          <div><span class="guide-series-label"><i></i>Left in orbit</span><output id="guide-unmanaged">0</output></div>
          <div><span class="guide-series-label"><i></i>Cleanup</span><output id="guide-managed">0</output></div>
        </div>
        <label class="guide-year"><span>Year <output for="guide-slider" id="guide-year-number">25</output></span><input id="guide-slider" type="range" min="0" max="50" step="1" value="25"></label>
      </figure>
      <section><h4>Why do the curves separate?</h4>
        <p>Each old spacecraft holds material that could turn into many fragments. Removing a whole object takes that material out of the band. Leaving it there gives small fragments more chances to hit something big.</p>
      </section>
      <details class="guide-details"><summary>Experiment settings</summary><div id="guide-experiment"></div></details>
      <footer class="guide-sources">${source('ESA · Collision cascades', ESA)}</footer>
    </article>`;
}

function niceCeiling(value) {
  const power = 10 ** Math.floor(Math.log10(Math.max(1, value)));
  return (Math.ceil((value / power) * 2) * power) / 2;
}

function wirePlot(page) {
  const data = compareShells(50);
  const lastYear = data.at(-1).year;
  const top = niceCeiling(
    Math.max(...data.flatMap((row) => [row.managed.fragments, row.unmanaged.fragments])),
  );
  const graph = { left: 48, right: 541, upper: 13, bottom: 180 };
  const x = (year) => graph.left + (year / lastYear) * (graph.right - graph.left);
  const y = (count) => graph.bottom - (count / top) * (graph.bottom - graph.upper);
  const points = (key) =>
    data.map((row) => x(row.year).toFixed(2) + ',' + y(row[key].fragments).toFixed(2)).join(' ');
  const ticks = [0, 0.5, 1]
    .map((fraction) => {
      const value = top * fraction;
      return `<line class="guide-gridline" x1="${graph.left}" y1="${y(value)}" x2="${graph.right}" y2="${y(value)}"/><text x="${graph.left - 8}" y="${y(value) + 4}" text-anchor="end">${compact.format(value)}</text>`;
    })
    .join('');
  const years = [0, 10, 20, 30, 40, 50]
    .map((year) => `<text x="${x(year)}" y="203" text-anchor="middle">${year}</text>`)
    .join('');
  const plot = page.querySelector('.guide-plot');
  plot.innerHTML = `${ticks}${years}
    <polyline class="guide-unmanaged-line" points="${points('unmanaged')}"/>
    <polyline class="guide-managed-line" points="${points('managed')}"/>
    <line class="guide-cursor" y1="${graph.upper}" y2="${graph.bottom}"/>
    <circle class="guide-dot unmanaged" r="4.5"/><circle class="guide-dot managed" r="4.5"/>`;
  const input = page.querySelector('#guide-slider');
  const byYear = new Map(data.map((row) => [row.year, row]));
  const select = (key) => page.querySelector(key);
  const cursor = select('.guide-cursor');
  const yearOutput = select('#guide-year-number');
  const series = ['unmanaged', 'managed'].map((key) => ({
    key,
    dot: select('.guide-dot.' + key),
    count: select('#guide-' + key),
  }));
  const update = () => {
    const row = byYear.get(input.valueAsNumber);
    cursor.setAttribute('x1', x(row.year));
    cursor.setAttribute('x2', x(row.year));
    yearOutput.value = row.year;
    for (const { key, dot, count } of series) {
      dot.setAttribute('cx', x(row.year));
      dot.setAttribute('cy', y(row[key].fragments));
      count.value = number.format(row[key].fragments);
    }
    const spoken =
      'Year ' +
      row.year +
      '. Left in orbit, ' +
      number.format(row.unmanaged.fragments) +
      ' fragments. With cleanup, ' +
      number.format(row.managed.fragments) +
      '.';
    input.setAttribute('aria-valuetext', spoken);
    plot.setAttribute('aria-label', 'Fragments over fifty years. ' + spoken);
  };
  input.max = lastYear;
  input.addEventListener('input', update);
  update();
  const start = data[0].unmanaged;
  select('#guide-experiment').innerHTML =
    '<p>Both bands start with ' +
    number.format(start.large) +
    ' large objects and ' +
    number.format(start.fragments) +
    ' fragments. More fragments and more large objects mean more chances for a collision. A hit consumes one old object and one fragment and leaves 24 fragments in this model. Thin air removes about 0.6% of the fragments every year.</p><p>The model updates monthly. Its collision rate and fragment yield are invented for this experiment. The curves show average outcomes rounded to whole pieces.</p>';
}

let active = null;

export function openGuide(topic = 'guide', onScenario = () => {}) {
  if (active?.dialog.open) {
    active.open(topic, onScenario);
    return;
  }
  const opener = document.activeElement;
  const dialog = document.createElement('dialog');
  dialog.className = 'orbit-guide';
  dialog.setAttribute('aria-labelledby', 'guide-title');
  dialog.innerHTML = `
    <div class="guide-frame">
      <header class="guide-header"><h2 id="guide-title">${icon('book')}Flight notebook</h2>
        <button type="button" class="guide-close" aria-label="Close notebook" title="Close notebook">${icon('close')}</button></header>
      <nav class="guide-tabs" role="tablist" aria-label="Notebook topics">${topics.map(([key, label]) => `<button type="button" role="tab" id="guide-tab-${key}" data-key="${key}" aria-controls="guide-panel">${label}</button>`).join('')}</nav>
      <div class="guide-scroll" id="guide-panel" role="tabpanel" tabindex="0"></div>
    </div>`;
  const tabs = [...dialog.querySelectorAll('[role="tab"]')];
  const panel = dialog.querySelector('#guide-panel');
  let switchScenario = onScenario;
  const render = (key, focusTab = false) => {
    const current = topics.some(([name]) => key === name) ? key : 'guide';
    for (const tab of tabs) {
      const selected = tab.dataset.key === current;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      if (selected && focusTab) tab.focus({ preventScroll: true });
    }
    panel.setAttribute('aria-labelledby', 'guide-tab-' + current);
    panel.innerHTML =
      current === 'cascade' ? cascadePage() : current === 'model' ? modelPage() : fieldPage();
    if (current === 'cascade') wirePlot(panel);
    panel.scrollTop = 0;
  };
  const session = {
    dialog,
    open(key, callback) {
      switchScenario = callback;
      render(key, true);
    },
  };
  active = session;
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) {
      const bounds = dialog.getBoundingClientRect();
      if (
        event.clientX < bounds.left ||
        event.clientX > bounds.right ||
        event.clientY < bounds.top ||
        event.clientY > bounds.bottom
      )
        dialog.close();
      return;
    }
    const button = event.target.closest('button');
    if (!button) return;
    if (button.classList.contains('guide-close')) dialog.close();
    if (button.dataset.key || button.dataset.topic)
      render(button.dataset.key || button.dataset.topic, true);
    if (button.dataset.scenario) {
      const id = button.dataset.scenario;
      dialog.close();
      switchScenario(id);
    }
  });
  dialog.addEventListener('keydown', (event) => {
    const tab = event.target.closest('[role="tab"]');
    if (!tab) return;
    const index = tabs.indexOf(tab);
    const keys = {
      ArrowRight: (index + 1) % tabs.length,
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    };
    if (Object.hasOwn(keys, event.key)) {
      event.preventDefault();
      render(topics[keys[event.key]][0], true);
    }
  });
  dialog.addEventListener(
    'close',
    () => {
      dialog.remove();
      // A second notebook may already be open when a previous dialog's close event arrives.
      if (active !== session) return;
      active = null;
      if (
        !document.querySelector('dialog[open]') &&
        opener instanceof HTMLElement &&
        opener.isConnected
      ) {
        opener.focus({ preventScroll: true });
      }
    },
    { once: true },
  );
  document.body.append(dialog);
  render(topic);
  dialog.showModal();
  tabs.find((tab) => tab.tabIndex === 0)?.focus({ preventScroll: true });
}
