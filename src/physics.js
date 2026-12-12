// Fictional catalog. Distances are km, times seconds, and +Z is geographic north.
// The spherical two-body model uses Earth's mean radius and standard gravity parameter.
export const EARTH_RADIUS_KM = 6371;
export const EARTH_MU = 398600.4418;
export const ENTRY_ALTITUDE_KM = 120;
const TAU = 2 * Math.PI;
const DEG = Math.PI / 180;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const scaled = (v, n) => v.map((x) => x * n);
const magnitude = (v) => Math.hypot(v[0], v[1], v[2]);

function makeOrbit(a, e, p, q, meanAtEpoch, epoch = 0) {
  return {
    a,
    e,
    p,
    q,
    meanAtEpoch,
    epoch,
    minor: a * Math.sqrt(1 - e * e),
    meanMotion: Math.sqrt(EARTH_MU / (a * a * a)),
    inclinationDeg: Math.acos(Math.max(-1, Math.min(1, cross(p, q)[2]))) / DEG,
  };
}

// p and q form an orthonormal basis in the orbital plane, with p toward perigee.
function elements(meanAltitude, eccentricity, inclination, node, periapsis, anomaly) {
  const i = inclination * DEG;
  const n = node * DEG;
  const w = periapsis * DEG;
  const ascending = [Math.cos(n), Math.sin(n), 0];
  const along = [-Math.sin(n) * Math.cos(i), Math.cos(n) * Math.cos(i), Math.sin(i)];
  const p = ascending.map((v, j) => Math.cos(w) * v + Math.sin(w) * along[j]);
  const q = ascending.map((v, j) => -Math.sin(w) * v + Math.cos(w) * along[j]);
  return makeOrbit(EARTH_RADIUS_KM + meanAltitude, eccentricity, p, q, anomaly * DEG);
}

function eccentricAnomaly(orbit, time) {
  const mean = (orbit.meanAtEpoch + (time - orbit.epoch) * orbit.meanMotion) % TAU;
  let eccentric = mean;
  // All sampled orbits are near-circular. Newton converges in a few iterations.
  for (let i = 0; i < 5; i++) {
    const correction =
      (eccentric - orbit.e * Math.sin(eccentric) - mean) / (1 - orbit.e * Math.cos(eccentric));
    eccentric -= correction;
    if (Math.abs(correction) < 1e-12) break;
  }
  return eccentric;
}

function place(orbit, eccentric, out) {
  const x = orbit.a * (Math.cos(eccentric) - orbit.e);
  const y = orbit.minor * Math.sin(eccentric);
  for (let j = 0; j < 3; j++) out[j] = x * orbit.p[j] + y * orbit.q[j];
  return out;
}

function statePosition(orbit, seconds, out = [0, 0, 0]) {
  return place(orbit, eccentricAnomaly(orbit, seconds), out);
}

function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function object(id, name, kind, description, orbit, fragment = false) {
  return { id, name, kind, description, orbit, fragment, position: statePosition(orbit, 0) };
}

const SATELLITES = [
  ['Luma', 'Reads the brightness of clouds over the ocean.'],
  ['Moss', 'Maps forests and watches how they change with the seasons.'],
  ['Brisa', 'Measures the winds that steer storms across the sea.'],
  ['Aurora', 'Studies the shimmering lights near Earth’s poles.'],
  ['Tern', 'Relays short messages from ships far from shore.'],
  ['Cobalt', 'Measures the changing color of coastal waters.'],
  ['Cirrus', 'Takes pictures of clouds so forecasters can follow the weather.'],
];
const SCRAPS = [
  ['Panel piece', 'A broken piece of a spacecraft panel. It keeps circling Earth.'],
  ['Metal shard', 'A small metal fragment from an old spacecraft.'],
  ['Cover piece', 'A loose part from a spacecraft cover. It has no way to steer.'],
  ['Foil scrap', 'A piece of thermal blanket that once helped keep a spacecraft warm.'],
];

function background(random, active, spent, debris) {
  const catalog = [];
  const typicalPlanes = [28.5, 51.6, 53, 70, 82.5, 97.6, 98.2];
  function orbit(kind) {
    const inclination =
      typicalPlanes[Math.floor(random() * typicalPlanes.length)] + (random() - 0.5);
    const altitude = kind === 'satellite' ? 395 + 580 * random() : 435 + 935 * random();
    const eccentricity = (kind === 'satellite' ? 0.003 : 0.017) * random();
    return elements(
      altitude,
      eccentricity,
      inclination,
      random() * 360,
      random() * 360,
      random() * 360,
    );
  }
  for (let index = 0; index < active; index++) {
    const [base, role] = SATELLITES[index % SATELLITES.length];
    const number = 1 + Math.floor(index / SATELLITES.length);
    catalog.push(
      object('sat-' + (index + 1), base + '-' + number, 'satellite', role, orbit('satellite')),
    );
  }
  for (let index = 0; index < spent; index++) {
    const rocket = index % 3 !== 2;
    const name = rocket ? 'Upper stage ' : 'Retired craft ';
    const text = rocket
      ? 'This empty rocket stage finished its job. It still follows an orbit.'
      : 'This satellite has finished its mission and can no longer steer.';
    catalog.push(object('spent-' + (index + 1), name + (index + 1), 'spent', text, orbit('spent')));
  }
  for (let index = 0; index < debris; index++) {
    const [name, text] = SCRAPS[index % SCRAPS.length];
    catalog.push(
      object('debris-' + (index + 1), name + ' ' + (index + 1), 'debris', text, orbit('debris')),
    );
  }
  return catalog;
}

