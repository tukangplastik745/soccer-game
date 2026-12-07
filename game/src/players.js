// The players: chibi human sprites drawn in code (head, hair, shirt, shorts,
// boots and a shadow), each with a visible shirt number, and a name + role
// label for the controlled player. Also the squad state each match uses.

import { PLAYER, PITCH, SQUADS, TEAMS } from './config.js';

/** Build the two squads of player objects from the rosters in config.js. */
export function createPlayers() {
  const players = [];
  for (const side of ['home', 'away']) {
    const team = TEAMS[side];
    SQUADS[side].forEach((def, i) => {
      const mirror = side === 'away';
      const ax = mirror ? 1 - def.anchor[0] : def.anchor[0];
      players.push({
        id: `${side}-${i}`,
        side,
        number: i + 1,
        name: def.name,
        role: def.role,
        team,
        x: PITCH.x + PITCH.width * ax,
        y: PITCH.y + PITCH.height * def.anchor[1],
        vx: 0,
        vy: 0,
        faceX: mirror ? -1 : 1,
        faceY: 0,
        stamina: PLAYER.staminaMax,
        sprinting: false,
        hasBall: false,
        tackleCooldown: 0,
        tackleTimer: 0,
        anchor: def.anchor,
        skin: team.skin[i % team.skin.length],
        hair: ['#1a1a1a', '#3b2f2f', '#5b3a29', '#111111'][i % 4],
      });
    });
  }
  return players;
}

/** Move a player toward (tx, ty) at `speed`, with simple acceleration. */
export function moveToward(player, tx, ty, speed, dt) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) {
    player.vx *= 0.8;
    player.vy *= 0.8;
    return;
  }
  const wantX = (dx / dist) * speed;
  const wantY = (dy / dist) * speed;
  player.vx += (wantX - player.vx) * Math.min(1, (PLAYER.accel / speed) * dt * 2);
  player.vy += (wantY - player.vy) * Math.min(1, (PLAYER.accel / speed) * dt * 2);
  player.faceX = dx / dist;
  player.faceY = dy / dist;
}

/** Integrate velocity and clamp inside the pitch (goalkeepers may enter the net). */
export function integratePlayer(player, dt) {
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  const m = PLAYER.radius;
  player.x = Math.max(PITCH.x + m, Math.min(PITCH.x + PITCH.width - m, player.x));
  player.y = Math.max(PITCH.y + m, Math.min(PITCH.y + PITCH.height - m, player.y));
  if (player.tackleCooldown > 0) player.tackleCooldown -= dt;
  if (player.tackleTimer > 0) player.tackleTimer -= dt;
}

/** Draw one chibi player: shadow, boots, legs, shirt, arms, head and hair. */
export function drawPlayer(ctx, player, controlled, time) {
  const bob = Math.hypot(player.vx, player.vy) > 30 ? Math.sin(time * 14 + player.number) * 1.5 : 0;
  const tackling = player.tackleTimer > 0;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 13, 12, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(player.x, player.y + bob);
  if (tackling) ctx.rotate(player.faceX >= 0 ? 0.5 : -0.5);
  // Boots.
  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(-7, 8, 6, 4);
  ctx.fillRect(1, 8, 6, 4);
  // Shorts.
  ctx.fillStyle = player.team.shorts;
  ctx.fillRect(-7, 2, 14, 7);
  // Shirt.
  ctx.fillStyle = player.team.kit;
  ctx.beginPath();
  ctx.roundRect(-9, -8, 18, 12, 4);
  ctx.fill();
  ctx.fillStyle = player.team.kitTrim;
  ctx.fillRect(-9, -8, 18, 2.5);
  // Arms.
  ctx.fillStyle = player.skin;
  ctx.fillRect(-12, -7, 3.5, 9);
  ctx.fillRect(8.5, -7, 3.5, 9);
  // Head.
  ctx.fillStyle = player.skin;
  ctx.beginPath();
  ctx.arc(0, -14, 7.5, 0, Math.PI * 2);
  ctx.fill();
  // Hair.
  ctx.fillStyle = player.hair;
  ctx.beginPath();
  ctx.arc(0, -16, 7.5, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(-7.5, -17, 15, 3);
  // Shirt number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), 0, -2);
  ctx.restore();
  // Controlled-player ring and name + role label.
  if (controlled) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 17 + Math.sin(time * 5) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - 26);
    ctx.lineTo(player.x - 5, player.y - 33);
    ctx.lineTo(player.x + 5, player.y - 33);
    ctx.closePath();
    ctx.fillStyle = '#ffd166';
    ctx.fill();
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const label = `${player.name} · ${player.role}`;
    const w = ctx.measureText(label).width + 12;
    ctx.fillStyle = 'rgba(10,26,18,0.85)';
    ctx.beginPath();
    ctx.roundRect(player.x - w / 2, player.y - 52, w, 17, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, player.x, player.y - 40);
  }
}
