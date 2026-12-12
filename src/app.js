import { createGlobe } from './globe.js';
import { createScenario, telemetry, updatePositions, trackFor, beginDisposal } from './physics.js';
import { drawPatch, drawObject } from './art.js';
import { icon, hydrate } from './icons.js';
import { openGuide } from './guide.js';
import { openBay } from './bay.js';

hydrate();
if (location.protocol === 'file:')
  document.getElementById('download').href = location.href.split('#')[0];
const $ = (id) => document.getElementById(id);
const SCENARIOS = {
  watch: ['Orbital watch', 'orbit'],
  cloud: ['Fragment cloud', 'waypoints'],
  clean: ['Clean orbit', 'shield-check'],
};
const LABELS = {
  debris: 'Debris fragments',
  satellite: 'Active satellites',
  spent: 'Inactive craft',
};
const TYPES = { satellite: 'Satellite', debris: 'Debris fragment', spent: 'Inactive craft' };
const COLORS = { satellite: 'var(--mint)', debris: 'var(--accent)', spent: 'var(--blue)' };
const speeds = [1, 30, 120, 600];
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let scene,
  seconds = 0,
  speed = 30,
  paused = reduce,
  selected,
  visible = [],
  tracks = [],
  showTracks = true,
  immediate = true;
let filters = { satellite: true, spent: true, debris: true },
  audioOn = false,
  ctx;
let last = performance.now(),
  hudAt = 0,
  displayAt = 0,
  toastTimer = 0,
  retiring = false;
const globe = createGlobe($('globe'), { onSelect: (id) => selectObject(id, false) });
function chime(good = false) {
  if (!audioOn) return;
  try {
    ctx ??= new AudioContext();
    ctx.resume().catch(() => {});
    const o = ctx.createOscillator(),
      g = ctx.createGain();
    const t = ctx.currentTime;
    o.type = 'sine';
    o.frequency.setValueAtTime(good ? 620 : 420, t);
    o.frequency.exponentialRampToValueAtTime(good ? 940 : 560, t + 0.1);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.055, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g);
    g.connect(ctx.destination);
    o.start();
    o.stop(t + 0.17);
  } catch {}
}
function message(msg) {
  $('announcer').textContent = msg;
  $('toast').textContent = msg;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($('toast').hidden = true), 4000);
}
function closeMenus() {
  for (const [id, trigger] of [
    ['scenario-menu', 'scenario-toggle'],
    ['object-menu', 'objects'],
  ]) {
    $(id).hidden = true;
    $(trigger).setAttribute('aria-expanded', 'false');
  }
}
function toggleMenu(id, trigger) {
  const menu = $(id);
  const opening = menu.hidden;
  closeMenus();
  if (!opening) return;
  menu.hidden = false;
  $(trigger).setAttribute('aria-expanded', 'true');
  const initial =
    menu.querySelector('input') ||
    menu.querySelector('[aria-current="true"]') ||
    menu.querySelector('button');
  initial?.focus();
}