function kestrel() {
  return object(
    'kestrel-1',
    'Kestrel-1',
    'satellite',
    'A weather satellite that watches cloud bands curl around storms.',
    elements(690, 0.0011, 98, 43.6, 24, 23.9),
  );
}

// Each family member starts at the same point. Its slightly different motion
// defines a new ellipse. This illustrates passive spreading after an old tank split.
function fragmentFamily(random, count) {
  const reference = elements(805, 0, 71, -51, 23, 0);
  const r = reference.a;
  const radial = reference.p;
  const transverse = reference.q;
  const normal = cross(radial, transverse);
  const circularSpeed = Math.sqrt(EARTH_MU / r);
  return Array.from({ length: count }, (_, index) => {
    const dr = (random() - 0.5) * 0.033;
    const dt = (random() - 0.5) * 0.095;
    const dn = (random() - 0.5) * 0.033;
    const v = radial.map(
      (value, j) => value * dr + transverse[j] * (circularSpeed + dt) + normal[j] * dn,
    );
    const position = scaled(radial, r);
    const angularMomentum = cross(position, v);
    const vCrossH = cross(v, angularMomentum);
    const eccentricityVector = vCrossH.map((x, j) => x / EARTH_MU - radial[j]);
    const e = magnitude(eccentricityVector);
    const p = e > 1e-12 ? scaled(eccentricityVector, 1 / e) : radial;
    const q = cross(scaled(angularMomentum, 1 / magnitude(angularMomentum)), p);
    const a = 1 / (2 / r - dot(v, v) / EARTH_MU);
    const eccentric = Math.atan2(
      dot(position, q) / (a * Math.sqrt(1 - e * e)),
      dot(position, p) / a + e,
    );
    const orbit = makeOrbit(a, e, p, q, eccentric - e * Math.sin(eccentric));
    return object(
      'cloud-' + (index + 1),
      'Cloud fragment ' + (index + 1),
      'debris',
      'One piece of an old rocket tank that split. Its journey started beside the other amber fragments.',
      orbit,
      true,
    );
  });
}

export function trackFor(obj, segments = 192) {
  const orbit = obj.orbit;
  const points = [];
  if (obj.disposal && orbit === obj.disposal.lowerOrbit) {
    const { startSeconds, entrySeconds } = obj.disposal;
    for (let i = 0; i <= segments; i++) {
      points.push(
        statePosition(orbit, startSeconds + ((entrySeconds - startSeconds) * i) / segments),
      );
    }
  } else {
    for (let i = 0; i <= segments; i++) points.push(place(orbit, (TAU * i) / segments, [0, 0, 0]));
  }
  return { id: obj.id, kind: obj.kind, points };
}

export function createScenario(id = 'watch') {
  if (!['watch', 'cloud', 'clean'].includes(id)) throw new RangeError('Unknown orbital scenario');
  const random = seeded(0x19a05);
  let objects, focusId;
  if (id === 'cloud') {
    const family = fragmentFamily(random, 72);
    objects = [...family, ...background(random, 20, 12, 56)];
    focusId = family[0].id;
  } else if (id === 'clean') {
    const pip = object(
      'pip-2',
      'Pip-2',
      'satellite',
      'This little weather satellite has finished its sky maps. Its team saved fuel to bring it home.',
      elements(420, 0, 55, 1.7, 58, 0),
    );
    objects = [pip, ...background(random, 25, 15, 88)];
    focusId = pip.id;
  } else {
    objects = [kestrel(), ...background(random, 27, 14, 118)];
    focusId = 'kestrel-1';
  }
  // Show a representative few orbital paths. All catalog dots still move on their own ellipses.
  const trackObjects = [objects[0]];
  for (const kind of ['satellite', 'spent', 'debris']) {
    const group = objects.filter((o) => o.kind === kind && o.id !== focusId && !o.fragment);
    trackObjects.push(group[0], group[Math.floor(group.length * 0.6)]);
  }
  return {
    id,
    focusId,
    cloudId: id === 'cloud' ? focusId : null,
    objects,
    tracks: trackObjects.filter(Boolean).map((o) => trackFor(o)),
    disposal: null,
  };
}

