// Everything drawn on top of the pitch: the scoreboard (full team names,
// score, match clock and half), the live stats panel, the radar minimap, the
// stamina and shot-power bars, the commentary line, and the big banners
// (kick-off, GOAL!, half time, full time) plus the title screen.

import { FIELD, PITCH, PALETTE, TEAMS } from './config.js';

/** Format match seconds as a clock: 0..90 minutes. */
export function clockText(elapsed) {
  const minutes = Math.floor((elapsed / 120) * 90);
  const seconds = Math.floor((((elapsed / 120) * 90) % 1) * 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/** Draw the top scoreboard bar. */
export function drawScoreboard(ctx, state) {
  const { score, elapsed, half } = state;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, 0, FIELD.width, 52);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 52.5);
  ctx.lineTo(FIELD.width, 52.5);
  ctx.stroke();
  ctx.textBaseline = 'middle';
  // Home side (left).
  ctx.textAlign = 'left';
  ctx.fillStyle = TEAMS.home.kit;
  ctx.fillRect(24, 14, 14, 24);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('Persada Merapi', 46, 27);
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(score.home), 330, 27);
  // Clock in the centre.
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(clockText(elapsed), 640, 24);
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(half === 1 ? '1ST HALF' : '2ND HALF', 640, 44);
  // Away side (right).
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('Laskar Samudra', 1234, 27);
  ctx.fillStyle = TEAMS.away.kit;
  ctx.fillRect(1242, 14, 14, 24);
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(score.away), 950, 27);
}

/** Draw the live stats panel (top-left, under the scoreboard). */
export function drawStats(ctx, stats) {
  const rows = [
    ['Shots', stats.shots.home, stats.shots.away],
    ['Passes', stats.passes.home, stats.passes.away],
    ['Tackles', stats.tackles.home, stats.tackles.away],
    ['Possession', `${stats.possession.home}%`, `${stats.possession.away}%`],
  ];
  const x = 40;
  const y = 64;
  ctx.fillStyle = 'rgba(10,26,18,0.78)';
  ctx.beginPath();
  ctx.roundRect(x, y, 190, 24 + rows.length * 20, 8);
  ctx.fill();
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('MATCH STATS', x + 10, y + 16);
  ctx.font = '12px system-ui, sans-serif';
  for (let i = 0; i < rows.length; i += 1) {
    const [label, home, away] = rows[i];
    const ry = y + 36 + i * 20;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(String(home), x + 10, ry);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(label, x + 95, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(String(away), x + 180, ry);
    ctx.textAlign = 'left';
  }
}

/** Draw the radar minimap (top-right): dots for players and the ball. */
export function drawRadar(ctx, players, ball) {
  const w = 150;
  const h = 86;
  const x = FIELD.width - w - 14;
  const y = 64;
  ctx.fillStyle = 'rgba(10,26,18,0.78)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  const sx = (px) => x + 6 + ((px - PITCH.x) / PITCH.width) * (w - 12);
  const sy = (py) => y + 6 + ((py - PITCH.y) / PITCH.height) * (h - 12);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 6, y + 6, w - 12, h - 12);
  for (const p of players) {
    ctx.fillStyle = p.side === 'home' ? TEAMS.home.kit : TEAMS.away.kit;
    ctx.beginPath();
    ctx.arc(sx(p.x), sy(p.y), 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(sx(ball.x), sy(ball.y), 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 0.8;
  ctx.stroke();
}

/** Draw stamina (left) and shot-power (centre, only while charging) bars. */
export function drawMeters(ctx, controlled, shotCharge) {
  const y = FIELD.height - 60;
  // Stamina.
  ctx.fillStyle = 'rgba(10,26,18,0.78)';
  ctx.beginPath();
  ctx.roundRect(40, y, 220, 20, 8);
  ctx.fill();
  ctx.fillStyle = '#06d6a0';
  const w = 200 * Math.max(0, controlled.stamina / 100);
  ctx.beginPath();
  ctx.roundRect(50, y + 5, w, 10, 5);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('STAMINA', 50, y + 10);
  ctx.fillStyle = controlled.stamina < 20 ? '#ff6b6b' : PALETTE.text;
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(controlled.stamina)}`, 250, y + 10);
  // Shot power while charging: one row above the stamina bar.
  if (shotCharge > 0) {
    const by = FIELD.height - 88;
    const bx = FIELD.width / 2 - 130;
    ctx.fillStyle = 'rgba(10,26,18,0.85)';
    ctx.beginPath();
    ctx.roundRect(bx, by, 260, 20, 8);
    ctx.fill();
    const grad = ctx.createLinearGradient(bx, 0, bx + 260, 0);
    grad.addColorStop(0, '#ffd166');
    grad.addColorStop(1, '#ef476f');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(bx + 6, by + 5, 248 * Math.min(1, shotCharge), 10, 5);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'center';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('SHOT POWER — release SPACE to shoot!', FIELD.width / 2, by - 12);
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

/** Draw the commentary line along the bottom centre. */
export function drawCommentary(ctx, line, age) {
  const alpha = age > 5 ? Math.max(0, 1 - (age - 5) / 1.5) : 1;
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = 'italic 15px system-ui, sans-serif';
  const w = ctx.measureText(line).width + 28;
  ctx.fillStyle = 'rgba(10,26,18,0.78)';
  ctx.beginPath();
  ctx.roundRect(FIELD.width / 2 - w / 2, FIELD.height - 62, w, 26, 13);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(line, FIELD.width / 2, FIELD.height - 49);
  ctx.restore();
}

/** A big centre banner with a title and a subtitle. */
export function drawBanner(ctx, title, subtitle, colour) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,16,11,0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colour || PALETTE.gold;
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 18;
  ctx.fillText(title, FIELD.width / 2, FIELD.height / 2 - 30);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(subtitle, FIELD.width / 2, FIELD.height / 2 + 40);
  ctx.restore();
}

/** Confetti pieces: spawned on a goal, drawn over the pitch. */
export function createConfetti() {
  return [];
}
export function spawnConfetti(confetti, x, y) {
  const colours = ['#ffd166', '#ef476f', '#06d6a0', '#ffffff', '#118ab2', '#f78c6b'];
  for (let i = 0; i < 160; i += 1) {
    confetti.push({
      x: x + (Math.random() - 0.5) * 220,
      y: y + (Math.random() - 0.5) * 120,
      vx: (Math.random() - 0.5) * 260,
      vy: -Math.random() * 260 - 60,
      c: colours[i % colours.length],
      size: 4 + Math.random() * 5,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 8,
    });
  }
}
export function stepConfetti(confetti, dt) {
  for (let i = confetti.length - 1; i >= 0; i -= 1) {
    const p = confetti[i];
    p.vy += 420 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
    if (p.y > FIELD.height + 20) confetti.splice(i, 1);
  }
}
export function drawConfetti(ctx, confetti) {
  for (const p of confetti) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.c;
    ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
    ctx.restore();
  }
}