function wireMenu(id, trigger) {
  const menu = $(id),
    opener = $(trigger);
  opener.setAttribute('aria-controls', id);
  opener.removeAttribute('aria-haspopup');
  opener.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    if (menu.hidden) opener.click();
    const rows = [...menu.querySelectorAll('button')];
    (event.key === 'ArrowUp' ? rows.at(-1) : rows[0])?.focus();
  });
  // One Tab stop for the result list. Arrow keys move between its entries.
  menu.addEventListener('focusin', (event) => {
    if (!event.target.matches('button')) return;
    for (const row of menu.querySelectorAll('button')) row.tabIndex = row === event.target ? 0 : -1;
  });
  menu.addEventListener('keydown', (event) => {
    // WebKit may move Tab into browser chrome with no subsequent document focusin.
    if (event.key === 'Tab') {
      setTimeout(() => {
        if (!menu.hidden && !opener.parentElement.contains(document.activeElement)) {
          menu.hidden = true;
          opener.setAttribute('aria-expanded', 'false');
        }
      }, 0);
      return;
    }
    const rows = [...menu.querySelectorAll('button')];
    if (!rows.length) return;
    const input = event.target.matches('input');
    if (event.key === 'Enter' && input) {
      event.preventDefault();
      const query = event.target.value.trim().toLowerCase();
      const match = rows.find((row) => row.textContent.toLowerCase() === query);
      if (match || rows.length === 1) (match || rows[0]).click();
      else rows[0].focus();
      return;
    }
    let index = rows.indexOf(event.target);
    if (event.key === 'ArrowDown') index = (index + 1) % rows.length;
    else if (event.key === 'ArrowUp') index = index < 1 ? rows.length - 1 : index - 1;
    else if (!input && event.key === 'Home') index = 0;
    else if (!input && event.key === 'End') index = rows.length - 1;
    else return;
    event.preventDefault();
    rows[index].focus();
  });
  document.addEventListener('focusin', (event) => {
    if (!menu.hidden && !opener.parentElement.contains(event.target)) {
      menu.hidden = true;
      opener.setAttribute('aria-expanded', 'false');
    }
  });
}
function rebuild() {
  visible = scene.objects.filter((o) => filters[o.kind]);
  selected = visible.find((o) => o.id === selected?.id) ?? visible[0] ?? null;
  tracks = scene.tracks.filter((t) => filters[t.kind]);
  if (selected && !tracks.some((t) => t.id === selected.id)) tracks.push(trackFor(selected));
  const count = Object.fromEntries(
    Object.keys(LABELS).map((k) => [k, scene.objects.reduce((sum, o) => sum + (o.kind === k), 0)]),
  );
  $('total').textContent = scene.objects.length;
  const bar = document.querySelectorAll('.census-bar span');
  Object.keys(LABELS).forEach((k, i) => {
    bar[i].style.flexGrow = String(count[k]);
    const b = $('legend').querySelector('[data-kind="' + k + '"]');
    b.setAttribute('aria-pressed', String(filters[k]));
    b.title = (filters[k] ? 'Hide ' : 'Show ') + LABELS[k].toLowerCase();
    b.querySelector('strong').textContent = count[k];
  });
  updateInspector();
  immediate = true;
}
function selectObject(id, focus) {
  const obj = scene.objects.find((o) => o.id === id);
  if (!obj) return;
  filters[obj.kind] = true;
  selected = obj;
  rebuild();
  if (focus) {
    renderFrame();
    globe.focus(id);
  }
  chime();
  closeMenus();
}
function updateInspector() {
  const obj = selected;
  const kind = obj?.kind;
  $('obj-type').textContent = obj?.id === 'kestrel-1' ? 'Weather satellite' : (TYPES[kind] ?? '');
  $('obj-type').style.color = COLORS[kind] || '';
  $('obj-name').textContent = obj?.name ?? 'No selection';
  $('obj-name').title = obj?.description ?? '';
  drawObject($('object-art'), kind);
  $('object-anchor').querySelector('span').textContent = obj?.name ?? '';
  updateHud();
}
function unit(value, unit) {
  return value + '<small>' + unit + '</small>';
}
function updateHud() {
  const t = selected && telemetry(selected, seconds);
  $('altitude').innerHTML = t ? unit(Math.round(t.altitudeKm), 'km') : '—';
  $('velocity').innerHTML = t ? unit(t.speedKmS.toFixed(2), 'km/s') : '—';
  $('period').innerHTML = t ? unit(t.periodMin.toFixed(1), 'min') : '—';
  $('inclination').innerHTML = t ? unit(t.inclinationDeg.toFixed(1), '°') : '—';
  let s = Math.max(0, Math.floor(seconds));
  const part = (n) => String(n).padStart(2, '0');
  const d = Math.floor(s / 86400);
  $('clock').textContent =
    (d ? d + 'd ' : '') +
    part(Math.floor(s / 3600) % 24) +
    ':' +
    part(Math.floor(s / 60) % 60) +
    ':' +
    part(s % 60);
}
function updatePlay() {
  $('play').innerHTML = icon(paused ? 'play' : 'pause');
  $('play').title = paused ? 'Play time' : 'Pause time';
  $('play').setAttribute('aria-label', $('play').title);
  $('run-state').classList.toggle('paused', paused);
  $('run-state').querySelector('span').textContent = paused ? 'Paused' : 'Running';
}
function updateSpeed() {
  for (const b of $('speed-buttons').children) {
    const active = Number(b.dataset.speed) === speed;
    b.classList.toggle('active', active);
    b.setAttribute('aria-pressed', String(active));
  }
}
function setScene(id) {
  closeMenus();
  scene = createScenario(id);
  selected = scene.objects.find((o) => o.id === scene.focusId);
  seconds = 0;
  retiring = false;
  filters = { satellite: true, spent: true, debris: true };
  speed = 30;
  paused = reduce;
  showTracks = true;
  $('tracks').classList.add('paths-on');
  $('tracks').setAttribute('aria-pressed', 'true');
  $('scenario-title').textContent = SCENARIOS[id][0];
  for (const b of $('scenario-menu').children)
    b.setAttribute('aria-current', String(b.dataset.scenario === id));
  globe.home();
  updatePositions(scene, 0);
  rebuild();
  renderFrame();
  if (id !== 'watch') globe.focus(scene.focusId);
  updatePlay();
  updateSpeed();
  scenarioActions();
  last = performance.now();
}
function renderFrame() {
  globe.render({ objects: visible, tracks, time: seconds, selectedId: selected?.id, showTracks });
  const a = selected && globe.anchor(selected.id);
  const label = $('object-anchor');
  label.hidden =
    !a ||
    !a.visible ||
    a.x >= $('viewport').clientWidth - 90 ||
    a.y < 65 ||
    a.y > $('viewport').clientHeight - 45;
  if (!label.hidden) {
    label.style.left = a.x + 'px';
    label.style.top = a.y + 'px';
  }
  immediate = false;
}
function finishDescent() {
  retiring = false;
  paused = true;
  speed = 30;
  rebuild();
  if (!$('object-menu').hidden) objectList($('object-menu').querySelector('input').value);
  updatePlay();
  updateSpeed();
  scenarioActions();
  message('Pip reached the atmosphere at 120 km. One fewer spacecraft in orbit.');
  chime(true);
}
function tick(now) {
  const dt = Math.min(0.2, Math.max(0, (now - last) / 1000));
  last = now;
  const obscured = document.hidden || !!document.querySelector('dialog[open]');
  if (!obscured) {
    if (!paused) seconds += dt * speed;
    if (now - displayAt >= (reduce ? 60 : 32) || immediate) {
      displayAt = now;
      updatePositions(scene, seconds);
      if (retiring && scene.disposal?.status === 'reentered') finishDescent();
      renderFrame();
    }
    if (now - hudAt >= 180) {
      updateHud();
      hudAt = now;
    }
  }
  requestAnimationFrame(tick);
}
function scenarioActions() {
  let el = $('scenario-actions');
  if (!el) {
    el = document.createElement('div');
    el.id = 'scenario-actions';
    el.className = 'scenario-actions';
    $('viewport').append(el);
  }
  el.innerHTML = '';
  el.hidden = scene.id === 'watch';
  if (el.hidden) return;
  if (scene.id === 'cloud') {
    const label = document.createElement('span');
    label.textContent = 'Since breakup';
    el.append(label);
    for (const [title, t] of [
      ['Start', 0],
      ['1 h', 3600],
      ['6 h', 21600],
      ['1 day', 86400],
    ]) {
      const b = document.createElement('button');
      b.textContent = title;
      b.title = 'See fragments ' + (t ? title + ' after the breakup' : 'at breakup');
      b.onclick = () => {
        seconds = t;
        paused = true;
        updatePositions(scene, t);
        updatePlay();
        updateHud();
        renderFrame();
        globe.focus(scene.focusId);
        chime();
      };
      el.append(b);
    }
  } else if (!scene.disposal) {
    const b = document.createElement('button');
    b.innerHTML = icon('rocket') + 'Return Pip';
    b.title = 'Run Pip’s reserved-fuel retirement plan';
    b.onclick = () => {
      selectObject('pip-2', true);
      const plan = beginDisposal(scene, seconds);
      if (!plan) return;
      speed = (plan.entrySeconds - seconds) / 11;
      paused = false;
      retiring = true;
      rebuild();
      updateSpeed();
      updatePlay();
      scenarioActions();
    };
    el.append(b);
  } else {
    el.textContent =
      scene.disposal.status === 'reentered' ? 'Pip reached entry' : 'Pip is descending';
  }
}
function objectList(query = '') {
  const menu = $('object-menu');
  const list = menu.querySelector('.object-list');
  const focusedId = list.contains(document.activeElement)
    ? document.activeElement.dataset.object
    : null;
  const needle = query.trim().toLowerCase();
  const matches = scene.objects.filter((object) => object.name.toLowerCase().includes(needle));
  const preferredId =
    matches.find((object) => object.id === focusedId)?.id ||
    matches.find((object) => object.id === selected?.id)?.id ||
    matches[0]?.id;
  const fragment = document.createDocumentFragment();
  let preferredButton;
  for (const object of matches) {
    const button = document.createElement('button');
    button.textContent = object.name;
    button.dataset.object = object.id;
    button.setAttribute('aria-current', String(object.id === selected?.id));
    button.tabIndex = object.id === preferredId ? 0 : -1;
    if (button.tabIndex === 0) preferredButton = button;
    button.onclick = () => {
      selectObject(object.id, true);
      $('objects').focus();
    };
    fragment.append(button);
  }
  if (!matches.length) {
    const empty = document.createElement('small');
    empty.textContent = 'No matching objects';
    empty.setAttribute('role', 'status');
    fragment.append(empty);
  }
  list.replaceChildren(fragment);
  if (focusedId) (preferredButton || menu.querySelector('input')).focus();
}
$('object-menu').innerHTML =
  '<input type="search" placeholder="Find an object" aria-label="Find an object"><div class="object-list"></div>';
