import daylightURL from '../assets/earth-day.jpg';
import nightURL from '../assets/earth-night.jpg';

const TAU = Math.PI * 2;
const RADIUS_KM = 6371;
const DAY_SECONDS = 86164.09;
const HOME = { lon: (-23 * Math.PI) / 180, lat: (23 * Math.PI) / 180 };
const MARGIN = 1.075;
const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function basis(lon, lat) {
  const c = Math.cos(lon),
    s = Math.sin(lon),
    h = Math.cos(lat),
    v = Math.sin(lat);
  return { right: [-s, c, 0], up: [-c * v, -s * v, h], front: [c * h, s * h, v] };
}
const homeBasis = basis(HOME.lon, HOME.lat);
const sun = homeBasis.front.map(
  (v, i) => v * 0.472 - homeBasis.right[i] * 0.667 + homeBasis.up[i] * 0.577,
);
const magnitude = Math.hypot(...sun);
sun.forEach((v, i) => {
  sun[i] = v / magnitude;
});

function makeCanvas(parent, styles = {}) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(
    canvas.style,
    { position: 'absolute', display: 'block', pointerEvents: 'none' },
    styles,
  );
  parent.appendChild(canvas);
  return canvas;
}
function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}

const vertexSource = `
attribute vec2 p;
varying highp vec2 q;
void main() {
  q = p * 1.075;
  gl_Position = vec4(p,0.,1.);
}`;

const fragmentSource = `
precision highp float;
varying highp vec2 q;
uniform vec3 rightward, upward, forward, sunlight;
uniform float spin, pixel;
uniform sampler2D dayMap, nightMap;
void main() {
  float r = length(q);
  if (r > 1.075) discard;
  float z = sqrt(max(0.,1.-dot(q,q)));
  vec3 normal = normalize(q.x*rightward + q.y*upward + z*forward);
  float facingSun = dot(normal, sunlight);
  float litEdge = smoothstep(-.54,.76,facingSun);
  float outer = max(0.,r-1.);
  float air = exp(-outer*280.)*.65 + exp(-outer*71.)*.29 + exp(-outer*43.)*.05;
  float airAlpha = air * (.25+.75*litEdge) * (1.-smoothstep(.054,.074,outer));
  vec3 airColor = mix(vec3(.105,.28,.53),vec3(.34,.67,1.),litEdge);
  if (r > 1.+pixel) { gl_FragColor = vec4(airColor, airAlpha); return; }
  vec2 uv = vec2(fract(.5 + atan(normal.y,normal.x)/6.283185307 - spin),
                 acos(clamp(normal.z,-1.,1.))/3.141592654);
  vec3 day = texture2D(dayMap,uv).rgb;
  vec3 night = texture2D(nightMap,uv).rgb;
  float brightness = .075 + 1.01*pow(max(0.,facingSun),.50);
  float dusk = 1.-smoothstep(-.24,.18,facingSun);
  vec3 color = day*brightness + night*vec3(.98,1.00,1.09)*dusk*.99;
  color += vec3(.035,.098,.19)*pow(1.-z,2.6)*(.26+.74*litEdge);
  color += vec3(.15,.38,.60)*pow(1.-z,11.)*(.22+.78*litEdge);
  color *= vec3(.96,1.015,1.035);
  float cover = 1.-smoothstep(1.-pixel,1.+pixel,r);
  float alpha = mix(airAlpha,1.,cover);
  gl_FragColor = vec4((color*cover+airColor*airAlpha*(1.-cover))/alpha,alpha);
}`;

