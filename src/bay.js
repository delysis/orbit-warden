import { JOBS, TECHNOLOGIES, SIZES, evaluateDesign, altitudeAtDay } from './engineering.js';
import { createWorkbench } from './workbench.js';
import { icon } from './icons.js';

const kitIcons = {
  sail: 'wind',
  tether: 'cable',
  dock: 'magnet',
  arm: 'component',
  propulsion: 'rocket',
  net: 'network',
};
const shortNames = {
  sail: 'Drag sail',
  tether: 'Tether',
  dock: 'Magnetic dock',
  arm: 'Robotic arms',
  propulsion: 'Thruster',
  net: 'Net',
};
const labels = { compact: 'Compact', standard: 'Standard', large: 'Large' };
const duration = (days) =>
  days < 1 / 24
    ? Math.max(1, Math.round(days * 1440)) + ' min'
    : days < 1
      ? (days * 24).toFixed(1) + ' h'
      : days < 100
        ? Number(days.toFixed(1)) + ' days'
        : Math.round(days).toLocaleString('en-US') + ' days';
const LOG_KEY = 'orbit-warden-flight-log-v1';
let log = {},
  lastJob = 'pip';
const trialLogs = new Map();
const sessions = new Map();
const unsavedFlights = new Set();
function readRecord(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}
function validFlight(row) {
  return (
    row &&
    TECHNOLOGIES.some((t) => t.id === row.techId) &&
    SIZES.includes(row.size) &&
    Number.isFinite(row.days) &&
    row.days > 0
  );
}
function readFlights() {
  const legacy = readRecord(LOG_KEY);
  for (const { id } of JOBS) {
    if (unsavedFlights.has(id)) continue;
    const record = readRecord(LOG_KEY + ':' + id);
    if (validFlight(record)) log[id] = record;
    else if (!log[id] && validFlight(legacy?.[id])) log[id] = legacy[id];
  }
}
function saveFlight(job, tech, size, days) {
  const record = { techId: tech.id, size, days };
  // Each mission owns a key, so flights completed in two tabs cannot replace one another.
  log[job.id] = record;
  try {
    localStorage.setItem(LOG_KEY + ':' + job.id, JSON.stringify(record));
    unsavedFlights.delete(job.id);
  } catch {
    unsavedFlights.add(job.id);
  }
}
function graph(profile, day) {
  const w = 360,
    h = 86,
    left = 33,
    right = 355,
    top = 9,
    bottom = 67,
    max = profile[0].altitudeKm,
    end = profile.at(-1).day;
  const x = (d) => left + (right - left) * Math.min(1, d / end),
    y = (alt) => top + ((bottom - top) * (max - alt)) / (max - 120);
  const pts = profile.map((p) => x(p.day).toFixed(2) + ',' + y(p.altitudeKm).toFixed(2)).join(' ');
  const line = '<polyline points="' + pts + '" fill="none" stroke="#79e3bf" stroke-width="2"/>';
  return (
    '<svg viewBox="0 0 ' +
    w +
    ' ' +
    h +
    '" role="img" aria-label="Estimated altitude over time, from ' +
    max +
    ' to 120 kilometres in ' +
    duration(end) +
    '"><path d="M' +
    left +
    ' ' +
    top +
    'H' +
    right +
    ' M' +
    left +
    ' ' +
    bottom +
    'H' +
    right +
    '" stroke="#32434d" stroke-dasharray="3 4"/><polygon points="' +
    left +
    ',' +
    bottom +
    ' ' +
    pts +
    ' ' +
    right +
    ',' +
    bottom +
    '" fill="#6ad7b010"/>' +
    line +
    '<g fill="#a7b6c0" font-size="9" font-family="monospace"><text x="1" y="' +
    (top + 3) +
    '">' +
    Math.round(max) +
    '</text><text x="1" y="' +
    (bottom + 3) +
    '">120</text><text x="' +
    left +
    '" y="82">0</text><text x="' +
    right +
    '" y="82" text-anchor="end">' +
    duration(end) +
    '</text></g><circle class="flight-dot" cx="' +
    x(day) +
    '" cy="' +
    y(altitudeAtDay(profile, day)) +
    '" r="3.5" fill="#ffb181"/></svg>'
  );
}
export function openBay(firstJob, chime = () => {}) {
  if (document.querySelector('.bay')) return;
  const origin = document.activeElement;
  const dialog = document.createElement('dialog');
  dialog.className = 'bay';
  dialog.setAttribute('aria-labelledby', 'bay-title');
  dialog.innerHTML = `<div class="bay-shell"><header class="bay-header"><div class="bay-symbol">${icon('wrench')}</div><h2 id="bay-title">Engineering bay</h2><button class="bay-log" data-id="log" aria-label="Open flight log" title="Flight log"></button><button class="bay-close" data-id="close" aria-label="Close engineering bay" title="Close">${icon('x')}</button></header>
  <div class="bay-scroll"><section class="job-brief"><div class="job-top"><div><label class="micro" for="job-select">MISSION</label><select id="job-select" data-id="jobs"></select></div><span class="job-tag" data-id="phase"></span></div><p data-id="brief"></p><div class="brief-metrics" data-id="requirements"></div></section>
  <div class="bay-grid"><section class="bay-config"><fieldset><legend>Technology</legend><div class="kit-options" data-id="kits"></div></fieldset><div class="kit-reading"><h3 data-id="kit-name"></h3><p data-id="kit-description"></p></div>
  <fieldset><legend>Build size</legend><div class="size-options" data-id="sizes"></div></fieldset>
  <dl class="resource-list" data-id="resources"></dl>
  <details class="bay-details" data-id="custom"><summary>Experiment settings</summary><div class="sandbox-settings"><label>Starting altitude <output data-id="custom-alt"></output><input aria-label="Starting altitude" data-id="alt" type="range" min="300" max="800" step="1"></label><label>Spacecraft mass <output data-id="custom-mass"></output><input aria-label="Spacecraft mass" data-id="mass" type="range" min="20" max="350" step="1"></label><label>Upper atmosphere <select data-id="air" aria-label="Air density"><option value=".5">Thin air</option><option value="1">Average</option><option value="2">Denser air</option></select></label><button class="bay-link" data-id="restore">Restore mission settings</button></div></details>
  </section><section class="bay-preview"><div class="bench-frame"><canvas data-id="bench" tabindex="0" aria-label="Rotatable spacecraft design"></canvas><div class="bench-cap"><span data-id="client-name"></span><span data-id="bench-mode">Workbench</span></div><span class="bench-scale" data-id="bench-scale"></span></div>
  <div class="bay-curve"><div><h3>Descent profile</h3><span data-id="duration"></span></div><small data-id="graph-axis">ALTITUDE · KM</small><div data-id="graph"></div></div><div data-id="feedback" class="bay-feedback" role="status"></div></section></div>
  <details class="bay-details design-notes"><summary>Engineering notes</summary><div data-id="notes"></div></details>
  <details class="bay-details trial-log" data-id="trials" hidden><summary>Design trials</summary><div class="trial-scroll" data-id="trial-table"></div></details><div data-id="flight-log" class="flight-log" hidden></div>
  </div><div data-id="actions" class="bay-actions bay-footer-actions"></div></div>`;
  const q = (id) => dialog.querySelector('[data-id="' + id + '"]');
  document.body.append(dialog);
  dialog.showModal();
  let job = JOBS.find((j) => j.id === (firstJob || lastJob)) ?? JOBS[0],
    tech = TECHNOLOGIES[0],
    size = 'standard',
    result,
    options = {},
    state = 'design',
    progress = 0,
    raf = 0,
    last = performance.now(),
    flightPaused = false,
    fast = false;
  const bench = createWorkbench(q('bench'));
  for (const j of JOBS) q('jobs').add(new Option(j.name, j.id));
  function count() {
    const total = Object.keys(log).length + ' / ' + JOBS.length;
    q('log').innerHTML = icon('trophy') + '<span>' + total + '</span>';
    q('log').setAttribute('aria-label', 'Flight log, ' + total + ' missions complete');
    q('log').setAttribute('aria-expanded', String(!q('flight-log').hidden));
  }
  function logView() {
    const list = q('flight-log');
    list.innerHTML =
      '<h3>Flight log</h3>' +
      JOBS.map((j) => {
        const flight = log[j.id];
        return (
          '<div>' +
          icon(flight ? 'badge-check' : 'circle-dot') +
          '<span>' +
          j.name +
          '</span><strong>' +
          (flight ? shortNames[flight.techId] + ' · ' + duration(flight.days) : 'Open') +
          '</strong></div>'
        );
      }).join('');
  }
  function btn(label, action, cls, pict) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.textContent = label;
    if (pict) b.insertAdjacentHTML('afterbegin', icon(pict));
    b.onclick = action;
    return b;
  }
  for (const t of TECHNOLOGIES) {
    const b = btn(
      shortNames[t.id],
      () => {
        tech = t;
        resetDesign();
      },
      'kit-choice',
      kitIcons[t.id],
    );
    b.dataset.tech = t.id;
    b.title = t.name;
    q('kits').append(b);
  }
  for (const s of SIZES) {
    const b = btn(
      labels[s],
      () => {
        size = s;
        resetDesign();
      },
      '',
      null,
    );
    b.dataset.size = s;
    q('sizes').append(b);
  }
  function renderBench() {
    const p = state === 'complete' ? 1 : progress;
    const day = result.durationDays * p;
    const altitude = altitudeAtDay(result.profile, day);
    const onServiceFlight = state === 'flight' && tech.phase === 'service';
    const captureFraction = onServiceFlight ? Math.min(1, day / result.stages[1].day) : 1;
    const tugPowered = onServiceFlight && day >= result.stages[1].day && day < result.stages[2].day;
    bench.render({
      techId: tech.id,
      size,
      phase: state === 'complete' ? 'complete' : state === 'flight' ? 'flight' : 'design',
      altitudeKm: altitude,
      captureFraction,
      tugPowered,
    });
    q('bench-scale').textContent =
      state === 'flight' || state === 'complete'
        ? Math.round(altitude) + ' km  ·  ' + durationElapsed(result.durationDays * p)
        : result.partLabel + '  ' + result.partValue;
  }
  function durationElapsed(days) {
    return days <= 0 ? '0 min' : duration(days);
  }
  function renderTrials() {
    const rows = trialLogs.get(job.id) || [];
    q('trials').hidden = rows.length === 0;
    q('trial-table').innerHTML =
      '<table><thead><tr><th>Design</th><th>Start</th><th>Air density</th><th>Cost</th><th>Entry time</th><th>Result</th></tr></thead><tbody>' +
      rows
        .map(
          (r) =>
            '<tr><td>' +
            r.design +
            '</td><td>' +
            r.height +
            ' km · ' +
            r.mass +
            ' kg</td><td>' +
            r.density +
            '×</td><td>' +
            r.cost +
            '</td><td>' +
            (r.days === null ? 'Unavailable' : duration(r.days)) +
            '</td><td>' +
            r.status +
            (r.detail ? ' · ' + r.detail : '') +
            '</td></tr>',
        )
        .join('') +
      '</tbody></table>';
  }
  function renderJob() {
    renderTrials();
    q('jobs').value = job.id;
    lastJob = job.id;
    q('brief').textContent = job.description;
    q('phase').textContent = job.phase === 'service' ? 'In-orbit service' : 'Before launch';
    q('client-name').textContent = job.objectName;
    q('alt').value = options.altitudeKm ?? job.altitudeKm;
    q('mass').value = options.massKg ?? job.massKg;
    q('air').value = options.densityFactor ?? 1;
    q('custom').open = false;
  }
  function renderForm() {
    result = evaluateDesign(job.id, tech.id, size, options);
    const effective = result.job || job;
    q('requirements').innerHTML = [
      ['orbit', Math.round(effective.altitudeKm) + ' km'],
      ['box', effective.massKg + ' kg'],
      ['clock-3', duration(job.deadlineDays) + ' limit'],
      ['package', job.fixture],
    ]
      .map(([i, t]) => '<span>' + icon(i) + t + '</span>')
      .join('');
    for (const b of q('kits').children)
      b.setAttribute('aria-pressed', String(b.dataset.tech === tech.id));
    for (const b of q('sizes').children)
      b.setAttribute('aria-pressed', String(b.dataset.size === size));
    q('kit-name').textContent = tech.name;
    q('kit-description').textContent = tech.description;
    q('custom-alt').textContent = effective.altitudeKm + ' km';
    q('custom-mass').textContent = effective.massKg + ' kg';
    q('resources').innerHTML = [
      ['Kit mass', result.systemMassKg, job.kitMassLimitKg, 'kg'],
      ['Kit power', result.powerW, job.availablePowerW, 'W'],
      ['Build cost', result.cost, job.budget, 'credits'],
    ]
      .map(
        ([label, val, cap, u]) =>
          '<div class="' +
          (val > cap ? 'over' : '') +
          '"><dt>' +
          label +
          '</dt><dd><b>' +
          val +
          '</b> / ' +
          cap +
          ' ' +
          u +
          '</dd></div>',
      )
      .join('');
    q('graph-axis').hidden = !!result.entryBlocker;
    q('duration').textContent = result.entryBlocker
      ? 'Entry unavailable'
      : '~' + duration(result.entryDays);
    q('duration').classList.toggle('unavailable', !!result.entryBlocker);
    q('graph').classList.toggle('blocked-profile', !!result.entryBlocker);
    if (result.entryBlocker) q('graph').textContent = result.entryBlocker.detail;
    else q('graph').innerHTML = graph(result.profile, result.entryDays * progress);
    q('notes').innerHTML =
      '<p><strong>' +
      tech.readiness +
      '.</strong> ' +
      tech.mechanism +
      '</p><p>' +
      result.modelNote +
      ' ' +
      result.uncertainty +
      '</p><p>The hardware ratings and credits belong to this classroom game. Service flights start with the tug already alongside. The flight ends 120 km above Earth. A real team also plans where any surviving pieces could land.</p><p><a target="_blank" rel="noopener" href="' +
      tech.source.url +
      '">' +
      tech.source.title +
      '</a></p>';
    q('bench-mode').textContent =
      state === 'flight'
        ? 'Flight'
        : state === 'complete'
          ? 'Entry'
          : result.customized
            ? 'Custom trial'
            : 'Workbench';
    renderBench();
  }
  function renderActions() {
    const actions = q('actions'),
      feedback = q('feedback');
    const focusedAction = [...actions.children].indexOf(document.activeElement);
    actions.replaceChildren();
    feedback.className = 'bay-feedback';
    feedback.setAttribute('role', state === 'flight' ? 'group' : 'status');
    const interactive = state !== 'flight';
    for (const control of dialog.querySelectorAll(
      '.bay-config input,.bay-config select,.bay-config button,#job-select',
    ))
      control.disabled = !interactive;
    const checkList = () => {
      const failures = result.checks.filter((c) => !c.pass);
      return failures
        .map((c) => '<li><strong>' + c.label + '</strong> ' + c.detail + '</li>')
        .join('');
    };
    if (state === 'design') {
      feedback.innerHTML = '';
      actions.append(btn('Test design', test, 'bay-primary', 'flask-conical'));
    } else if (state === 'failed') {
      feedback.classList.add('needs-work');
      feedback.innerHTML =
        '<strong>' + icon('wrench') + 'Back to the workbench</strong><ul>' + checkList() + '</ul>';
      actions.append(
        btn(
          'Revise design',
          () => {
            state = 'design';
            renderActions();
            q('kits').querySelector('[aria-pressed="true"]').focus();
          },
          'bay-quiet',
          'hammer',
        ),
      );
    } else if (state === 'ready') {
      feedback.classList.add('valid');
      feedback.innerHTML =
        '<strong>' + icon('circle-check') + 'Design passed</strong><p>' + result.summary + '</p>';
      actions.append(btn('Deploy', fly, 'bay-primary', 'rocket'));
    } else if (state === 'flight') {
      feedback.innerHTML =
        '<strong><span class="bay-light"></span><span data-id="stage" role="status">Deploying</span></strong><progress data-id="flight-progress" aria-label="Flight progress" max="1" value="' +
        progress +
        '"></progress>';
      actions.append(
        btn(
          flightPaused ? 'Resume' : 'Pause',
          () => {
            flightPaused = !flightPaused;
            last = performance.now();
            renderActions();
            updateFlight();
          },
          'bay-quiet',
          flightPaused ? 'play' : 'pause',
        ),
        btn(
          fast ? 'Normal speed' : 'Fast forward',
          () => {
            fast = !fast;
            renderActions();
            updateFlight();
          },
          'bay-quiet',
          fast ? 'play' : 'chevrons-right',
        ),
      );
    } else {
      feedback.classList.add('valid');
      feedback.innerHTML =
        '<strong>' +
        icon('badge-check') +
        (result.customized ? 'Trial complete' : 'Mission complete') +
        '</strong><p>' +
        job.objectName +
        ' reached the atmosphere after ' +
        duration(result.durationDays) +
        '. ' +
        tech.mechanism +
        '</p>';
      const next = JOBS.find((j) => !log[j.id]);
      if (next && !result.customized)
        actions.append(btn('Next mission', () => switchJob(next.id), 'bay-primary', 'flag'));
      actions.append(
        btn(
          'Try another design',
          () => {
            state = 'design';
            progress = 0;
            renderForm();
            renderActions();
          },
          'bay-quiet',
          'wrench',
        ),
      );
    }
    if (focusedAction >= 0)
      (actions.children[focusedAction] ?? actions.firstElementChild)?.focus({
        preventScroll: true,
      });
  }
  function resetDesign() {
    if (state === 'flight') return;
    state = 'design';
    progress = 0;
    renderForm();
    renderActions();
  }
  function remember() {
    sessions.set(job.id, {
      techId: tech.id,
      size,
      options: { ...options },
      state,
      progress,
      fast,
      customOpen: q('custom').open,
      scrollTop: dialog.querySelector('.bay-scroll').scrollTop,
    });
  }
  function restoreSession(id) {
    job = JOBS.find((j) => j.id === id) ?? JOBS[0];
    const saved = sessions.get(job.id);
    tech = TECHNOLOGIES.find((t) => t.id === saved?.techId) ?? TECHNOLOGIES[0];
    size = saved?.size ?? 'standard';
    options = { ...saved?.options };
    state = saved?.state ?? 'design';
    progress = saved?.progress ?? 0;
    flightPaused = state === 'flight';
    fast = saved?.fast ?? false;
    renderJob();
    renderForm();
    renderActions();
    if (state === 'flight') updateFlight();
    q('custom').open = !!saved?.customOpen;
    q('flight-log').hidden = true;
    count();
    dialog.querySelector('.bay-scroll').scrollTop = saved?.scrollTop ?? 0;
  }
  function switchJob(id) {
    remember();
    restoreSession(id);
  }
  function test() {
    const trial = {
      design: labels[size] + ' ' + shortNames[tech.id],
      height: result.job.altitudeKm,
      mass: result.job.massKg,
      density: result.job.densityFactor,
      cost: result.cost,
      days: result.entryDays,
      status: result.ok ? 'Passed' : result.checks.find((c) => !c.pass).label,
      detail: result.entryBlocker?.detail ?? '',
    };
    const rows = trialLogs.get(job.id) || [];
    const different = rows.filter(
      (r) =>
        r.design !== trial.design ||
        r.height !== trial.height ||
        r.mass !== trial.mass ||
        r.density !== trial.density,
    );
    trialLogs.set(job.id, [trial, ...different].slice(0, 8));
    renderTrials();
    state = result.ok ? 'ready' : 'failed';
    chime(result.ok);
    renderActions();
    q('actions').firstElementChild?.focus({ preventScroll: true });
    revealFeedback();
  }
  function revealFeedback() {
    const scroll = dialog.querySelector('.bay-scroll'),
      bounds = scroll.getBoundingClientRect(),
      feedback = q('feedback').getBoundingClientRect();
    if (feedback.top < bounds.top + 8 || feedback.bottom > bounds.bottom - 8)
      scroll.scrollTop += feedback.top - bounds.top - 8;
  }
  function fly() {
    if (!result.ok) return;
    state = 'flight';
    progress = 0;
    flightPaused = false;
    fast = false;
    last = performance.now();
    chime(true);
    q('bench-mode').textContent = 'Flight';
    renderActions();
    updateFlight();
  }
  function updateFlight() {
    const day = result.durationDays * progress;
    const stage = [...result.stages].reverse().find((s) => s.day <= day) ?? result.stages[0];
    const stageLabel = q('stage');
    if (stageLabel && stageLabel.textContent !== stage.label) stageLabel.textContent = stage.label;
    if (q('flight-progress')) q('flight-progress').value = progress;
    const dot = q('graph').querySelector('.flight-dot'),
      km = altitudeAtDay(result.profile, day);
    dot.setAttribute('cx', 33 + 322 * progress);
    dot.setAttribute(
      'cy',
      9 + (58 * (result.profile[0].altitudeKm - km)) / (result.profile[0].altitudeKm - 120),
    );
    if (progress >= 1 && state === 'flight') {
      state = 'complete';
      q('bench-mode').textContent = 'Entry';
      if (!result.customized) saveFlight(job, tech, size, result.durationDays);
      count();
      logView();
      renderActions();
      chime(true);
    }
  }
  let lastDraw = 0;
  function frame(now) {
    if (!dialog.open) return;
    const dt = Math.min(0.2, Math.max(0, (now - last) / 1000));
    last = now;
    if (!document.hidden && state === 'flight' && !flightPaused)
      progress = Math.min(1, progress + (dt * (fast ? 4 : 1)) / 9);
    if (!document.hidden && now - lastDraw > 35) {
      if (state === 'flight') updateFlight();
      lastDraw = now;
      renderBench();
    }
    raf = requestAnimationFrame(frame);
  }
  q('jobs').onchange = () => switchJob(q('jobs').value);
  q('close').onclick = () => dialog.close();
  q('restore').onclick = () => {
    options = {};
    q('alt').value = job.altitudeKm;
    q('mass').value = job.massKg;
    q('air').value = '1';
    resetDesign();
  };
  function customInput() {
    options = {
      altitudeKm: Number(q('alt').value),
      massKg: Number(q('mass').value),
      densityFactor: Number(q('air').value),
    };
    resetDesign();
  }
  q('alt').oninput = customInput;
  q('mass').oninput = customInput;
  q('air').onchange = customInput;
  q('log').onclick = () => {
    const el = q('flight-log');
    el.hidden = !el.hidden;
    q('log').setAttribute('aria-expanded', String(!el.hidden));
    if (!el.hidden) {
      logView();
      el.scrollIntoView({ block: 'nearest' });
    }
  };
  dialog.addEventListener('click', (e) => {
    if (e.target !== dialog) return;
    const b = dialog.getBoundingClientRect();
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
      dialog.close();
  });
  function syncFlights(event) {
    if (event.key !== LOG_KEY && !event.key?.startsWith(LOG_KEY + ':')) return;
    readFlights();
    count();
    if (!q('flight-log').hidden) logView();
    if (state === 'complete') renderActions();
  }
  window.addEventListener('storage', syncFlights);
  dialog.addEventListener(
    'close',
    () => {
      remember();
      cancelAnimationFrame(raf);
      window.removeEventListener('storage', syncFlights);
      bench.dispose();
      dialog.remove();
      origin?.focus();
    },
    { once: true },
  );
  readFlights();
  restoreSession(job.id);
  (state === 'flight' ? q('actions').firstElementChild : q('close')).focus({ preventScroll: true });
  lastDraw = performance.now();
  raf = requestAnimationFrame(frame);
}
