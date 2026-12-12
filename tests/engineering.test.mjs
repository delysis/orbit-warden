import assert from 'node:assert/strict';
import test from 'node:test';
import { ENTRY_ALTITUDE_KM, disposalArc } from '../src/physics.js';
import { JOBS, TECHNOLOGIES, SIZES, evaluateDesign, altitudeAtDay } from '../src/engineering.js';

test('all jobs and mechanisms have a feasible build, while poor fits produce specific checks', () => {
  const solvedJobs = new Set(),
    flownTech = new Set();
  for (const job of JOBS) {
    for (const tech of TECHNOLOGIES) {
      for (const size of SIZES) {
        const result = evaluateDesign(job.id, tech.id, size);
        assert.equal(
          result.ok,
          result.checks.every((c) => c.pass),
        );
        if (result.ok) {
          solvedJobs.add(job.id);
          flownTech.add(tech.id);
          assert.equal(job.phase, tech.phase);
          assert(result.systemMassKg <= job.kitMassLimitKg);
          assert(result.powerW <= job.availablePowerW);
          assert(result.cost <= job.budget);
          assert(result.durationDays <= job.deadlineDays);
        } else {
          assert(result.reason.length > 0);
        }
        assert.equal(result.profile[0].altitudeKm, job.altitudeKm);
        assert.equal(result.profile.at(-1).altitudeKm, ENTRY_ALTITUDE_KM);
        assert.equal(result.stages[0].day, 0);
        assert.equal(result.stages.at(-1).day, result.durationDays);
        for (let i = 1; i < result.profile.length; i++) {
          assert(result.profile[i].day > result.profile[i - 1].day);
          assert(result.profile[i].altitudeKm <= result.profile[i - 1].altitudeKm);
        }
        for (let i = 1; i < result.stages.length; i++)
          assert(result.stages[i].day > result.stages[i - 1].day);
      }
    }
  }
  assert.equal(solvedJobs.size, JOBS.length);
  assert.equal(flownTech.size, TECHNOLOGIES.length);
});

test('the first mission distinguishes sail time and mass, and a high shell has slower decay', () => {
  assert(evaluateDesign('pip', 'sail', 'standard').ok);
  const small = evaluateDesign('pip', 'sail', 'compact');
  const large = evaluateDesign('pip', 'sail', 'large');
  assert.deepEqual(
    small.checks.filter((c) => !c.pass).map((c) => c.label),
    ['Deadline'],
  );
  assert.deepEqual(
    large.checks.filter((c) => !c.pass).map((c) => c.label),
    ['Mass'],
  );
  assert(large.durationDays < small.durationDays);
  assert(evaluateDesign('relay', 'sail', 'large').durationDays > large.durationDays * 10);
  const standardRibbon = evaluateDesign('relay', 'tether', 'standard');
  const smallRibbon = evaluateDesign('relay', 'tether', 'compact');
  assert(smallRibbon.ok && standardRibbon.ok);
  assert(
    smallRibbon.cost < standardRibbon.cost &&
      smallRibbon.durationDays > standardRibbon.durationDays,
  );
});

test('a capture does not instantly take an object out of orbit', () => {
  for (const [j, t, s] of [
    ['parcel', 'dock', 'compact'],
    ['drum', 'net', 'standard'],
    ['tumbler', 'arm', 'large'],
  ]) {
    const result = evaluateDesign(j, t, s);
    assert(result.ok);
    const startHeight = result.profile[0].altitudeKm;
    const capture = result.stages[1].day;
    assert.equal(altitudeAtDay(result.profile, capture), startHeight);
    assert(altitudeAtDay(result.profile, result.durationDays * 0.7) < startHeight);
    assert.equal(altitudeAtDay(result.profile, result.durationDays + 10), ENTRY_ALTITUDE_KM);
  }
  assert(
    !evaluateDesign('tumbler', 'dock', 'large').checks.find((c) => c.label === 'Docking plate')
      .pass,
  );
});

test('the short propulsive coast and long drag operation are physically different timelines', () => {
  const propulsion = evaluateDesign('cloudwatch', 'propulsion', 'standard');
  const sail = evaluateDesign('pip', 'sail', 'standard');
  const durationSeconds = disposalArc(720).durationSeconds;
  assert(Math.abs(propulsion.durationDays * 86400 - durationSeconds) < 1e-7);
  assert(propulsion.durationDays < 0.1 && sail.durationDays > 20);
  const smallFuel = evaluateDesign('cloudwatch', 'propulsion', 'compact');
  assert(!smallFuel.checks.find((c) => c.label === 'Fuel').pass);
});

test('sandbox trials carry effective conditions through loading, drag, service rating and fuel checks', () => {
  const trial = (options) => evaluateDesign('pip', 'sail', 'standard', options);
  const nominal = trial({});
  assert(!nominal.customized);
  assert.deepEqual(
    nominal.profile,
    trial({ altitudeKm: 420, massKg: 32, densityFactor: 1 }).profile,
  );
  const thick = trial({ densityFactor: 2 });
  assert(thick.customized);
  assert(Math.abs(thick.durationDays * 2 - nominal.durationDays) < 1e-9);
  assert(trial({ altitudeKm: 600 }).durationDays > nominal.durationDays);
  assert(trial({ massKg: 175 }).durationDays > nominal.durationDays);
  assert.equal(trial({ massKg: 500, altitudeKm: 100 }).job.massKg, 350);
  assert.equal(trial({ massKg: 500, altitudeKm: 100 }).job.altitudeKm, 300);
  assert.equal(trial({ densityFactor: 42, massKg: NaN }).customized, false);
  const heavy = evaluateDesign('parcel', 'dock', 'compact', { massKg: 200 });
  assert(!heavy.checks.find((c) => c.label === 'Capacity').pass);
  assert.equal(heavy.job.preparedPlate, true);
  assert.equal(heavy.job.kitMassLimitKg, JOBS.find((j) => j.id === 'parcel').kitMassLimitKg);
  const dry = evaluateDesign('cloudwatch', 'propulsion', 'standard', { massKg: 350 });
  assert(!dry.checks.find((c) => c.label === 'Fuel').pass);
  const lightAir = evaluateDesign('cloudwatch', 'propulsion', 'standard', { densityFactor: 0.5 });
  const denseAir = evaluateDesign('cloudwatch', 'propulsion', 'standard', { densityFactor: 2 });
  assert.deepEqual(lightAir.profile, denseAir.profile);
  assert.equal(JOBS[0].massKg, 32);
});

test('only physically buildable kits have a predicted entry time', () => {
  for (const job of JOBS)
    for (const tech of TECHNOLOGIES)
      for (const size of SIZES) {
        const design = evaluateDesign(job.id, tech.id, size);
        const failed = design.checks.filter((check) => !check.pass);
        const hardwareFailure = failed.find(
          (check) => !['Budget', 'Deadline'].includes(check.label),
        );
        if (hardwareFailure) {
          assert.equal(design.entryDays, null);
          assert.equal(design.entryBlocker, hardwareFailure);
          assert(!design.checks.some((check) => check.label === 'Deadline'));
        } else {
          assert.equal(design.entryBlocker, null);
          assert.equal(design.entryDays, design.durationDays);
        }
      }
  const dry = evaluateDesign('cloudwatch', 'propulsion', 'compact');
  assert.equal(dry.entryBlocker.label, 'Fuel');
  const late = evaluateDesign('pip', 'sail', 'compact');
  assert.equal(late.entryBlocker, null);
  assert(late.entryDays > late.job.deadlineDays);
});
