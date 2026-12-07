// Team intelligence: formation shape, pressing, support runs, the goalkeeper,
// and the ball carrier's decisions (dribble, pass, shoot). The human side's
// off-ball players use the same shape code; only the carrier differs.

import { PLAYER, PITCH, BALL } from './config.js';
import { moveToward } from './players.js';
import { goalMouth } from './pitch.js';

/** Where a player should stand: formation anchor pulled toward the ball. */
export function shapeSpot(player, ball, attackingSide) {
  const mirror = player.side === 'away';
  const ax = mirror ? 1 - player.anchor[0] : player.anchor[0];
  let x = PITCH.x + PITCH.width * ax;
  let y = PITCH.y + PITCH.height * player.anchor[1];
  const pull = player.role === 'GK' ? 0.04 : 0.22;
  x += (ball.x - x) * pull;
  y += (ball.y - y) * pull;
  // Push the shape up the pitch when our side has the ball.
  if (attackingSide === player.side && player.role !== 'GK') {
    const dir = player.side === 'home' ? 1 : -1;
    x += dir * 46;
  }
  return { x, y };
}

/** Nearest player of `side` to a point. */
export function nearestTo(players, side, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.side !== side) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/** The best pass target for `from`: a teammate ahead of the ball, in space. */
export function bestPassTarget(players, from, preferX, preferY) {
  let best = null;
  let bestScore = -Infinity;
  const dir = from.side === 'home' ? 1 : -1;
  for (const p of players) {
    if (p.side !== from.side || p === from) continue;
    const dx = p.x - from.x;
    const dy = p.y - from.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30 || dist > 620) continue;
    // Prefer teammates up the pitch, near the pointer, and in space.
    let score = dx * dir * 0.6 - dist * 0.25;
    if (preferX !== undefined) score -= Math.hypot(p.x - preferX, p.y - preferY) * 0.8;
    for (const opp of players) {
      if (opp.side === from.side) continue;
      const od = Math.hypot(opp.x - p.x, opp.y - p.y);
      if (od < 60) score -= 30;
    }
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

/** Goalkeeper positioning: between the ball and the centre of the goal it defends. */
export function goalkeeperSpot(player, ball, defendSide) {
  const mouth = goalMouth(defendSide);
  const lineX = defendSide === 0 ? PITCH.x + 26 : PITCH.x + PITCH.width - 26;
  const y = mouth.cy + (ball.y - mouth.cy) * 0.45;
  const x = lineX + (mouth.x - lineX) * 0.35 * (1 - Math.abs(ball.x - (PITCH.x + PITCH.width / 2)) / (PITCH.width / 2));
  return { x, y };
}

/**
 * Drive one AI player for a step. `carrier` is the player with the ball (or
 * null); `decide` lets the carrier choose pass/dribble/shoot and returns an
 * action {type:'pass'|'shoot'|'dribble', tx, ty} or null.
 */
export function driveAI(player, ctx2, dt) {
  const { players, ball, carrier, attackingSide, decide, attackGoal, defendGoal } = ctx2;
  if (player.role === 'GK') {
    // A goalkeeper who traps the ball distributes it at once, never dribbles.
    if (player.hasBall) {
      const target = bestPassTarget(players, player);
      if (target) return { type: 'pass', tx: target.x, ty: target.y, target };
      return { type: 'dribble' };
    }
    const spot = goalkeeperSpot(player, ball, defendGoal(player.side));
    const speed = PLAYER.walkSpeed * 1.15;
    // Dive at a fast incoming shot, but only once it is close to the goal:
    // a keeper cannot cover the whole mouth from the line.
    const shotIn = ball.rolling && Math.hypot(ball.vx, ball.vy) > 420;
    const defendSide = defendGoal(player.side);
    const towardGoal = defendSide === 0 ? ball.vx < 0 : ball.vx > 0;
    const goalX = defendSide === 0 ? PITCH.x : PITCH.x + PITCH.width;
    const closeToGoal = Math.abs(ball.x - goalX) < 180;
    if (shotIn && towardGoal && closeToGoal && Math.abs(ball.y - player.y) < 160) {
      moveToward(player, player.x, ball.y, PLAYER.sprintSpeed, dt);
    } else {
      moveToward(player, spot.x, spot.y, speed, dt);
    }
    return null;
  }
  if (carrier === player) {
    const action = decide ? decide(player, players, ball) : null;
    if (action && action.type !== 'dribble') return action;
    // Dribble up the pitch toward the goal, steering around the nearest marker.
    const mouth = goalMouth(attackGoal(player.side));
    let tx = mouth.x;
    let ty = mouth.cy + (player.y < mouth.cy ? -60 : 60) * 0.4;
    const marker = nearestTo(players, player.side === 'home' ? 'away' : 'home', player.x, player.y);
    if (marker && Math.hypot(marker.x - player.x, marker.y - player.y) < 46) {
      tx = player.x + (player.side === 'home' ? 60 : -60);
      ty = player.y + (marker.y > player.y ? -70 : 70);
    }
    moveToward(player, tx, ty, PLAYER.walkSpeed * 1.0, dt);
    return null;
  }
  // A loose ball is chased by the nearest outfield player of each side:
  // that is how a pass is received, a rebound won, and an attack started.
  if (!carrier) {
    const nearest = nearestTo(players, player.side, ball.x, ball.y);
    if (nearest === player) {
      moveToward(player, ball.x, ball.y, PLAYER.sprintSpeed * 0.95, dt);
      return null;
    }
  }
  // Off the ball: press the carrier, or hold shape.
  const carrierSide = carrier ? carrier.side : null;
  if (carrierSide && carrierSide !== player.side) {
    const dist = Math.hypot(carrier.x - player.x, carrier.y - player.y);
    const pressers = players
      .filter((p) => p.side === player.side && p.role !== 'GK')
      .sort((a, b) => Math.hypot(a.x - carrier.x, a.y - carrier.y) - Math.hypot(b.x - carrier.x, b.y - carrier.y));
    if (pressers[0] === player || pressers[1] === player) {
      moveToward(player, carrier.x, carrier.y, PLAYER.walkSpeed * 0.98, dt);
      return null;
    }
    const spot = shapeSpot(player, ball, attackingSide);
    moveToward(player, spot.x, spot.y, PLAYER.walkSpeed, dt);
    return null;
  }
  // Our side has the ball: support run into space ahead of it.
  const spot = shapeSpot(player, ball, attackingSide);
  let tx = spot.x;
  let ty = spot.y;
  if (carrier && Math.hypot(carrier.x - player.x, carrier.y - player.y) < 260) {
    const dir = player.side === 'home' ? 1 : -1;
    tx = player.x + dir * 40;
  }
  moveToward(player, tx, ty, PLAYER.walkSpeed, dt);
  return null;
}

/** The AI carrier's decision: shoot in range, pass when pressed, else dribble. */
export function aiCarrierDecision(player, players, ball, attackSide) {
  const mouth = goalMouth(attackSide);
  const distGoal = Math.hypot(mouth.x - ball.x, mouth.cy - ball.y);
  const marker = nearestTo(players, player.side === 'home' ? 'away' : 'home', player.x, player.y);
  const pressure = marker ? Math.hypot(marker.x - player.x, marker.y - player.y) : 999;
  if (distGoal < 340 && Math.random() < 0.65) {
    return { type: 'shoot', tx: mouth.x, ty: mouth.cy + (Math.random() - 0.5) * 110 };
  }
  if (pressure < 52 && Math.random() < 0.35) {
    const target = bestPassTarget(players, player);
    if (target) return { type: 'pass', tx: target.x, ty: target.y, target };
  }
  return { type: 'dribble' };
}
