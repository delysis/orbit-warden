// All six jobs and hardware ratings are invented for the classroom. Sources attached to
// each technique support its mechanism and readiness. They are not product specifications.
import { EARTH_MU, EARTH_RADIUS_KM, ENTRY_ALTITUDE_KM, disposalArc } from './physics.js';

import { JOBS } from './missions.js';
export { JOBS } from './missions.js';

export const SIZES = ['compact', 'standard', 'large'];
const DAY = 86400;
const MU_SI = EARTH_MU * 1e9;

export const TECHNOLOGIES = [
  {
    id: 'sail',
    name: 'Drag sail',
    phase: 'design',
    readiness: 'Flown in space',
    description:
      'Unfold a thin sail. Even up here, a few air molecules brush against it and slow the satellite.',
    mechanism:
      'More area catches more air. As the orbit shrinks, the thickening air speeds up the descent.',
    partLabel: 'Sail area',
    source: {
      title: 'ESA · ADEO sail demonstration',
      url: 'https://www.esa.int/articles/show-me-your-wings-successful-in-flight-demonstration-of-the-adeo-braking-sail',
    },
    modelNote:
      'A circular-orbit drag model uses average sail area facing the air. Air density increases exponentially as altitude drops.',
    uncertainty:
      'Space weather changes the air density. Twice the density roughly halves the sail’s time.',
  },
  {
    id: 'tether',
    name: 'Electrodynamic tether',
    phase: 'design',
    readiness: 'Deorbit kit flight test planned',
    description:
      'Unroll a conducting ribbon. Current in the ribbon and Earth’s magnetic field make a gentle brake.',
    mechanism:
      'Charged particles around Earth help complete the electric circuit. A longer ribbon can produce a stronger braking force.',
    partLabel: 'Ribbon length',
    source: {
      title: 'PERSEI Space · E.T.PACK-F',
      url: 'https://www.perseispace.com/news/in-orbit-demonstration-advances',
    },
    modelNote:
      'Each ribbon has an assumed average braking force. The model adds this to air drag and budgets electrical power for the device.',
    uncertainty:
      'The current and force change as the ribbon moves through different magnetic fields and charged gas.',
  },
  {
    id: 'dock',
    name: 'Magnetic dock + tug',
    phase: 'service',
    readiness: 'Magnetic docking flown',
    description:
      'A service tug latches onto a special metal docking plate. The tug then lowers the pair into thicker air.',
    mechanism:
      'The plate has to be there already. The magnetic latch holds the two craft together, and the tug’s engine changes their orbit.',
    partLabel: 'Client rating',
    source: {
      title: 'Astroscale · ELSA-d magnetic capture',
      url: 'https://www.astroscale.com/en/news/astroscales-elsa-d-successfully-demonstrates-repeated-magnetic-capture',
    },
    modelNote:
      'The service clock starts with the tug alongside its client. A powered tug lowers their shared orbit. The final unpowered segment uses air drag.',
    uncertainty:
      'The tug’s duty cycle and docking checks can change the schedule. The real demonstration tested magnetic capture.',
  },
  {
    id: 'arm',
    name: 'Robotic arms + tug',
    phase: 'service',
    readiness: 'Removal mission in development',
    description:
      'Padded arms hold a strong part of the old craft. A service tug carries both craft down together.',
    mechanism:
      'A strong outer frame gives the arms a safe place to hold. Fragile panels and loose pieces need other handling.',
    partLabel: 'Client rating',
    source: {
      title: 'ESA · ClearSpace-1',
      url: 'https://www.esa.int/missions/about-us/directorates/operations/space-safety/clearspace-1',
    },
    modelNote:
      'The service clock starts with the tug alongside. Our classroom arms can cradle a reinforced structure during a slow roll.',
    uncertainty:
      'A real team must inspect the client’s shape and motion and verify that its structure can take the load.',
  },
  {
    id: 'propulsion',
    name: 'Deorbit thruster',
    phase: 'design',
    readiness: 'Flown in space',
    description:
      'Save propellant for retirement. A short braking burn bends the far side of the orbit down into the atmosphere.',
    mechanism:
      'The satellite coasts along an ellipse after its burn. A heavier spacecraft needs more propellant to reach the same low point.',
    partLabel: 'Fuel reserve',
    source: {
      title: 'ESA · Aeolus’ final orbit',
      url: 'https://www.esa.int/articles/final-images-before-aeolus-demise',
    },
    modelNote:
      'The fixed retirement burn is idealized as instant. Its two-body coast ends at a 120 km entry boundary. Kit mass includes fuel.',
    uncertainty:
      'The coast time starts at the burn. A real team also plans the burn window and checks its propulsion system.',
  },
  {
    id: 'net',
    name: 'Capture net + tug',
    phase: 'service',
    readiness: 'Net capture flown on a test object',
    description:
      'A soft net wraps a purpose-built practice capsule. A tug holds the net and lowers the orbit of the whole bundle.',
    mechanism:
      'A net can catch an object with no docking plate. This training net needs a compact shape with no sharp wings to snag it.',
    partLabel: 'Client rating',
    source: {
      title: 'University of Surrey · RemoveDEBRIS flight',
      url: 'https://www.surrey.ac.uk/news/removedebris-consortium-wins-prestigious-space-award',
    },
    modelNote:
      'RemoveDEBRIS demonstrated a net on a test object. The full net-and-tug descent in this lab is an experimental service concept.',
    uncertainty:
      'A real net can snag, rebound or miss. The lesson assumes a successful wrap by a tug already alongside.',
  },
];

