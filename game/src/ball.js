// The ball: position, velocity, a height `z` so a shot can rise, a trail that
// reads at speed, and the goal-line checks. Physics only — drawing too.

import { BALL, PITCH, GOAL } from './config.js';

/** A fresh ball at the centre spot. */
export function createBall() {
  return {
    x: PITCH.x + PITCH.width / 2,
    y: PITCH.y + PITCH.height / 2,
    z: 0,
    vz: 0,
    vx: 0,
    vy: 0,
    trail: [],
    lastTouch: null,
    rolling: false,
  };
}

/** Kick the ball toward (tx, ty) at `speed`, optionally with lift. */
export function kickBall(ball, tx, ty, speed, lift) {
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / dist) * speed;
  ball.vy = (dy / dist) * speed;
  ball.vz = lift || 0;
  ball.rolling = true;
}

/** Step the ball: friction, height arc, bounces, goal-line checks. */
export function stepBall(ball, dt, onGoal) {
  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 14) ball.trail.shift();
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 520 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  const f = Math.hypot(ball.vx, ball.vy) > 300
    // A fast ball keeps its pace (a shot from distance reaches the goal);
    // a slow ball is pulled up quickly so it stops for a trap.
    ? Math.pow(0.98, dt * 60)
    : Math.pow(BALL.friction, dt * 60);
  ball.vx *= f;
  ball.vy *= f;
  if (Math.hypot(ball.vx, ball.vy) < 12) {
    ball.vx = 0;
    ball.vy = 0;
    ball.rolling = false;
  }
  const cy = PITCH.y + PITCH.height / 2;
  const inMouth = ball.y > cy - GOAL.mouth / 2 && ball.y < cy + GOAL.mouth / 2;
  // Goal lines: report which goal (0 = left, 1 = right); the caller credits
  // the team attacking that goal, which swaps sides at half time.
  if (ball.x - BALL.radius < PITCH.x) {
    if (inMouth && ball.z < 26) {
      onGoal(0);
      return;
    }
    ball.x = PITCH.x + BALL.radius;
    ball.vx = Math.abs(ball.vx) * 0.55;
  }
  if (ball.x + BALL.radius > PITCH.x + PITCH.width) {
    if (inMouth && ball.z < 26) {
      onGoal(1);
      return;
    }
    ball.x = PITCH.x + PITCH.width - BALL.radius;
    ball.vx = -Math.abs(ball.vx) * 0.55;
  }
  if (ball.y - BALL.radius < PITCH.y) {
    ball.y = PITCH.y + BALL.radius;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y + BALL.radius > PITCH.y + PITCH.height) {
    ball.y = PITCH.y + PITCH.height - BALL.radius;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
}

/** Draw the trail, the shadow on the grass and the ball itself. */
export function drawBall(ctx, ball) {
  // Trail: fading dots, only while the ball is moving fast.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 180) {
    for (let i = 0; i < ball.trail.length; i += 1) {
      const p = ball.trail[i];
      const a = (i / ball.trail.length) * 0.28;
      ctx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Shadow stays on the grass; the ball rises above it.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 5, 7, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - ball.z;
  const scale = 1 + ball.z / 160;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, by, BALL.radius * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath();
  ctx.arc(ball.x - 1.5, by - 1, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x + 3, by + 2.5, 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x + 2, by - 3.5, 1.4, 0, Math.PI * 2);
  ctx.fill();
}
