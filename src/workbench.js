// Orthographic spacecraft workbench. Face lighting and depth sorting share the
// camera used by the mechanical links, panel grids and deployment animation.
const TAU = Math.PI * 2;
const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
const mix = (a, b, t) => a + (b - a) * t;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const add = (a, b) => a.map((v, i) => v + b[i]);
const sub = (a, b) => a.map((v, i) => v - b[i]);
const times = (v, s) => v.map((x) => x * s);
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (v) => times(v, 1 / (Math.hypot(...v) || 1));
const ease = (t) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};
const SUN = unit([-0.63, 0.96, 0.53]);
const GOLD = [208, 162, 85],
  LIGHT_GOLD = [232, 199, 133],
  DARK_GOLD = [150, 116, 73];
const SILVER = [171, 186, 192],
  WHITE = [214, 220, 216],
  GRAPHITE = [77, 92, 101];
const BLUE = [40, 83, 136],
  MINT = [107, 196, 173],
  ORANGE = [228, 144, 81];
const edge = 'rgba(15,30,38,.67)';
function shade(color, light) {
  return 'rgb(' + color.map((v) => Math.round(clamp(v * light, 0, 255))).join(',') + ')';
}

function spacecraft(parts) {
  function face(points, color, stroke = edge, opacity = 1, double = false) {
    const normal = unit(cross(sub(points[1], points[0]), sub(points[2], points[0])));
    const illumination = dot(normal, SUN);
    const light = 0.52 + 0.61 * (double ? Math.abs(illumination) : Math.max(0, illumination));
    parts.push({ points, fill: shade(color, light), stroke, opacity, normal, double, width: 0.55 });
  }
  function line(a, b, color, width = 1, opacity = 1, dash = null) {
    parts.push({ points: [a, b], stroke: color, width, opacity, dash });
  }
  function box(c, d, color) {
    const [x, y, z] = c,
      [h, k, l] = d.map((v) => v / 2);
    const a = [x - h, y - k, z - l],
      b = [x + h, y - k, z - l],
      e = [x - h, y + k, z - l],
      f = [x + h, y + k, z - l];
    const j = [x - h, y - k, z + l],
      m = [x + h, y - k, z + l],
      n = [x - h, y + k, z + l],
      p = [x + h, y + k, z + l];
    face([a, e, f, b], color);
    face([j, m, p, n], color);
    face([e, n, p, f], color);
    face([a, b, m, j], color);
    face([a, j, n, e], color);
    face([b, f, p, m], color);
  }
  // Circular ends and faceted sides along an arbitrary 3D axis.
  function cylinder(a, b, ra, rb, color, segments = 12, cap = true) {
    const axis = unit(sub(b, a)),
      basis = unit(cross(axis, Math.abs(axis[1]) > 0.92 ? [1, 0, 0] : [0, 1, 0]));
    const perp = cross(axis, basis),
      low = [],
      high = [];
    for (let i = 0; i < segments; i++) {
      const angle = (i * TAU) / segments;
      const radial = add(times(basis, Math.cos(angle)), times(perp, Math.sin(angle)));
      low.push(add(a, times(radial, ra)));
      high.push(add(b, times(radial, rb)));
    }
    for (let i = 0; i < segments; i++) {
      const j = (i + 1) % segments;
      face([low[i], low[j], high[j], high[i]], color, 'rgba(30,42,50,.25)');
    }
    if (cap) {
      face([...low].reverse(), color);
      face(high, color);
    }
  }
  function panels(x, y, z, reach) {
    for (const sign of [-1, 1]) {
      const s = sign,
        z0 = z + s * 0.6,
        z1 = z + s * (0.6 + 0.88 * reach);
      cylinder([x, y, z + s * 0.29], [x, y, z0], 0.042, 0.042, SILVER, 6);
      const x0 = x - 0.47,
        x1 = x + 0.47;
      face(
        [
          [x0, y, z0],
          [x1, y, z0],
          [x1, y, z1],
          [x0, y, z1],
        ],
        BLUE,
        '#8aafc1',
        1,
        true,
      );
      for (let i = 1; i < 6; i++)
        line(
          [mix(x0, x1, i / 6), y + 0.003, z0],
          [mix(x0, x1, i / 6), y + 0.003, z1],
          '#7699b3',
          0.45,
        );
      for (let i = 1; i < 5; i++)
        line(
          [x0, y + 0.003, mix(z0, z1, i / 5)],
          [x1, y + 0.003, mix(z0, z1, i / 5)],
          '#789bb0',
          0.4,
        );
      line([x0, y, z0], [x0, y, z1], '#c0c7bd', 1);
      line([x0, y, z1], [x1, y, z1], '#aeaca0', 1);
    }
  }
  function bus(x, s) {
    cylinder([x - 0.6 * s, 0, 0], [x + 0.58 * s, 0, 0], 0.41 * s, 0.41 * s, GOLD, 8);
    cylinder([x - 0.68 * s, 0, 0], [x - 0.55 * s, 0, 0], 0.43 * s, 0.43 * s, SILVER, 8);
    cylinder([x + 0.47 * s, 0, 0], [x + 0.63 * s, 0, 0], 0.425 * s, 0.425 * s, SILVER, 8);
    box([x + 0.025 * s, 0.393 * s, 0], [0.66 * s, 0.072 * s, 0.37 * s], WHITE);
    box([x + 0.13 * s, 0, 0.39 * s], [0.36 * s, 0.2 * s, 0.054 * s], GRAPHITE);
    box([x - 0.16 * s, 0.035 * s, 0.41 * s], [0.13 * s, 0.12 * s, 0.033 * s], SILVER);
    cylinder(
      [x - 0.27 * s, 0.3 * s, 0],
      [x - 0.27 * s, 0.68 * s, 0],
      0.042 * s,
      0.027 * s,
      SILVER,
      7,
    );
    cylinder(
      [x - 0.27 * s, 0.66 * s, 0],
      [x - 0.27 * s, 0.73 * s, 0],
      0.09 * s,
      0.09 * s,
      GRAPHITE,
      8,
    );
    for (let j = 0; j < 5; j++) {
      const u = x + (-0.48 + j * 0.18) * s;
      line(
        [u, -0.14 * s, 0.379 * s],
        [u + 0.15 * s, 0.105 * s, 0.39 * s],
        'rgba(250,220,157,.54)',
        0.73,
      );
      line(
        [u + 0.15 * s, 0.105 * s, 0.39 * s],
        [u + 0.1 * s, 0.255 * s, 0.322 * s],
        'rgba(100,82,57,.6)',
        0.65,
      );
    }
  }
  function collar(x, y, z, r) {
    cylinder([x - 0.08, y, z], [x + 0.08, y, z], r, r, WHITE, 14);
    cylinder([x + 0.081, y, z], [x + 0.096, y, z], r * 0.76, r * 0.76, GRAPHITE, 14);
    cylinder([x + 0.097, y, z], [x + 0.103, y, z], r * 0.5, r * 0.5, DARK_GOLD, 12);
  }
  function retired(x, r) {
    const a = x - 0.5 * r,
      b = x + 0.57 * r,
      rr = 0.39 * r;
    cylinder([a, 0, 0], [b, 0, 0], rr, rr, WHITE, 16);
    cylinder([a - 0.08 * r, 0, 0], [a + 0.07 * r, 0, 0], rr * 1.05, rr * 1.05, GRAPHITE, 16);
    cylinder([b - 0.1 * r, 0, 0], [b + 0.044 * r, 0, 0], rr * 1.03, rr * 1.03, SILVER, 16);
    cylinder([b + 0.042 * r, 0, 0], [b + 0.23 * r, 0, 0], rr * 0.83, rr * 0.45, GRAPHITE, 12);
    // High-contrast band on the cooperative target.
    cylinder([x + 0.11 * r, 0, 0], [x + 0.22 * r, 0, 0], rr * 1.014, rr * 1.014, ORANGE, 16);
  }
  function sail(x, deployment, kit) {
    const a = kit * (0.17 + 1.48 * deployment);
    const origin = [x + 0.6, 0, 0];
    const hub = [x + 0.68, 0, 0];
    cylinder(origin, hub, 0.21, 0.21, GRAPHITE, 8);
    // Each triangular membrane has lightly creased facets, carried on four booms.
    const corners = [
      [x + 0.69, a, 0],
      [x + 0.78, 0, a],
      [x + 0.72, -a, 0],
      [x + 0.79, 0, -a],
    ];
    for (let j = 0; j < 4; j++) {
      const p = corners[j],
        q = corners[(j + 1) % 4],
        center = times(add(p, q), 0.5);
      center[0] -= 0.09 * deployment;
      const mid = add(times(hub, 0.35), times(center, 0.65));
      mid[0] += 0.05 * deployment;
      face([hub, p, mid], j % 2 ? WHITE : LIGHT_GOLD, 'rgba(246,212,148,.54)', 0.9, true);
      face([p, center, mid], j % 2 ? SILVER : GOLD, 'rgba(246,212,148,.42)', 0.9, true);
      face([center, q, mid], j % 2 ? WHITE : LIGHT_GOLD, 'rgba(230,205,154,.38)', 0.94, true);
      face([q, hub, mid], j % 2 ? SILVER : GOLD, 'rgba(230,205,154,.38)', 0.94, true);
      line(hub, p, '#f0d6a0', 1.65);
      line(p, q, '#c4d2ce', 0.8);
      for (let k = 1; k < 4; k++) {
        const t = k * 0.2;
        line(
          add(times(hub, 1 - t), times(p, t)),
          add(times(hub, 1 - t), times(q, t)),
          'rgba(118,115,101,.46)',
          0.48,
        );
      }
    }
  }
  function tether(x, dep, kit) {
    const start = [x + 0.54, -0.18, 0.02];
    cylinder([x + 0.44, -0.18, 0], [x + 0.68, -0.18, 0], 0.25, 0.25, SILVER, 12);
    const len = 0.14 + 2.7 * dep * kit;
    const pt = (t) => [
      start[0] + len * t,
      start[1] - 0.44 * Math.sin(t * Math.PI) * dep - 0.4 * t,
      start[2] + 0.1 * Math.sin(t * Math.PI),
    ];
    for (let i = 0; i < 18; i++) line(pt(i / 18), pt((i + 1) / 18), '#c5d5ce', 1.45);
    const tail = pt(1);
    cylinder(add(tail, [-0.08, 0, 0]), add(tail, [0.11, 0, 0]), 0.095, 0.095, LIGHT_GOLD, 8);
    box(add(tail, [0.12, 0, 0]), [0.04, 0.25, 0.17], SILVER);
  }
  function arm(x, target, dep, kit, side) {
    const a = [x + 0.18, side * 0.31, side * 0.11],
      b = [x + 0.34 + dep * 0.42, side * (0.75 + kit * 0.12), side * 0.18];
    const end = [mix(x + 0.28, target - 0.48, dep), side * mix(0.57, 0.21, dep), side * 0.17];
    cylinder(a, b, 0.072, 0.072, LIGHT_GOLD, 8);
    cylinder(b, end, 0.061, 0.055, SILVER, 8);
    for (const [i, p] of [a, b, end].entries()) {
      cylinder(
        add(p, [0, 0, -0.1]),
        add(p, [0, 0, 0.1]),
        i === 2 ? 0.09 : 0.12,
        i === 2 ? 0.09 : 0.12,
        GRAPHITE,
        10,
      );
      cylinder(add(p, [0, 0, 0.1]), add(p, [0, 0, 0.119]), 0.065, 0.065, LIGHT_GOLD, 10);
    }
    for (const s of [-1, 1]) {
      const elbow = add(end, [0.08, s * 0.1, 0]),
        tip = add(end, [0.17, s * 0.047, 0]);
      cylinder(end, elbow, 0.025, 0.025, SILVER, 6);
      cylinder(elbow, tip, 0.024, 0.018, SILVER, 6);
    }
  }
  function net(target, dep, kit) {
    const rows = 7,
      cols = 12;
    const from = target - 0.74,
      to = target + 0.71,
      span = (to - from) * dep;
    // The sleeve opens around the retired object, then a soft end contracts.
    const at = (i, j) => {
      const t = i / rows,
        theta = ((j + (i % 2) * 0.5) * TAU) / cols;
      const radius =
        (0.16 + (0.43 + 0.085 * kit - 0.17 * Math.abs(t * 2 - 1)) * dep) *
        (1 - 0.6 * ease((dep - 0.86) / 0.14) * t ** 6);
      return [from + t * span, radius * Math.cos(theta), radius * Math.sin(theta)];
    };
    for (let i = 0; i < rows; i++)
      for (let j = 0; j < cols; j++) {
        const next = i % 2 ? j + 1 : j - 1;
        const color = i % 3 === 0 ? '#d2b78a' : '#b4c5ae';
        line(at(i, j), at(i + 1, j), color, 0.7, 0.94);
        line(at(i, j), at(i + 1, next), color, 0.7, 0.94);
      }
    for (const i of [0, rows])
      for (let j = 0; j < cols; j++) line(at(i, j), at(i, j + 1), '#e5be78', 1);
  }
  return { bus, panels, collar, retired, sail, tether, arm, net, cylinder, face, line };
}