// Ordered compact, standard, large. cost is classroom credits. value denotes the
// characteristic shown on the kit card, force is a classroom orbit-averaged force in N.
const HARDWARE = {
  sail: [
    { mass: 0.7, power: 1, cost: 3, value: 1.3 },
    { mass: 1.4, power: 2, cost: 5, value: 3.5 },
    { mass: 3.1, power: 3, cost: 8, value: 9 },
  ],
  tether: [
    { mass: 7, power: 4, cost: 9, value: 250, force: 0.00022 },
    { mass: 12, power: 10, cost: 15, value: 650, force: 0.00085 },
    { mass: 20, power: 20, cost: 22, value: 1200, force: 0.0018 },
  ],
  dock: [
    { mass: 6, power: 12, cost: 11, value: 60 },
    { mass: 12, power: 25, cost: 17, value: 180 },
    { mass: 22, power: 45, cost: 23, value: 360 },
  ],
  arm: [
    { mass: 12, power: 30, cost: 16, value: 90 },
    { mass: 25, power: 60, cost: 24, value: 250 },
    { mass: 41, power: 105, cost: 34, value: 420 },
  ],
  propulsion: [
    { mass: 2.8, power: 14, cost: 12, value: 1.7 },
    { mass: 12, power: 32, cost: 22, value: 10 },
    { mass: 22, power: 60, cost: 33, value: 18 },
  ],
  net: [
    { mass: 4, power: 6, cost: 7, value: 22 },
    { mass: 8, power: 12, cost: 12, value: 80 },
    { mass: 14, power: 24, cost: 17, value: 150 },
  ],
};

const TUG = { massKg: 120, thrustN: 0.04, areaM2: 2.5, cutOffKm: 205 };
const COEFFICIENT_OF_DRAG = 2.2;
const closure = { dock: 0.5, arm: 1, net: 0.75 }; // made-up service-check durations in days

// For near-circular motion, da/dt = -rho*Cd*A/m*sqrt(mu*a) - 2*a*F/(m*v).
// Integrate in altitude, so the denser final layers do not break a fixed time step.
function descentProfile(job, kit, tech, densityFactor = 1) {
  const isTug = tech.phase === 'service';
  const mass = job.massKg + kit.mass + (isTug ? TUG.massKg : 0);
  const area = job.areaM2 + (isTug ? TUG.areaM2 : 0) + (tech.id === 'sail' ? 0.72 * kit.value : 0);
  let day = isTug ? closure[tech.id] : 0;
  const points = [{ day: 0, altitudeKm: job.altitudeKm }];
  if (day > 0) points.push({ day, altitudeKm: job.altitudeKm });
  let endPoweredDay;
  let upper = job.altitudeKm;
  while (upper > ENTRY_ALTITUDE_KM) {
    let lower = Math.max(ENTRY_ALTITUDE_KM, upper - 5);
    if (isTug && lower < TUG.cutOffKm && upper > TUG.cutOffKm) lower = TUG.cutOffKm;
    const middle = (lower + upper) / 2;
    const radius = (EARTH_RADIUS_KM + middle) * 1000;
    const speed = Math.sqrt(MU_SI / radius);
    const density = 4e-12 * Math.exp((400 - middle) / 60) * densityFactor;
    const dragRate = ((density * COEFFICIENT_OF_DRAG * area) / mass) * Math.sqrt(MU_SI * radius);
    const force =
      isTug && middle > TUG.cutOffKm ? TUG.thrustN : tech.id === 'tether' ? kit.force : 0;
    const poweredRate = (2 * radius * force) / (mass * speed);
    day += ((upper - lower) * 1000) / (dragRate + poweredRate) / DAY;
    points.push({ day, altitudeKm: lower });
    if (isTug && lower === TUG.cutOffKm) endPoweredDay = day;
    upper = lower;
  }
  return { points, endPoweredDay };
}