$('object-menu').querySelector('input').oninput = (e) => objectList(e.target.value);
for (const [id, [name, pict]] of Object.entries(SCENARIOS)) {
  const b = document.createElement('button');
  b.dataset.scenario = id;
  b.innerHTML = icon(pict) + name;
  b.onclick = () => {
    setScene(id);
    $('scenario-toggle').focus();
    chime();
  };
  $('scenario-menu').append(b);
}
for (const [k, label] of Object.entries(LABELS)) {
  const b = document.createElement('button');
  b.dataset.kind = k;
  b.innerHTML = '<b class="' + k + '"></b><span>' + label + '</span><strong></strong>';
  b.onclick = () => {
    filters[k] = !filters[k];
    rebuild();
  };
  $('legend').append(b);
}
for (const n of speeds) {
  const b = document.createElement('button');
  b.textContent = n + '×';
  b.title = 'One second plays ' + n + ' simulation seconds';
  b.dataset.speed = n;
  b.onclick = () => {
    speed = n;
    paused = false;
    updateSpeed();
    updatePlay();
    chime();
  };
  $('speed-buttons').append(b);
}
$('play').onclick = () => {
  paused = !paused;
  updatePlay();
  chime();
};
$('reset').onclick = () => setScene(scene.id);
$('tracks').onclick = () => {
  showTracks = !showTracks;
  $('tracks').classList.toggle('paths-on', showTracks);
  $('tracks').setAttribute('aria-pressed', String(showTracks));
  immediate = true;
};
$('zoom-in').onclick = () => {
  globe.zoom(1.2);
  immediate = true;
};
$('zoom-out').onclick = () => {
  globe.zoom(1 / 1.2);
  immediate = true;
};
$('home').onclick = () => {
  globe.home();
  immediate = true;
};
$('objects').onclick = () => {
  objectList();
  $('object-menu').querySelector('input').value = '';
  toggleMenu('object-menu', 'objects');
};
$('scenario-toggle').onclick = () => toggleMenu('scenario-menu', 'scenario-toggle');
wireMenu('scenario-menu', 'scenario-toggle');
wireMenu('object-menu', 'objects');
document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('.menu-anchor')) closeMenus();
});
document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]')) return;
  if (e.key === 'Escape') {
    const trigger = !$('object-menu').hidden
      ? 'objects'
      : !$('scenario-menu').hidden
        ? 'scenario-toggle'
        : null;
    closeMenus();
    if (trigger) $(trigger).focus();
  }
  if (e.code === 'Space' && !e.repeat && !/BUTTON|INPUT|SELECT|TEXTAREA|A/.test(e.target.tagName)) {
    e.preventDefault();
    $('play').click();
  }
});
$('sound').onclick = () => {
  audioOn = !audioOn;
  $('sound').innerHTML = icon(audioOn ? 'volume-2' : 'volume-x');
  $('sound').setAttribute('aria-pressed', String(audioOn));
  $('sound').setAttribute('aria-label', audioOn ? 'Mute sound' : 'Enable sound');
  $('sound').title = $('sound').getAttribute('aria-label');
  chime();
};
if (!document.documentElement.requestFullscreen) $('fullscreen').hidden = true;
$('fullscreen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    message('Full screen is unavailable in this window.');
  }
};
document.addEventListener('fullscreenchange', () => {
  const on = !!document.fullscreenElement;
  $('fullscreen').innerHTML = icon(on ? 'minimize' : 'maximize');
  $('fullscreen').setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen');
  $('fullscreen').title = $('fullscreen').getAttribute('aria-label');
});
$('observatory').onclick = () => {
  closeMenus();
  globe.home();
  immediate = true;
};
$('engineering').onclick = () => openBay(null, chime);
$('mission-card').onclick = () => openBay('pip', chime);
for (const [button, topic] of [
  ['guide', 'guide'],
  ['cascade', 'cascade'],
  ['model', 'model'],
])
  $(button).onclick = () => openGuide(topic, setScene);
drawPatch($('patch'));
setScene('watch');
requestAnimationFrame(tick);
