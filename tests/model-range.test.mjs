import test from 'node:test';
import assert from 'node:assert/strict';
import { JOBS, TECHNOLOGIES, SIZES, evaluateDesign, altitudeAtDay } from '../src/engineering.js';
import { createScenario, updatePositions, EARTH_MU } from '../src/physics.js';

test('all design, altitude, mass, and air-density combinations yield ordered finite flight records', () => {
  let combinations = 0;
  for (const job of JOBS)
    for (const technology of TECHNOLOGIES)
      for (const size of SIZES) {
        for (const altitudeKm of [300, 550, 800])
          for (const massKg of [20, 185, 350])
            for (const densityFactor of [0.5, 1, 2]) {
              const result = evaluateDesign(job.id, technology.id, size, {
                altitudeKm,
                massKg,
                densityFactor,
              });
              const points = result.profile;
              assert.equal(points[0].altitudeKm, altitudeKm);
              assert.equal(points.at(-1).altitudeKm, 120);
              assert.equal(points.at(-1).day, result.durationDays);
              assert(result.durationDays > 0 && Number.isFinite(result.durationDays));
              for (let i = 1; i < points.length; i++) {
                assert(points[i].day > points[i - 1].day);
                assert(points[i].altitudeKm <= points[i - 1].altitudeKm);
              }
              assert(
                result.stages.every(
                  (s, i) => Number.isFinite(s.day) && (!i || s.day >= result.stages[i - 1].day),
                ),
              );
              for (const fraction of [0, 0.25, 0.5, 0.75, 1]) {
                const height = altitudeAtDay(points, result.durationDays * fraction);
                assert(height >= 119.999999 && height <= altitudeKm + 1e-6);
              }
              assert.equal(
                result.ok,
                result.checks.every((c) => c.pass),
              );
              combinations++;
            }
      }
  assert.equal(combinations, JOBS.length * TECHNOLOGIES.length * SIZES.length * 3 * 3 * 3);
});

test('one day of Kepler propagation agrees with an independent numerical gravity integrator', () => {
  function derivative(s) {
    const scale = -EARTH_MU / Math.hypot(...s.slice(0, 3)) ** 3;
    return [...s.slice(3), s[0] * scale, s[1] * scale, s[2] * scale];
  }
  function rk4(state, step) {
    const at = (s, k, h) => s.map((v, i) => v + h * k[i]);
    const a = derivative(state),
      b = derivative(at(state, a, step / 2));
    const c = derivative(at(state, b, step / 2)),
      d = derivative(at(state, c, step));
    return state.map((v, i) => v + (step * (a[i] + 2 * b[i] + 2 * c[i] + d[i])) / 6);
  }
  for (const id of ['watch', 'clean', 'cloud']) {
    const obj = createScenario(id).objects[0],
      scene = { objects: [obj] };
    const sample = (t) => {
      updatePositions(scene, t);
      return [...obj.position];
    };
    const before = sample(-0.01),
      after = sample(0.01);
    let state = [...sample(0), ...after.map((x, i) => (x - before[i]) / 0.02)];
    for (let time = 0; time < 86400; time += 10) state = rk4(state, 10);
    const analytical = sample(86400);
    const differenceKm = Math.hypot(...analytical.map((v, i) => v - state[i]));
    assert(differenceKm < 0.05, id + ' reference difference in km: ' + differenceKm);
  }
});