function propulsionProfile(job) {
  const arc = disposalArc(job.altitudeKm);
  const points = [];
  for (let i = 0; i <= 50; i++) {
    const eccentric = Math.PI + ((arc.entryE - Math.PI) * i) / 50;
    const time = (eccentric - arc.e * Math.sin(eccentric) - Math.PI) / arc.meanMotion;
    points.push({
      day: time / DAY,
      altitudeKm: arc.a * (1 - arc.e * Math.cos(eccentric)) - EARTH_RADIUS_KM,
    });
  }
  points[0] = { day: 0, altitudeKm: job.altitudeKm };
  points[points.length - 1].altitudeKm = ENTRY_ALTITUDE_KM;
  return { points };
}

function fuelNeeded(job, kit) {
  const initialRadius = EARTH_RADIUS_KM + job.altitudeKm;
  const { a } = disposalArc(job.altitudeKm);
  const circularSpeed = Math.sqrt(EARTH_MU / initialRadius);
  const transferSpeed = Math.sqrt(EARTH_MU * (2 / initialRadius - 1 / a));
  const exhaustKmS = 2.15; // representative effective exhaust speed, identical for all kit sizes
  return (job.massKg + kit.mass) * (1 - Math.exp(-(circularSpeed - transferSpeed) / exhaustKmS));
}

const PART_UNITS = { sail: 'm²', tether: 'm', propulsion: 'kg', dock: 'kg', arm: 'kg', net: 'kg' };

