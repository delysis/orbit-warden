// A tiny isometric catalog illustration. Lit faces share the same projection as the panel grid.
export function drawObject(canvas, kind) {
  const g = canvas.getContext('2d');
  if (!g) return;
  const w = canvas.width,
    h = canvas.height;
  g.clearRect(0, 0, w, h);
  g.save();
  g.scale(w / 140, h / 88);
  const p = ([x, y, z]) => [72 + 0.85 * x - 0.63 * y, 46 + 0.4 * x + 0.49 * y - z];
  function face(points, fill, stroke = '#7f9aa0') {
    g.beginPath();
    points.map(p).forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    g.strokeStyle = stroke;
    g.lineWidth = 0.8;
    g.stroke();
  }
  function box(x, y, z, a, b, c, colors) {
    const v = (i, j, k) => [x + a * i, y + b * j, z + c * k];
    face([v(0, 1, 0), v(1, 1, 0), v(1, 1, 1), v(0, 1, 1)], colors[0]);
    face([v(1, 0, 0), v(1, 1, 0), v(1, 1, 1), v(1, 0, 1)], colors[1]);
    face([v(0, 0, 1), v(1, 0, 1), v(1, 1, 1), v(0, 1, 1)], colors[2]);
  }
  function line(a, b, color, width = 0.6) {
    const A = p(a),
      B = p(b);
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(...A);
    g.lineTo(...B);
    g.stroke();
  }
  g.strokeStyle = '#8fb5b81b';
  g.lineWidth = 0.6;
  for (let j = -60; j <= 60; j += 12) {
    line([j, -40, -15], [j, 40, -15], '#83a4b518');
    line([-68, j, -15], [68, j, -15], '#83a4b518');
  }
  if (kind === 'satellite') {
    box(-53, -9, 3, 41, 18, 1.6, ['#46758e', '#2b5369', '#45788a']);
    box(-18, -2, 1, 38, 4, 4, ['#8b9c9e', '#516c78', '#b8c7c6']);
    box(-10, -8, -10, 21, 16, 22, ['#bbac7a', '#7a7972', '#d8cfa3']);
    box(-4, -5, 12, 11, 10, 4, ['#abb8b8', '#6d8189', '#e4e8d6']);
    box(15, -9, 3, 40, 18, 1.6, ['#426e88', '#34566b', '#548b9d']);
    for (const start of [-53, 15]) {
      for (let i = 0; i <= 40; i += 8) line([start + i, -9, 5], [start + i, 9, 5], '#b1ced0');
      line([start, 0, 5], [start + 40, 0, 5], '#c0d7d9');
    }
    line([-4, 2, 16], [-4, 2, 23], '#c9d8d6', 1);
    line([-8, 2, 23], [0, 2, 23], '#c9d8d6', 1);
  } else if (kind === 'spent') {
    box(-26, -9, -8, 47, 18, 16, ['#abaeaf', '#6b8494', '#c1c7c9']);
    box(16, -11, -9, 6, 22, 19, ['#757c81', '#516877', '#b1b6b7']);
    box(-31, -6, -6, 6, 12, 12, ['#7b858a', '#59636b', '#c2c7c6']);
  } else if (kind === 'debris') {
    face(
      [
        [-24, -8, 0],
        [2, -18, 7],
        [24, -1, 4],
        [13, 12, -6],
        [-10, 15, 6],
      ],
      '#a99c8b',
      '#e2c7a7',
    );
    face(
      [
        [-24, -8, 0],
        [-10, 15, 6],
        [1, 3, -10],
      ],
      '#8c7564',
      '#d1b79b',
    );
    face(
      [
        [13, 12, -6],
        [1, 3, -10],
        [-10, 15, 6],
      ],
      '#c4b09b',
    );
  }
  g.restore();
}
export function drawPatch(canvas) {
  const g = canvas.getContext('2d');
  if (!g) return;
  const w = canvas.width;
  g.clearRect(0, 0, w, canvas.height);
  g.save();
  g.scale(w / 72, canvas.height / 76);
  const shield = (x, y, s) => {
    g.beginPath();
    g.moveTo(x, y - 31 * s);
    g.bezierCurveTo(x + 10 * s, y - 29 * s, x + 21 * s, y - 22 * s, x + 26 * s, y - 18 * s);
    g.lineTo(x + 23 * s, y + 11 * s);
    g.quadraticCurveTo(x + 16 * s, y + 25 * s, x, y + 32 * s);
    g.quadraticCurveTo(x - 18 * s, y + 24 * s, x - 23 * s, y + 11 * s);
    g.lineTo(x - 26 * s, y - 18 * s);
    g.quadraticCurveTo(x - 9 * s, y - 29 * s, x, y - 31 * s);
    g.closePath();
  };
  shield(36, 37, 1);
  g.fillStyle = '#253b40';
  g.fill();
  g.strokeStyle = '#f5be8b';
  g.lineWidth = 2;
  g.stroke();
  g.save();
  g.clip();
  g.fillStyle = '#dd895f';
  g.beginPath();
  g.arc(47, 39, 13, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#87b8a4';
  g.beginPath();
  g.ellipse(31, 75, 46, 35, -0.3, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#d9dcc2';
  g.lineWidth = 1;
  g.stroke();
  g.fillStyle = '#213843';
  g.beginPath();
  g.ellipse(37, 83, 43, 35, -0.3, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#e2cba8';
  g.beginPath();
  g.ellipse(36, 40, 35, 9, -0.74, 0, Math.PI * 2);
  g.stroke();
  for (const [x, y, r] of [
    [25, 24, 2],
    [44, 18, 1.3],
    [17, 37, 1],
    [53, 28, 1],
  ]) {
    g.fillStyle = '#f8d9ad';
    g.beginPath();
    g.moveTo(x, y - r * 1.7);
    g.lineTo(x + 0.5 * r, y - 0.4 * r);
    g.lineTo(x + 1.5 * r, y);
    g.lineTo(x + 0.4 * r, y + 0.5 * r);
    g.lineTo(x, y + 1.8 * r);
    g.lineTo(x - 0.4 * r, y + 0.4 * r);
    g.lineTo(x - 1.5 * r, y);
    g.lineTo(x - 0.4 * r, y - 0.45 * r);
    g.fill();
  }
  g.restore();
  shield(36, 37, 0.87);
  g.strokeStyle = '#f5be8b70';
  g.stroke();
  g.restore();
}