function buildCraft(tech, kit, dep, tugPowered) {
  const parts = [],
    g = spacecraft(parts);
  if (tech === 'sail') {
    g.bus(-0.47, 0.93);
    g.panels(-0.71, 0.12, 0, 0.6);
    g.sail(-0.43, dep, kit);
  } else if (tech === 'tether') {
    g.bus(-1.0, 1);
    g.panels(-1.05, 0.02, 0, 0.9);
    g.tether(-1.0, dep, kit);
  } else if (tech === 'propulsion') {
    g.bus(0.21, 1.25);
    g.panels(0.35, 0.02, 0, 1.25);
    const x = -0.63;
    g.cylinder([x - 0.22, 0, 0], [x, 0, 0], 0.2, 0.29, GOLD, 12);
    g.cylinder([x - 0.5, 0, 0], [x - 0.22, 0, 0], 0.25 * kit, 0.11, GRAPHITE, 14);
    g.cylinder([x - 0.54, 0, 0], [x - 0.5, 0, 0], 0.25 * kit, 0.25 * kit, SILVER, 14);
    g.cylinder([x - 0.554, 0, 0], [x - 0.55, 0, 0], 0.19 * kit, 0.19 * kit, GRAPHITE, 14);
    // The fixed retirement burn has already ended when this flight clock starts.
  } else {
    const left = tech === 'dock' ? -0.68 : -1.14;
    const target = tech === 'dock' ? mix(1.41, left + 1.36 * (0.82 + kit * 0.15), dep) : 1.15;
    g.bus(left, 0.86);
    g.panels(left - 0.1, 0.02, 0, 0.84);
    const nozzle = left - 0.6;
    g.cylinder([nozzle - 0.13, 0, 0], [nozzle + 0.1, 0, 0], 0.13, 0.09, GRAPHITE, 12);
    if (tugPowered) {
      for (let j = 0; j < 10; j++) {
        const a = (j * TAU) / 10,
          b = ((j + 1) * TAU) / 10;
        g.face(
          [
            [nozzle - 0.13, 0.12 * Math.sin(a), 0.12 * Math.cos(a)],
            [nozzle - 0.13, 0.12 * Math.sin(b), 0.12 * Math.cos(b)],
            [nozzle - 0.77, 0, 0],
          ],
          [101, 192, 232],
          null,
          0.18,
          true,
        );
      }
      g.line([nozzle - 0.13, 0, 0], [nozzle - 0.44, 0, 0], '#c5edf3', 1.7, 0.82);
    }
    g.retired(target, 0.82 + kit * 0.15);
    if (tech === 'dock') {
      g.collar(left + 0.64, 0, 0, 0.3 * kit);
      g.cylinder([target - 0.67, 0, 0], [target - 0.47, 0, 0], 0.25, 0.31, GRAPHITE, 12);
      g.cylinder([target - 0.7, 0, 0], [target - 0.65, 0, 0], 0.3, 0.3, WHITE, 12);
    } else if (tech === 'arm') {
      g.panels(target + 0.24, 0.03, 0, 0.85);
      g.arm(left, target, dep, kit, -1);
      g.arm(left, target, dep, kit, 1);
    } else {
      g.cylinder([left + 0.48, 0, 0], [left + 0.74, 0, 0], 0.22, 0.3, GRAPHITE, 12);
      g.net(target, dep, kit);
      for (const s of [-1, 1])
        g.line([left + 0.72, 0.13 * s, 0], [target - 0.74, 0.34 * s, 0], '#c6c4a7', 0.95);
    }
  }
  return parts;
}