// The sandbox changes the altitude, mass inside the same hull, and relative neutral-air
// density. Fixtures, hull area, electronics, mission deadline and kit allowances stay fixed.
// Altitude clamps to 300–800 km. Mass clamps to 20–350 kg. A density of 0.5, 1 or 2
// scales drag across the whole descent. Other density values use the default of 1.
export function evaluateDesign(jobId, techId, size = 'standard', options = {}) {
  const baseJob = JOBS.find((item) => item.id === jobId);
  const tech = TECHNOLOGIES.find((item) => item.id === techId);
  const sizeIndex = SIZES.indexOf(size);
  if (!baseJob || !tech || sizeIndex === -1)
    throw new RangeError('Unknown engineering job, technique or kit size');
  const bounded = (value, low, high, fallback) =>
    Number.isFinite(value) ? Math.max(low, Math.min(high, value)) : fallback;
  const job = {
    ...baseJob,
    altitudeKm: bounded(options?.altitudeKm, 300, 800, baseJob.altitudeKm),
    massKg: bounded(options?.massKg, 20, 350, baseJob.massKg),
    densityFactor: [0.5, 1, 2].includes(options?.densityFactor) ? options.densityFactor : 1,
  };
  const customized =
    job.altitudeKm !== baseJob.altitudeKm ||
    job.massKg !== baseJob.massKg ||
    job.densityFactor !== 1;
  const kit = HARDWARE[techId][sizeIndex];
  const checks = [];
  function check(label, pass, detail) {
    checks.push({ label, pass, detail });
  }

  const isService = tech.phase === 'service';
  const needsKit = job.phase === 'design';
  check(
    'Installation',
    job.phase === tech.phase,
    job.phase === tech.phase
      ? isService
        ? 'The service tug carries this kit.'
        : 'The kit will be installed before launch.'
      : needsKit
        ? 'This job needs a kit installed before launch.'
        : 'This craft is already up there. A tug must carry its kit.',
  );
  if (techId === 'dock') {
    check(
      'Docking plate',
      job.preparedPlate,
      job.preparedPlate
        ? 'The matching metal plate is fitted.'
        : 'The magnetic latch needs a matching docking plate.',
    );
    check(
      'Spin',
      job.spin === 'Steady',
      job.spin === 'Steady'
        ? 'The client is steady.'
        : 'This docking kit needs the client to hold steady.',
    );
  }
  if (techId === 'arm')
    check(
      'Frame',
      job.grapplePoint,
      job.grapplePoint
        ? 'The arms can hold the reinforced frame.'
        : 'These arms need a verified strong place to grip.',
    );
  if (techId === 'net')
    check(
      'Shape',
      job.netCompatible,
      job.netCompatible
        ? 'The smooth shell is safe to wrap.'
        : 'This net is cleared only for a smooth practice shell.',
    );
  if (isService)
    check(
      'Capacity',
      job.massKg <= kit.value,
      job.massKg <= kit.value
        ? 'The kit can hold this client.'
        : 'A ' + job.massKg + ' kg client exceeds the ' + kit.value + ' kg rating.',
    );
  if (techId === 'propulsion') {
    const fuel = fuelNeeded(job, kit);
    check(
      'Fuel',
      fuel <= kit.value,
      fuel <= kit.value
        ? 'The reserve covers the retirement burn.'
        : 'This craft needs about ' + fuel.toFixed(1) + ' kg of fuel for its retirement burn.',
    );
  }
  check(
    'Mass',
    kit.mass <= job.kitMassLimitKg,
    kit.mass +
      ' kg of hardware for a ' +
      job.kitMassLimitKg +
      ' kg allowance.' +
      (kit.mass > job.kitMassLimitKg ? ' A lighter kit leaves room aboard.' : ''),
  );
  check(
    'Power',
    kit.power <= job.availablePowerW,
    kit.power + ' W required with ' + job.availablePowerW + ' W available.',
  );
  // These hardware checks must pass before the planned descent can actually happen.
  // Funding and scheduling can still rule out a physically working design.
  const entryBlocker = checks.find((c) => !c.pass) ?? null;
  check('Budget', kit.cost <= job.budget, kit.cost + ' of ' + job.budget + ' classroom credits.');

  const path =
    techId === 'propulsion'
      ? propulsionProfile(job)
      : descentProfile(job, kit, tech, job.densityFactor);
  const durationDays = path.points.at(-1).day;
  const timeHints = {
    sail: 'A wider sail catches more air. Very high up, even a big sail can be slow.',
    tether: 'A longer ribbon can brake harder, but it adds weight.',
    propulsion: 'A braking burn still needs time for the satellite to coast into the air.',
    dock: 'The latch holds the craft. The tug still needs time to lower both orbits.',
    arm: 'Grabbing the craft is the first step. The tug still needs time to bring it down.',
    net: 'The net keeps the two craft together. The tug still needs time to bring them down.',
  };
  if (!entryBlocker)
    check(
      'Deadline',
      durationDays <= job.deadlineDays,
      durationDays <= job.deadlineDays
        ? 'This design reaches the entry boundary in time.'
        : 'This trip takes about ' +
            Math.ceil(durationDays).toLocaleString('en-US') +
            ' days. The team has ' +
            job.deadlineDays +
            (job.deadlineDays === 1 ? ' day. ' : ' days. ') +
            timeHints[techId],
    );
  const failed = checks.find((c) => !c.pass);
  const entered = { day: durationDays, label: 'Atmospheric entry' };
  const stages = isService
    ? [
        {
          day: 0,
          label:
            techId === 'dock'
              ? 'Docking checks'
              : techId === 'arm'
                ? 'Arms closing'
                : 'Net opening',
        },
        { day: closure[techId], label: 'Tug lowering orbit' },
        { day: path.endPoweredDay, label: 'Coasting with air drag' },
        entered,
      ]
    : [
        {
          day: 0,
          label:
            techId === 'sail'
              ? 'Sail open'
              : techId === 'tether'
                ? 'Tether extended'
                : 'Burn complete',
        },
        {
          day: durationDays * 0.05,
          label: techId === 'propulsion' ? 'Coasting on ellipse' : 'Orbit shrinking',
        },
        entered,
      ];
  const normal = {
    sail: 'The sail catches the thin air.',
    tether: 'The tether gently brakes the satellite.',
    propulsion: 'One burn starts the coast into thicker air.',
    dock: 'The plate holds while the tug lowers both craft.',
    arm: 'The arms cradle the mapper while the tug lowers both craft.',
    net: 'The wrapped beacon stays attached as the tug descends.',
  };
  return {
    job,
    customized,
    ok: !failed,
    reason: failed?.detail ?? '',
    summary: failed?.detail ?? normal[techId],
    checks,
    cost: kit.cost,
    systemMassKg: kit.mass,
    powerW: kit.power,
    partLabel: tech.partLabel,
    partValue: kit.value + ' ' + PART_UNITS[techId],
    durationDays,
    entryDays: entryBlocker ? null : durationDays,
    entryBlocker,
    profile: path.points,
    stages,
    modelNote: tech.modelNote,
    uncertainty: tech.uncertainty,
  };
}

// Linear interpolation is sufficient between 5 km increments (or the sampled final ellipse).
export function altitudeAtDay(profile, day) {
  if (day <= profile[0].day) return profile[0].altitudeKm;
  if (day >= profile.at(-1).day) return profile.at(-1).altitudeKm;
  let low = 0,
    high = profile.length - 1;
  while (high - low > 1) {
    const mid = (low + high) >>> 1;
    if (profile[mid].day <= day) low = mid;
    else high = mid;
  }
  const a = profile[low],
    b = profile[high];
  return a.altitudeKm + ((b.altitudeKm - a.altitudeKm) * (day - a.day)) / (b.day - a.day);
}
