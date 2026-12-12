import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EARTH_RADIUS_KM,
  EARTH_MU,
  createScenario,
  updatePositions,
  telemetry,
  beginDisposal,
  compareShells,
} from '../src/physics.js';

const distance = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const norm = (v) => Math.hypot(...v);

test('catalogs have unique objects and finite low-Earth orbits; one full orbit closes', () => {
  for (const id of ['watch', 'cloud', 'clean']) {
    const scene = createScenario(id);
    assert.equal(new Set(scene.objects.map((o) => o.id)).size, scene.objects.length);
    assert(scene.objects.some((o) => o.id === scene.focusId));
    for (const o of scene.objects) {
      const start = [...o.position];
      const t = telemetry(o, 0);
      assert(t.perigeeKm > 120 && t.apogeeKm < 2000);
      assert(Math.abs(norm(start) - EARTH_RADIUS_KM - t.altitudeKm) < 1e-7);
      updatePositions({ objects: [o] }, t.periodMin * 60);
      assert(distance(start, o.position) < 1e-7);
      // Centered-difference derivative of the orbit independently agrees with vis-viva.
      updatePositions({ objects: [o] }, -0.01);
      const earlier = [...o.position];
      updatePositions({ objects: [o] }, 0.01);
      assert(Math.abs(distance(earlier, o.position) / 0.02 - t.speedKmS) < 1e-7);
      assert(
        Math.abs(0.5 * t.speedKmS ** 2 - EARTH_MU / norm(start) + EARTH_MU / (2 * o.orbit.a)) <
          1e-8,
      );
    }
  }
});

test('the 72-piece accidental breakup begins together and disperses on different ellipses', () => {
  const scene = createScenario('cloud');
  const family = scene.objects.filter((o) => o.fragment);
  assert.equal(family.length, 72);
  for (const o of family) assert(distance(o.position, family[0].position) < 1e-7);
  updatePositions(scene, 86400);
  assert(Math.max(...family.map((o) => distance(o.position, family[0].position))) > 8000);
  updatePositions(scene, 0);
  for (const o of family) assert(distance(o.position, family[0].position) < 1e-7);
});

test('planned end-of-life disposal is continuous, reaches the entry boundary and supports rewinding', () => {
  const scene = createScenario('clean'),
    start = 2345;
  updatePositions(scene, start);
  const craft = scene.objects[0],
    initial = [...craft.position],
    length = scene.objects.length;
  const plan = beginDisposal(scene, start);
  assert.equal(beginDisposal(scene, start + 20), plan);
  updatePositions(scene, start);
  assert(distance(initial, craft.position) < 1e-6);
  const path = scene.tracks.find((t) => t.id === craft.id);
  assert(distance(path.points[0], initial) < 1e-6);
  assert(Math.abs(norm(path.points.at(-1)) - EARTH_RADIUS_KM - 120) < 1e-6);
  let previous = 421;
  for (let step = 0; step < 10; step++) {
    const time = start + ((plan.entrySeconds - start) * step) / 10;
    updatePositions(scene, time);
    const value = telemetry(craft, time).altitudeKm;
    assert(value < previous && value >= 120);
    previous = value;
  }
  updatePositions(scene, plan.entrySeconds);
  assert.equal(plan.status, 'reentered');
  assert.equal(scene.objects.length, length - 1);
  assert(!scene.tracks.some((t) => t.id === craft.id));
  updatePositions(scene, start - 1);
  assert.equal(plan.status, 'scheduled');
  assert.equal(scene.objects.length, length);
  assert(Math.abs(telemetry(craft, start - 1).altitudeKm - 420) < 1e-7);
  updatePositions(scene, start);
  assert.equal(plan.status, 'lowering');
  assert.equal(scene.tracks.filter((t) => t.id === craft.id).length, 1);
});

test('shell thought experiment conserves large-object inventory and distinguishes cleanup', () => {
  const samples = compareShells(50);
  assert.equal(samples.length, 51);
  assert.deepEqual(samples[0].unmanaged, samples[0].managed);
  for (const row of samples) {
    for (const s of [row.managed, row.unmanaged]) {
      assert(Math.abs(s.large + s.collisions + s.removed - 90) < 1e-8);
      assert(s.large >= 0 && s.fragments > 0);
    }
  }
  const final = samples.at(-1);
  assert(final.unmanaged.collisions > final.managed.collisions);
  assert(final.unmanaged.fragments > final.managed.fragments);
});