function starField(ctx, w, h) {
  let state = 79843;
  const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  const bg = ctx.createRadialGradient(w * 0.52, h * 0.45, 0, w * 0.55, h * 0.48, w * 0.72);
  bg.addColorStop(0, '#10212b');
  bg.addColorStop(0.58, '#0a1821');
  bg.addColorStop(1, '#061018');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < Math.ceil((w * h) / 920); i++) {
    const x = rand() * w,
      y = rand() * h,
      v = rand();
    ctx.fillStyle = 'rgba(172,205,214,' + (0.1 + v * 0.5) + ')';
    ctx.beginPath();
    ctx.arc(x, y, 0.3 + v * v * 0.57, 0, TAU);
    ctx.fill();
  }
}
function horizon(ctx, w, h, entry) {
  const r = w * 1.35,
    cx = w * 0.32,
    cy = h * mix(1.29, 0.68, entry) + r;
  const halo = ctx.createRadialGradient(cx, cy, r - h * 0.055, cx, cy, r + h * 0.08);
  halo.addColorStop(0, 'rgba(36,90,118,.66)');
  halo.addColorStop(0.3, 'rgba(65,144,184,.90)');
  halo.addColorStop(0.43, 'rgba(120,198,217,.74)');
  halo.addColorStop(0.51, 'rgba(77,149,186,.40)');
  halo.addColorStop(1, 'rgba(43,127,180,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);
  const ground = ctx.createLinearGradient(0, cy - r, 0, cy - r + h * 0.47);
  ground.addColorStop(0, '#32657a');
  ground.addColorStop(0.46, '#16384a');
  ground.addColorStop(1, '#0c2434');
  ctx.fillStyle = ground;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 0.9, 0, TAU);
  ctx.fill();
}
function draftMarks(ctx, w, h) {
  ctx.strokeStyle = 'rgba(134,185,193,.41)';
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  for (const x of [13, w - 13])
    for (const y of [13, h - 13]) {
      ctx.moveTo(x, y + (y < 20 ? 6 : -6));
      ctx.lineTo(x, y);
      ctx.lineTo(x + (x < 20 ? 6 : -6), y);
    }
  ctx.stroke();
}

