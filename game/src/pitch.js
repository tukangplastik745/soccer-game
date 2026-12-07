// Drawing the stadium: striped grass, full pitch markings, netted goals at
// both ends, advertising boards and the crowd in the stands. Everything is
// drawn in code; there are no images.

import { PITCH, GOAL, PALETTE } from './config.js';

/** The crowd is a fixed set of seats; each one remembers its colour and seat. */
export function createCrowd(seed) {
  let s = seed;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const dots = [];
  const colours = ['#ffd166', '#ef476f', '#06d6a0', '#ffffff', '#118ab2', '#f78c6b', '#e63946', '#a8dadc'];
  // Top and bottom stands.
  for (let x = 40; x < 1240; x += 13) {
    dots.push({ x, y: 60 + rand() * 10, c: colours[(rand() * colours.length) | 0], ph: rand() * 6.28 });
    dots.push({ x, y: 706 + rand() * 10, c: colours[(rand() * colours.length) | 0], ph: rand() * 6.28 });
  }
  // Left and right stands.
  for (let y = 90; y < 700; y += 13) {
    dots.push({ x: 10 + rand() * 12, y, c: colours[(rand() * colours.length) | 0], ph: rand() * 6.28 });
    dots.push({ x: 1258 + rand() * 12, y, c: colours[(rand() * colours.length) | 0], ph: rand() * 6.28 });
  }
  return dots;
}

/** Draw the stands, boards and crowd dots. `excite` (0..1) makes them jump. */
export function drawStands(ctx, crowd, time, excite) {
  ctx.fillStyle = PALETTE.stand;
  ctx.fillRect(0, 0, 1280, 720);
  // Stand roofs.
  ctx.fillStyle = PALETTE.standRoof;
  ctx.fillRect(0, 0, 1280, 52);
  ctx.fillRect(0, 700, 1280, 20);
  for (const dot of crowd) {
    const jump = excite > 0 ? Math.abs(Math.sin(time * 9 + dot.ph)) * 7 * excite : 0;
    ctx.fillStyle = dot.c;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - jump, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Advertising boards around the pitch.
  const ads = [
    ['#e63946', 'DERBI KAMPUNG'],
    ['#118ab2', 'SEPAK BOLA ASLI'],
    ['#ffd166', 'GOOOL! • MERAPI'],
    ['#06d6a0', 'TONTON DI MAKE.FUN'],
  ];
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 4; i += 1) {
    const [bg, label] = ads[i];
    const x = 60 + i * 310;
    ctx.fillStyle = bg;
    ctx.fillRect(x, 700, 280, 16);
    ctx.fillStyle = '#101820';
    ctx.fillText(label, x + 140, 708);
  }
}

/** Draw the grass stripes and every white marking of a full pitch. */
export function drawPitch(ctx) {
  const { x, y, width: w, height: h } = PITCH;
  const cx = x + w / 2;
  const cy = y + h / 2;
  // Mowing stripes.
  const stripes = 12;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
    ctx.fillRect(x + (w / stripes) * i, y, w / stripes + 1, h);
  }
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 2.5;
  ctx.fillStyle = PALETTE.line;
  // Boundary.
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(cx, y);
  ctx.lineTo(cx, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes and arcs, both ends.
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(side === 0 ? x : x + w - 132, cy - 152, 132, 304);
    ctx.strokeRect(side === 0 ? x : x + w - 52, cy - 92, 52, 184);
    ctx.beginPath();
    ctx.arc(gx + dir * 96, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(gx + dir * 96, cy, 62, side === 0 ? -Math.PI / 3.2 : Math.PI - Math.PI / 3.2, side === 0 ? Math.PI / 3.2 : Math.PI + Math.PI / 3.2);
    ctx.stroke();
    // Corner arcs.
    for (const cy2 of [y, y + h]) {
      ctx.beginPath();
      ctx.arc(side === 0 ? x : x + w, cy2, 12, side === 0 ? (cy2 === y ? 0 : -Math.PI / 2) : (cy2 === y ? Math.PI / 2 : Math.PI), side === 0 ? (cy2 === y ? Math.PI / 2 : 0) : (cy2 === y ? Math.PI : Math.PI * 1.5));
      ctx.stroke();
    }
  }
}

/** Draw a netted goal at the pitch end `side` (0 = left, 1 = right). */
export function drawGoal(ctx, side) {
  const { x, y, width: w, height: h } = PITCH;
  const cy = y + h / 2;
  const gx = side === 0 ? x : x + w;
  const dir = side === 0 ? -1 : 1;
  const mouth = GOAL.mouth;
  const depth = GOAL.depth;
  // Net box.
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(side === 0 ? gx - depth : gx, cy - mouth / 2, depth, mouth);
  ctx.strokeStyle = PALETTE.net;
  ctx.lineWidth = 1;
  for (let i = 0; i <= 6; i += 1) {
    const ny = cy - mouth / 2 + (mouth / 6) * i;
    ctx.beginPath();
    ctx.moveTo(side === 0 ? gx - depth : gx, ny);
    ctx.lineTo(side === 0 ? gx : gx + depth, ny);
    ctx.stroke();
  }
  for (let i = 0; i <= 2; i += 1) {
    const nx = side === 0 ? gx - (depth / 2) * i : gx + (depth / 2) * i;
    ctx.beginPath();
    ctx.moveTo(nx, cy - mouth / 2);
    ctx.lineTo(nx, cy + mouth / 2);
    ctx.stroke();
  }
  // Posts and crossbar.
  ctx.strokeStyle = PALETTE.post;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(gx, cy - mouth / 2);
  ctx.lineTo(gx, cy + mouth / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(gx, cy - mouth / 2, 4, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.post;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(gx, cy + mouth / 2, 4, 0, Math.PI * 2);
  ctx.fill();
}

/** The goal mouth a team attacks: side 0 is the left goal, side 1 the right. */
export function goalMouth(side) {
  const { x, y, width: w, height: h } = PITCH;
  const cy = y + h / 2;
  return { x: side === 0 ? x : x + w, y0: cy - GOAL.mouth / 2, y1: cy + GOAL.mouth / 2, cy };
}