function createGPU(canvas) {
  const gl = canvas.getContext('webgl', {
    alpha: true,
    premultipliedAlpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'low-power',
  });
  if (!gl) throw new Error('WebGL is unavailable');
  const program = gl.createProgram();
  const shaders = [];
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertexSource],
    [gl.FRAGMENT_SHADER, fragmentSource],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    shaders.push(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const attrib = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(attrib);
  gl.vertexAttribPointer(attrib, 2, gl.FLOAT, false, 0, 0);
  const uniforms = Object.fromEntries(
    ['rightward', 'upward', 'forward', 'sunlight', 'spin', 'pixel', 'dayMap', 'nightMap'].map(
      (name) => [name, gl.getUniformLocation(program, name)],
    ),
  );
  gl.uniform3fv(uniforms.sunlight, sun);
  const textures = [0, 1].map((unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array(unit ? [5, 10, 18, 255] : [32, 72, 114, 255]),
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.uniform1i(unit ? uniforms.nightMap : uniforms.dayMap, unit);
    return t;
  });
  return {
    setImages(images) {
      images.forEach((im, idx) => {
        gl.activeTexture(gl.TEXTURE0 + idx);
        gl.bindTexture(gl.TEXTURE_2D, textures[idx]);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      });
    },
    draw(camera, spin, size) {
      const px = Math.min(2048, Math.round(size * Math.min(window.devicePixelRatio || 1, 1.75)));
      if (px !== canvas.width || px !== canvas.height) {
        canvas.width = px;
        canvas.height = px;
      }
      gl.viewport(0, 0, px, px);
      gl.uniform3fv(uniforms.rightward, camera.right);
      gl.uniform3fv(uniforms.upward, camera.up);
      gl.uniform3fv(uniforms.forward, camera.front);
      gl.uniform1f(uniforms.spin, spin);
      gl.uniform1f(uniforms.pixel, MARGIN / px);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose() {
      textures.forEach((t) => gl.deleteTexture(t));
      shaders.forEach((s) => gl.deleteShader(s));
      gl.deleteBuffer(quad);
      gl.deleteProgram(program);
    },
  };
}

// This renderer shares the same Earth-centered view, textures and occultation
// on computers with WebGL disabled. It caches a lit globe between small turns.
function createCPU(canvas) {
  const ctx = canvas.getContext('2d');
  let maps = null,
    lastKey = '',
    frame = null;
  return {
    setImages(images) {
      maps = images.map((im) => {
        const c = document.createElement('canvas');
        c.width = 1024;
        c.height = 512;
        const ct = c.getContext('2d', { willReadFrequently: true });
        ct.drawImage(im, 0, 0, c.width, c.height);
        return ct.getImageData(0, 0, c.width, c.height).data;
      });
      lastKey = '';
    },
    draw(cam, spin, size) {
      const px = clamp(Math.round(size * 0.85), 160, 480);
      const key = [px, Math.round(spin * 1200), ...cam.front.map((v) => Math.round(v * 800))].join(
        ',',
      );
      if (key === lastKey) return;
      lastKey = key;
      if (canvas.width !== px || canvas.height !== px || !frame) {
        canvas.width = px;
        canvas.height = px;
        frame = ctx.createImageData(px, px);
      }
      const output = frame.data;
      const { right, up, front } = cam,
        day = maps?.[0],
        night = maps?.[1];
      for (let y = 0, i = 0; y < px; y++) {
        const v = (1 - (2 * (y + 0.5)) / px) * MARGIN;
        for (let x = 0; x < px; x++, i += 4) {
          const u = ((2 * (x + 0.5)) / px - 1) * MARGIN,
            rr = u * u + v * v;
          if (rr > 1.14) {
            output[i + 3] = 0;
            continue;
          }
          const z = Math.sqrt(Math.max(0, 1 - rr));
          const nx = u * right[0] + v * up[0] + z * front[0];
          const ny = u * right[1] + v * up[1] + z * front[1];
          const nz = u * right[2] + v * up[2] + z * front[2];
          const ds = nx * sun[0] + ny * sun[1] + nz * sun[2];
          const lit = clamp((ds + 0.54) / 1.3, 0, 1);
          if (rr > 1) {
            const d = Math.sqrt(rr) - 1;
            output[i] = 36 + 60 * lit;
            output[i + 1] = 75 + 95 * lit;
            output[i + 2] = 150 + 105 * lit;
            output[i + 3] =
              255 * (Math.exp(-280 * d) * 0.65 + Math.exp(-71 * d) * 0.33) * (0.25 + 0.75 * lit);
            continue;
          }
          const tx =
            ((Math.floor((0.5 + Math.atan2(ny, nx) / TAU - spin) * 1024) % 1024) + 1024) % 1024;
          const ty = Math.min(511, Math.floor((Math.acos(clamp(nz, -1, 1)) / Math.PI) * 512));
          const j = (ty * 1024 + tx) * 4;
          const light = 0.075 + 1.01 * Math.sqrt(Math.max(0, ds)),
            dark = clamp((0.18 - ds) / 0.42, 0, 1);
          const haze = Math.pow(1 - z, 2.6) * (0.26 + 0.74 * lit),
            rim = Math.pow(1 - z, 11) * (0.22 + 0.78 * lit);
          output[i] =
            ((day ? day[j] : 32) * light + (night ? night[j] : 5) * dark) * 0.96 +
            haze * 9 +
            rim * 39;
          output[i + 1] =
            ((day ? day[j + 1] : 72) * light + (night ? night[j + 1] : 10) * dark) * 1.015 +
            haze * 25 +
            rim * 97;
          output[i + 2] =
            ((day ? day[j + 2] : 114) * light + (night ? night[j + 2] : 18) * dark) * 1.035 +
            haze * 49 +
            rim * 153;
          output[i + 3] = 255;
        }
      }
      ctx.putImageData(frame, 0, 0);
    },
    dispose() {},
  };
}

const colors = { satellite: '#8af4d4', spent: '#a7bdda', debris: '#ffac65' };
const rgb = { satellite: '126,238,206', spent: '156,186,222', debris: '255,165,91' };

function backgroundStars(ctx, w, h) {
  ctx.clearRect(0, 0, w, h);
  let seed = 39177;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const total = Math.ceil((w * h) / 1320);
  for (let i = 0; i < total; i++) {
    const x = rand() * w,
      y = rand() * h,
      t = rand(),
      r = 0.26 + Math.pow(t, 3.3) * 0.78;
    ctx.fillStyle =
      'rgba(' + (i % 9 === 0 ? '198,200,185' : '178,204,228') + ',' + (0.15 + 0.55 * t) + ')';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    if (t > 0.977) {
      const glow = ctx.createRadialGradient(x, y, 0, x, y, 4.6);
      glow.addColorStop(0, 'rgba(168,209,255,.18)');
      glow.addColorStop(1, 'rgba(139,192,255,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 5, y - 5, 10, 10);
    }
  }
}

function project(p, cam) {
  const x = dot(p, cam.right) / RADIUS_KM,
    y = dot(p, cam.up) / RADIUS_KM;
  const z = dot(p, cam.front) / RADIUS_KM;
  // An orthographic ray hits the near surface only inside Earth's projected disk.
  return { x, y, z, visible: x * x + y * y >= 1 || z >= Math.sqrt(Math.max(0, 1 - x * x - y * y)) };
}

function clipLimb(a, b) {
  // Close a visible arc at the actual limb even with a sparsely sampled track.
  let l = 0,
    r = 1,
    x = a.x,
    y = a.y;
  for (let i = 0; i < 8; i++) {
    const t = (l + r) / 2;
    x = a.x + (b.x - a.x) * t;
    y = a.y + (b.y - a.y) * t;
    const z = a.z + (b.z - a.z) * t,
      rr = x * x + y * y;
    if ((rr >= 1 || z >= Math.sqrt(Math.max(0, 1 - rr))) === a.visible) l = t;
    else r = t;
  }
  return { x, y };
}

function drawTrack(ctx, track, cam, scale, cx, cy, chosen) {
  const path = new Path2D();
  let prev = null;
  for (const p of track.points) {
    const now = project(p, cam);
    if (prev && now.visible !== prev.visible) {
      const edge = clipLimb(prev, now),
        ex = cx + edge.x * scale,
        ey = cy - edge.y * scale;
      if (now.visible) path.moveTo(ex, ey);
      else path.lineTo(ex, ey);
    }
    if (now.visible) {
      if (prev) path.lineTo(cx + now.x * scale, cy - now.y * scale);
      else path.moveTo(cx + now.x * scale, cy - now.y * scale);
    }
    prev = now;
  }
  ctx.lineWidth = chosen ? 3 : 2;
  ctx.strokeStyle = chosen ? 'rgba(2,13,19,.42)' : 'rgba(8,16,21,.18)';
  ctx.stroke(path);
  const tone = rgb[track.kind] || rgb.satellite;
  ctx.lineWidth = chosen ? 1.45 : 0.9;
  ctx.strokeStyle = 'rgba(' + tone + ',' + (chosen ? '.88' : '.54') + ')';
  if (track.kind === 'debris' && !chosen) ctx.setLineDash([3.8, 3.0]);
  ctx.stroke(path);
  ctx.setLineDash([]);
}

function signature(id) {
  let code = 0;
  for (let i = 0; i < id.length; i++) code = (Math.imul(code, 31) + id.charCodeAt(i)) | 0;
  return code >>> 0;
}
function symbol(ctx, o, x, y, chosen, code) {
  const color = colors[o.kind] || colors.satellite;
  ctx.save();
  ctx.translate(x, y);
  if (chosen) {
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(7,23,27,.85)';
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = color;
    for (let quarter = 0; quarter < 4; quarter++) {
      const angle = (quarter * Math.PI) / 2;
      ctx.beginPath();
      ctx.arc(0, 0, 12, angle - 0.37, angle + 0.37);
      ctx.stroke();
    }
  }
  const scale = chosen ? 1.21 : 1;
  ctx.scale(scale, scale);
  ctx.rotate(((code % 200) - 100) * 0.008);
  if (o.kind === 'satellite') {
    ctx.strokeStyle = 'rgba(2,15,23,.88)';
    ctx.lineWidth = 1.5;
    ctx.fillStyle = '#67cbb5';
    for (const sign of [-1, 1]) {
      const left = sign === -1 ? -6 : 2.4;
      ctx.beginPath();
      ctx.rect(left, -1.45, 3.6, 2.9);
      ctx.stroke();
      ctx.fill();
      ctx.fillStyle = '#a1f3d4';
      ctx.fillRect(left, -1.45, 3.6, 0.65);
    }
    ctx.fillStyle = '#ceffeb';
    ctx.beginPath();
    ctx.moveTo(-1.9, -1.8);
    ctx.lineTo(0.9, -2.6);
    ctx.lineTo(2, 1.35);
    ctx.lineTo(-1.35, 2.25);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
  } else if (o.kind === 'spent') {
    ctx.fillStyle = '#aac0de';
    ctx.strokeStyle = 'rgba(4,13,24,.8)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-3.9, -0.9);
    ctx.lineTo(-2.5, -1.7);
    ctx.lineTo(2.8, -1.7);
    ctx.lineTo(3.5, -0.9);
    ctx.lineTo(3.5, 1.35);
    ctx.lineTo(-3.9, 1.35);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.fillStyle = '#e1e5ed';
    ctx.fillRect(-2.4, -1.4, 1.1, 2.4);
  } else {
    const a = (o.fragment ? 1.55 : 1.2) + (code % 41) * 0.017;
    ctx.fillStyle = o.fragment ? '#ffbf68' : code % 3 === 0 ? '#f7a45e' : '#e6a372';
    ctx.strokeStyle = 'rgba(37,22,18,.75)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-a, -0.42 * a);
    ctx.lineTo(0.28 * a, -a);
    ctx.lineTo(a, 0.19 * a);
    ctx.lineTo(-0.16 * a, 0.88 * a);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
  }
  ctx.restore();
}

export function createGlobe(container, { onSelect = () => {} } = {}) {
  const full = { inset: '0', width: '100%', height: '100%' };
  const centered = { left: '50%', top: '50%', transform: 'translate(-50%,-50%)' };
  if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
  const sky = makeCanvas(container, full),
    skyCtx = sky.getContext('2d');
  let earth = makeCanvas(container, centered);
  const overlay = makeCanvas(container, {
    ...full,
    pointerEvents: 'auto',
    touchAction: 'none',
    cursor: 'grab',
  });
  overlay.removeAttribute('aria-hidden');
  overlay.setAttribute('role', 'img');
  overlay.setAttribute(
    'aria-label',
    'Three-dimensional Earth and orbiting objects. Drag to rotate. Use arrow keys to turn, plus and minus to zoom, and Home to reset the view.',
  );
  overlay.tabIndex = 0;
  const ink = overlay.getContext('2d');
  const trackCanvas = document.createElement('canvas'),
    trackCtx = trackCanvas.getContext('2d');
  let images = null,
    globe,
    disposed = false,
    dirt = true,
    lastSurface = '';
  function software() {
    const replacement = document.createElement('canvas');
    replacement.style.cssText = earth.style.cssText;
    replacement.setAttribute('aria-hidden', 'true');
    earth.replaceWith(replacement);
    earth = replacement;
    globe = createCPU(earth);
    if (images) globe.setImages(images);
    dirt = true;
    lastSurface = '';
  }
  try {
    globe = createGPU(earth);
  } catch {
    software();
  }
  earth.addEventListener(
    'webglcontextlost',
    (event) => {
      event.preventDefault();
      if (!disposed) software();
    },
    { once: true },
  );
  Promise.all([loadImage(daylightURL), loadImage(nightURL)])
    .then((result) => {
      if (disposed) return;
      images = result;
      try {
        globe.setImages(images);
      } catch {
        software();
      }
      lastSurface = '';
      dirt = true;
      render(lastFrame);
    })
    .catch(() => {
      /* A softly lit sphere remains visible while orbital controls operate. */
    });

  let lon = HOME.lon,
    lat = HOME.lat,
    magnification = 1,
    cam = basis(lon, lat);
  let width = 0,
    height = 0,
    ratio = 1,
    scale = 0,
    cx = 0,
    cy = 0;
  let cacheTracks = null,
    cacheSelection = '',
    cacheFilter = '',
    anchors = new Map();
  let lastFrame = { objects: [], tracks: [], time: 0 };
  const signatures = new Map(),
    pointers = new Map(),
    cleaner = new AbortController();
  const signal = cleaner.signal;
  function invalidate() {
    dirt = true;
    cam = basis(lon, lat);
    render(lastFrame);
  }
  function zoom(factor) {
    if (!Number.isFinite(factor) || factor <= 0) return;
    magnification = clamp(magnification * factor, 0.54, 2.45);
    invalidate();
  }
  function home() {
    lon = HOME.lon;
    lat = HOME.lat;
    magnification = 1;
    invalidate();
  }
  function focus(id) {
    const obj = lastFrame.objects.find((o) => o.id === id);
    if (!obj) return;
    const [x, y, z] = obj.position;
    lon = Math.atan2(y, x);
    lat = Math.atan2(z, Math.hypot(x, y));
    invalidate();
  }
  function render(frame = {}) {
    if (disposed) return;
    lastFrame = frame;
    const w = container.clientWidth,
      h = container.clientHeight;
    if (w < 1 || h < 1) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (w !== width || h !== height || ratio !== dpr) {
      width = w;
      height = h;
      ratio = dpr;
      for (const [c, ctx] of [
        [sky, skyCtx],
        [overlay, ink],
        [trackCanvas, trackCtx],
      ]) {
        c.width = Math.round(w * dpr);
        c.height = Math.round(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      backgroundStars(skyCtx, w, h);
      dirt = true;
    }
    cx = width * 0.5;
    cy = height * 0.5;
    scale = Math.min(width * 0.365, height * 0.35) * magnification;
    const span = 2 * MARGIN * scale;
    if (dirt) {
      earth.style.width = span + 'px';
      earth.style.height = span + 'px';
    }
    const spin = ((((frame.time ?? 0) / DAY_SECONDS) % 1) + 1) % 1;
    const surface = [width, height, ratio, lon, lat, magnification, Math.round(spin * 24000)].join(
      ',',
    );
    if (surface !== lastSurface) {
      globe.draw(cam, spin, span);
      lastSurface = surface;
    }
    const objects = frame.objects ?? [],
      tracks = frame.tracks ?? [],
      selected = frame.selectedId;
    const filter = String(frame.showTracks !== false) + String(frame.showDebris !== false);
    if (dirt || cacheTracks !== tracks || cacheSelection !== selected || cacheFilter !== filter) {
      trackCtx.clearRect(0, 0, width, height);
      if (frame.showTracks !== false) {
        const selectedTrack = tracks.find((t) => t.id === selected);
        for (const t of tracks) {
          if (t === selectedTrack || (frame.showDebris === false && t.kind === 'debris')) continue;
          drawTrack(trackCtx, t, cam, scale, cx, cy, false);
        }
        if (selectedTrack && !(selectedTrack.kind === 'debris' && frame.showDebris === false))
          drawTrack(trackCtx, selectedTrack, cam, scale, cx, cy, true);
      }
      cacheTracks = tracks;
      cacheSelection = selected;
      cacheFilter = filter;
    }
    dirt = false;
    ink.clearRect(0, 0, width, height);
    if (frame.showTracks !== false) ink.drawImage(trackCanvas, 0, 0, width, height);
    const visible = [];
    anchors.clear();
    for (const o of objects) {
      if (frame.showDebris === false && o.kind === 'debris') continue;
      const p = project(o.position, cam);
      p.x = cx + scale * p.x;
      p.y = cy - scale * p.y;
      p.visible = p.visible && p.x >= 0 && p.y >= 0 && p.x < width && p.y < height;
      anchors.set(o.id, p);
      if (p.visible) visible.push({ o, p });
    }
    visible.sort((a, b) => (a.o.id === selected) - (b.o.id === selected) || a.p.z - b.p.z);
    for (const { o, p } of visible) {
      if (!signatures.has(o.id)) signatures.set(o.id, signature(o.id));
      symbol(ink, o, p.x, p.y, o.id === selected, signatures.get(o.id));
    }
  }
  function local(event) {
    const r = overlay.getBoundingClientRect();
    return { x: event.clientX - r.left, y: event.clientY - r.top };
  }
  function pairDistance() {
    const [a, b] = pointers.values();
    return Math.hypot(a.x - b.x, a.y - b.y);
  }
  let start = null,
    drag = false,
    pinch = 0;
  overlay.addEventListener(
    'pointerdown',
    (event) => {
      if (event.button !== 0) return;
      const pt = local(event);
      if (pointers.size === 0) {
        start = pt;
        drag = false;
      }
      pointers.set(event.pointerId, pt);
      overlay.setPointerCapture(event.pointerId);
      if (pointers.size === 2) {
        pinch = pairDistance();
        drag = true;
      }
      overlay.style.cursor = 'grabbing';
    },
    { signal },
  );
  overlay.addEventListener(
    'pointermove',
    (event) => {
      const old = pointers.get(event.pointerId);
      if (!old) return;
      const now = local(event);
      pointers.set(event.pointerId, now);
      if (pointers.size === 2) {
        const dist = pairDistance();
        if (pinch > 0 && dist > 0) zoom(dist / pinch);
        pinch = dist;
        return;
      }
      if (start && Math.hypot(now.x - start.x, now.y - start.y) > 4) drag = true;
      if (drag) {
        const base = Math.max(70, scale);
        lon -= (now.x - old.x) / base;
        lat = clamp(lat + (now.y - old.y) / base, -1.52, 1.52);
        invalidate();
      }
    },
    { signal },
  );
  function pointerEnd(event) {
    if (!pointers.has(event.pointerId)) return;
    if (event.type === 'pointerup' && !drag && pointers.size === 1) {
      const pt = local(event);
      let best = null,
        distance = event.pointerType === 'touch' ? 21 : 14;
      for (const [id, p] of anchors) {
        const d = Math.hypot(p.x - pt.x, p.y - pt.y);
        if (p.visible && (d < distance || (d === distance && p.z > best?.z))) {
          best = { id, z: p.z };
          distance = d;
        }
      }
      if (best) onSelect(best.id);
    }
    pointers.delete(event.pointerId);
    pinch = 0;
    if (!pointers.size) {
      overlay.style.cursor = 'grab';
      start = null;
    }
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    overlay.addEventListener(type, pointerEnd, { signal });
  overlay.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      zoom(Math.exp(-clamp(event.deltaY * (event.deltaMode === 1 ? 16 : 1), -200, 200) * 0.0014));
    },
    { passive: false, signal },
  );
  overlay.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Home') home();
      else if (event.key === '+' || event.key === '=') zoom(1.15);
      else if (event.key === '-') zoom(1 / 1.15);
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        lon += (event.key === 'ArrowRight' ? 1 : -1) * 0.13;
        invalidate();
      } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        lat = clamp(lat + (event.key === 'ArrowUp' ? 1 : -1) * 0.13, -1.52, 1.52);
        invalidate();
      } else return;
      event.preventDefault();
      event.stopPropagation();
    },
    { signal },
  );
  const observer = new ResizeObserver(() => render(lastFrame));
  observer.observe(container);
  render(lastFrame);
  return {
    render,
    zoom,
    home,
    focus,
    anchor: (id) => anchors.get(id) ?? null,
    dispose() {
      disposed = true;
      observer.disconnect();
      cleaner.abort();
      globe.dispose();
      sky.remove();
      earth.remove();
      overlay.remove();
    },
  };
}