// Fixed educational end-of-life arc from a circular orbit. The illustration ends at
// 120 km, before atmospheric flight or any ground location can be inferred.
export function disposalArc(altitudeKm) {
  const initialRadius = EARTH_RADIUS_KM + altitudeKm;
  const lowRadius = EARTH_RADIUS_KM + 50;
  const a = (initialRadius + lowRadius) / 2;
  const e = (initialRadius - lowRadius) / (initialRadius + lowRadius);
  const meanMotion = Math.sqrt(EARTH_MU / (a * a * a));
  const entryE = TAU - Math.acos((1 - (EARTH_RADIUS_KM + ENTRY_ALTITUDE_KM) / a) / e);
  const durationSeconds = (entryE - e * Math.sin(entryE) - Math.PI) / meanMotion;
  return { a, e, meanMotion, entryE, durationSeconds };
}

// This single predetermined end-of-life plan is available only for the retiring weather craft.
// At its current point in a circular orbit, a short braking burn starts a lower ellipse.
export function beginDisposal(scene, seconds) {
  if (scene.id !== 'clean' || !Number.isFinite(seconds)) return null;
  if (scene.disposal) return scene.disposal;
  const obj = scene.objects.find((o) => o.id === 'pip-2');
  if (!obj) return null;
  const original = obj.orbit;
  const angle = eccentricAnomaly(original, seconds);
  const radial = statePosition(original, seconds).map((x) => x / original.a);
  const along = original.q.map((v, j) => v * Math.cos(angle) - original.p[j] * Math.sin(angle));
  const arc = disposalArc(original.a - EARTH_RADIUS_KM);
  const lowerOrbit = makeOrbit(
    arc.a,
    arc.e,
    scaled(radial, -1),
    scaled(along, -1),
    Math.PI,
    seconds,
  );
  const entrySeconds = seconds + arc.durationSeconds;
  const record = {
    id: obj.id,
    startSeconds: seconds,
    entrySeconds,
    status: 'lowering',
    original,
    lowerOrbit,
    object: obj,
  };
  obj.disposal = record;
  obj.orbit = lowerOrbit;
  scene.disposal = record;
  scene.tracks = scene.tracks.map((t) => (t.id === obj.id ? trackFor(obj) : t));
  return record;
}

export function updatePositions(scene, seconds) {
  const plan = scene.disposal;
  if (plan) {
    const status =
      seconds >= plan.entrySeconds
        ? 'reentered'
        : seconds < plan.startSeconds
          ? 'scheduled'
          : 'lowering';
    if (status !== plan.status) {
      plan.status = status;
      const obj = plan.object;
      obj.orbit = status === 'scheduled' ? plan.original : plan.lowerOrbit;
      if (status === 'reentered') {
        statePosition(obj.orbit, plan.entrySeconds, obj.position);
        scene.objects = scene.objects.filter((o) => o.id !== obj.id);
        scene.tracks = scene.tracks.filter((t) => t.id !== obj.id);
      } else {
        if (!scene.objects.includes(obj)) scene.objects.unshift(obj);
        scene.tracks = [trackFor(obj), ...scene.tracks.filter((t) => t.id !== obj.id)];
      }
    }
  }
  for (const o of scene.objects) statePosition(o.orbit, seconds, o.position);
  return scene.objects;
}

export function telemetry(obj, seconds) {
  const orbit = obj.orbit;
  const anomaly = eccentricAnomaly(orbit, seconds);
  const radius = orbit.a * (1 - orbit.e * Math.cos(anomaly));
  return {
    altitudeKm: radius - EARTH_RADIUS_KM,
    speedKmS: Math.sqrt(EARTH_MU * (2 / radius - 1 / orbit.a)),
    periodMin: TAU / orbit.meanMotion / 60,
    inclinationDeg: orbit.inclinationDeg,
    perigeeKm: orbit.a * (1 - orbit.e) - EARTH_RADIUS_KM,
    apogeeKm: orbit.a * (1 + orbit.e) - EARTH_RADIUS_KM,
  };
}

// A separate thought experiment about feedback in ONE invented shell, with no launches.
// These illustrative coefficients are not fitted to a real orbital population.
// Values are ensemble means: a fractional collision is an expectation, not an event.
export function compareShells(years = 50) {
  const start = () => ({ large: 90, fragments: 120, collisions: 0, removed: 0 });
  const unmanaged = start(),
    managed = start();
  const result = [];
  const duration = Math.max(0, Math.min(200, Math.floor(years)));
  function step(state, removalPerYear) {
    const dt = 1 / 12;
    const removed = Math.min(state.large, removalPerYear * dt);
    state.large -= removed;
    state.removed += removed;
    // Only fragment–large-object hits seed more fragments in this simple model.
    const hits = Math.min(
      state.large,
      state.fragments,
      0.000018 * state.large * state.fragments * dt,
    );
    state.large -= hits;
    state.collisions += hits;
    // Each event consumes one fragment and leaves 24. Slow drag removes some every year.
    state.fragments = (state.fragments + (24 - 1) * hits) * Math.exp(-0.006 * dt);
  }
  for (let year = 0; year <= duration; year++) {
    result.push({ year, unmanaged: { ...unmanaged }, managed: { ...managed } });
    for (let month = 0; month < 12 && year < duration; month++) {
      step(unmanaged, 0);
      step(managed, 2);
    }
  }
  return result;
}