export function createWorkbench(canvas) {
  const ctx = canvas.getContext('2d'),
    controller = new AbortController();
  const sky = document.createElement('canvas'),
    skyCtx = sky.getContext('2d');
  let width = 0,
    height = 0,
    ratio = 1,
    lastKey = '',
    yaw = 0.55,
    pitch = 0.35;
  let current = { techId: 'sail', size: 'standard', progress: 0, phase: 'design', altitudeKm: 700 };
  let lastType = '',
    pointer = null,
    previous = null,
    disposed = false;
  const signal = controller.signal;
  canvas.style.touchAction = 'none';
  canvas.style.cursor = 'grab';
  function draw(model) {
    if (disposed || !ctx) return;
    current = model;
    const tech = ['sail', 'tether', 'dock', 'arm', 'propulsion', 'net'].includes(model.techId)
      ? model.techId
      : 'sail';
    const phase = model.phase || 'design';
    const deployment = ease(model.captureFraction ?? 1),
      tugPowered = !!model.tugPowered;
    const kit = { compact: 0.8, standard: 1, large: 1.23 }[model.size] || 1;
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      dpr = Math.min(2, window.devicePixelRatio || 1);
    if (!w || !h) return;
    if (tech !== lastType) {
      yaw = tech === 'sail' ? 0.82 : 0.53;
      pitch = tech === 'sail' ? 0.34 : 0.32;
      lastType = tech;
    }
    if (w !== width || h !== height || dpr !== ratio) {
      width = w;
      height = h;
      ratio = dpr;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sky.width = canvas.width;
      sky.height = canvas.height;
      skyCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      starField(skyCtx, w, h);
      lastKey = '';
    }
    const altitude = Number.isFinite(model.altitudeKm) ? model.altitudeKm : 700;
    const entry = phase === 'design' ? 0 : ease((264 - altitude) / 144);
    const key = [
      tech,
      kit,
      phase,
      Math.round(deployment * 750),
      tugPowered,
      Math.round(entry * 100),
      yaw,
      pitch,
      w,
      h,
    ].join(',');
    if (key === lastKey) return;
    lastKey = key;
    ctx.drawImage(sky, 0, 0, w, h);
    if (entry > 0.001) horizon(ctx, w, h, entry);
    if (phase === 'design') draftMarks(ctx, w, h);
    const parts = buildCraft(tech, kit, deployment, tugPowered);
    const cyaw = Math.cos(yaw),
      syaw = Math.sin(yaw),
      cp = Math.cos(pitch),
      sp = Math.sin(pitch);
    const right = [cyaw, 0, -syaw],
      up = [-sp * syaw, cp, -sp * cyaw],
      front = [cp * syaw, sp, cp * cyaw];
    const scale =
      Math.min(w * 0.208, h * 0.295) * (tech === 'sail' ? 0.9 / Math.max(1, kit * 0.88) : 1);
    const ox = w * 0.5,
      oy = h * (0.51 - 0.07 * entry);
    const project = (p) => [ox + dot(right, p) * scale, oy - dot(up, p) * scale];
    for (const part of parts) {
      part.depth = part.points.reduce((a, p) => a + dot(front, p), 0) / part.points.length;
      if (part.points.length === 2) part.depth += 0.0025;
    }
    parts.sort((a, b) => a.depth - b.depth);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (const part of parts) {
      if (part.normal && !part.double && dot(part.normal, front) < -0.001) continue;
      const points = part.points.map(project);
      ctx.globalAlpha = part.opacity;
      ctx.beginPath();
      ctx.moveTo(...points[0]);
      for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i]);
      if (part.fill) {
        ctx.closePath();
        ctx.fillStyle = part.fill;
        ctx.fill();
      }
      if (part.stroke) {
        ctx.lineWidth = part.width;
        ctx.strokeStyle = part.stroke;
        ctx.setLineDash(part.dash || []);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    ctx.setLineDash([]);
  }
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0 || pointer !== null) return;
      pointer = e.pointerId;
      previous = [e.clientX, e.clientY];
      canvas.setPointerCapture(pointer);
      canvas.style.cursor = 'grabbing';
    },
    { signal },
  );
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerId !== pointer) return;
      const dx = e.clientX - previous[0],
        dy = e.clientY - previous[1];
      yaw -= dx * 0.012;
      pitch = clamp(pitch + dy * 0.011, -1.25, 1.25);
      previous = [e.clientX, e.clientY];
      draw(current);
    },
    { signal },
  );
  function release(e) {
    if (e.pointerId === pointer) {
      pointer = null;
      canvas.style.cursor = 'grab';
    }
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(type, release, { signal });
  const directions = {
    ArrowLeft: [-0.18, 0],
    ArrowRight: [0.18, 0],
    ArrowUp: [0, 0.16],
    ArrowDown: [0, -0.16],
  };
  canvas.setAttribute(
    'aria-label',
    'Spacecraft model. Use the arrow keys to rotate and Home to reset the view.',
  );
  canvas.title = 'Drag or use the arrow keys to rotate. Home resets the view.';
  canvas.addEventListener(
    'keydown',
    (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key === 'Home') {
        lastType = '';
      } else if (Object.hasOwn(directions, e.key)) {
        const [dx, dy] = directions[e.key];
        yaw += dx;
        pitch = clamp(pitch + dy, -1.25, 1.25);
      } else {
        return;
      }
      e.preventDefault();
      draw(current);
    },
    { signal },
  );
  const ro = new ResizeObserver(() => draw(current));
  ro.observe(canvas);
  draw(current);
  return {
    render: draw,
    dispose() {
      disposed = true;
      ro.disconnect();
      controller.abort();
    },
  };
}
