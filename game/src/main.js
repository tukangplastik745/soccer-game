// Derbi Kampung — the match itself: state machine, rules, physics, the human
// player's controls and the render loop. The game is 7-a-side, two halves of
// 60 real seconds (a 90-minute clock), full pitch always in view.

import { FIELD, STEP, MATCH_SECONDS, HALF_SECONDS, PITCH, GOAL, PLAYER, BALL, TEAMS, PALETTE, BEST_KEY } from './config.js';
import { createInput, held, justPressed, moveVector, endStep, KEY } from './input.js';
import { createAudio, ensureAudio, setCrowd, updateCrowd, playKick, playPass, playTackle, playWhistle, playGoal, playSave } from './audio.js';
import { createCrowd, drawStands, drawPitch, drawGoal, goalMouth } from './pitch.js';
import { createPlayers, moveToward, integratePlayer, drawPlayer } from './players.js';
import { createBall, kickBall, stepBall, drawBall } from './ball.js';
import { nearestTo, bestPassTarget, driveAI, aiCarrierDecision } from './ai.js';
import { createCommentary, sayPass, sayShot, sayTackle, sayGoal, saySave, stepCommentary } from './commentary.js';
import {
  clockText, drawScoreboard, drawStats, drawRadar, drawMeters, drawCommentary,
  drawBanner, createConfetti, spawnConfetti, stepConfetti, drawConfetti,
} from './hud.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_GOAL = 'goal';
export const SCREEN_HALF = 'half';
export const SCREEN_FULL = 'full';
export const SCREEN_PAUSE = 'pause';

/** Which goal a side attacks in the current half (0 = left, 1 = right). */
function attackGoalSide(state, side) {
  const homeAttacksRight = state.half === 1;
  if (side === 'home') return homeAttacksRight ? 1 : 0;
  return homeAttacksRight ? 0 : 1;
}

/** A fresh match state. */
export function createGame() {
  return {
    players: createPlayers(),
    ball: createBall(),
    score: { home: 0, away: 0 },
    elapsed: 0,
    half: 1,
    screen: SCREEN_TITLE,
    screenTimer: 0,
    carrier: null,
    controlled: null,
    stats: {
      shots: { home: 0, away: 0 },
      passes: { home: 0, away: 0 },
      tackles: { home: 0, away: 0 },
      possession: { home: 50, away: 50 },
    },
    possessionTime: { home: 0, away: 0 },
    commentary: createCommentary(),
    confetti: createConfetti(),
    crowd: createCrowd(20261207),
    crowdExcite: 0,
    shotCharge: 0,
    charging: false,
    passLine: null,
    shotLine: null,
    aiTimer: 0,
    stealTimer: 0,
    banner: null,
    lastGoal: null,
    time: 0,
    paused: false,
    best: null,
  };
}

/** Put every player on its formation anchor for a kick-off. */
export function placeForKickoff(game, kickoffSide) {
  const ball = game.ball;
  ball.x = PITCH.x + PITCH.width / 2;
  ball.y = PITCH.y + PITCH.height / 2;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.z = 0;
  ball.trail = [];
  ball.rolling = false;
  for (const p of game.players) {
    const mirror = p.side === 'away';
    const ax = mirror ? 1 - p.anchor[0] : p.anchor[0];
    p.x = PITCH.x + PITCH.width * ax;
    p.y = PITCH.y + PITCH.height * p.anchor[1];
    p.vx = 0;
    p.vy = 0;
    p.stamina = PLAYER.staminaMax;
    p.tackleCooldown = 0;
    p.tackleTimer = 0;
    p.hasBall = false;
  }
  const striker = game.players.find((p) => p.side === kickoffSide && p.role === 'ST');
  striker.x = ball.x - (kickoffSide === 'home' ? 26 : -26);
  striker.y = ball.y;
  game.carrier = striker;
  striker.hasBall = true;
  game.controlled = game.players.find((p) => p.side === 'home' && p.role === 'ST');
  if (kickoffSide === 'home') game.controlled = striker;
  game.passLine = null;
  game.shotLine = null;
  game.shotCharge = 0;
  game.charging = false;
}

/** Start a brand-new match. */
export function startMatch(game, audio) {
  game.score = { home: 0, away: 0 };
  game.elapsed = 0;
  game.half = 1;
  game.stats = {
    shots: { home: 0, away: 0 },
    passes: { home: 0, away: 0 },
    tackles: { home: 0, away: 0 },
    possession: { home: 50, away: 50 },
  };
  game.possessionTime = { home: 0, away: 0 };
  game.commentary = createCommentary();
  game.confetti = createConfetti();
  placeForKickoff(game, 'home');
  game.screen = SCREEN_PLAY;
  game.screenTimer = 0;
  game.banner = { title: 'KICK OFF!', sub: 'Persada Merapi vs Laskar Samudra', colour: '#ffd166', ttl: 2 };
  playWhistle(audio, false);
  setCrowd(audio, 0.05);
}

/** A goal for `side`: score, banner, confetti, crowd, commentary, sounds. */
export function onGoalScored(game, audio, side) {
  game.score[side] += 1;
  const scorer = game.ball.lastTouchPlayer || game.carrier;
  const name = scorer ? scorer.name : '—';
  game.lastGoal = { side, scorer: name };
  const teamName = side === 'home' ? 'Persada Merapi' : 'Laskar Samudra';
  const mouth = goalMouth(attackGoalSide(game, side));
  spawnConfetti(game.confetti, mouth.x, mouth.cy);
  game.crowdExcite = 1;
  game.screen = SCREEN_GOAL;
  game.screenTimer = 0;
  game.banner = { title: 'GOOOL!', sub: `${name} — ${teamName} ${game.score.home}–${game.score.away}`, colour: '#ffd166', ttl: 2.8 };
  sayGoal(game.commentary, name, teamName);
  playGoal(audio);
  playWhistle(audio, false);
  setCrowd(audio, 0.16);
  game.carrier = null;
  game.ball.vx = 0;
  game.ball.vy = 0;
}

/** Pass the ball from `from` to `target` (or a point), with a guide line. */
export function doPass(game, audio, from, target, tx, ty) {
  const px = target ? target.x + target.vx * 0.25 : tx;
  const py = target ? target.y + target.vy * 0.25 : ty;
  game.passLine = { x1: from.x, y1: from.y, x2: px, y2: py, ttl: 0.5 };
  kickBall(game.ball, px, py, BALL.passSpeed, 0);
  game.ball.lastTouch = from.side;
  game.ball.lastTouchPlayer = from;
  from.hasBall = false;
  game.carrier = null;
  game.stats.passes[from.side] += 1;
  sayPass(game.commentary, from.name);
  playPass(audio);
}

/** Shoot at the opponent's goal from `from`, power 0..1. */
export function doShoot(game, audio, from, tx, ty, power) {
  const mouth = goalMouth(attackGoalSide(game, from.side));
  const aimX = tx !== undefined ? tx : mouth.x;
  const aimY = ty !== undefined ? ty : mouth.cy + (Math.random() - 0.5) * 100;
  game.shotLine = { x1: from.x, y1: from.y, x2: aimX, y2: aimY, ttl: 0.5 };
  kickBall(game.ball, aimX, aimY, BALL.shotSpeed * (0.55 + power * 0.45), 70 + power * 130);
  game.ball.lastTouch = from.side;
  game.ball.lastTouchPlayer = from;
  from.hasBall = false;
  game.carrier = null;
  game.stats.shots[from.side] += 1;
  sayShot(game.commentary, from.name);
  playKick(audio, true);
}

/** The human player's controls for one step. */
function humanControl(game, input, audio, dt) {
  const c = game.controlled;
  if (!c || game.screen !== SCREEN_PLAY) return;
  const mv = moveVector(input);
  const wantSprint = held(input, KEY.sprint) && c.stamina > PLAYER.staminaSprintMin && (mv.x !== 0 || mv.y !== 0);
  const speed = wantSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  if (wantSprint) {
    c.stamina = Math.max(0, c.stamina - PLAYER.staminaDrain * dt);
    c.sprinting = true;
  } else {
    c.stamina = Math.min(PLAYER.staminaMax, c.stamina + PLAYER.staminaRegen * dt);
    c.sprinting = false;
  }
  if (mv.x !== 0 || mv.y !== 0) {
    c.vx += (mv.x * speed - c.vx) * Math.min(1, 12 * dt);
    c.vy += (mv.y * speed - c.vy) * Math.min(1, 12 * dt);
    c.faceX = mv.x;
    c.faceY = mv.y;
  } else {
    c.vx *= 0.85;
    c.vy *= 0.85;
  }
  // Tackle.
  if (justPressed(input, KEY.tackle) && c.tackleCooldown <= 0 && game.carrier && game.carrier.side !== 'home') {
    c.tackleCooldown = 1.1;
    c.tackleTimer = 0.28;
    const d = Math.hypot(game.carrier.x - c.x, game.carrier.y - c.y);
    if (d < 48) {
      if (Math.random() < 0.75) {
        const carrier = game.carrier;
        carrier.hasBall = false;
        game.carrier = null;
        kickBall(game.ball, c.x + (Math.random() - 0.5) * 200, c.y + (Math.random() - 0.5) * 200, 300, 20);
        game.stats.tackles.home += 1;
        sayTackle(game.commentary, c.name);
        playTackle(audio);
      }
    } else {
      playTackle(audio);
    }
  }
  // Switch controlled player.
  if (justPressed(input, KEY.switch)) {
    const next = nearestTo(game.players, 'home', game.ball.x, game.ball.y);
    if (next && next !== c && next.role !== 'GK') game.controlled = next;
  }
  // Mouse click: shoot at goal if the pointer is near it, else pass that way.
  if (input.clicked && c.hasBall) {
    const mouth = goalMouth(attackGoalSide(game, 'home'));
    const nearGoal = Math.abs(input.pointer.x - mouth.x) < 220 && input.pointer.y > mouth.y0 - 60 && input.pointer.y < mouth.y1 + 60;
    if (nearGoal) {
      doShoot(game, audio, c, input.pointer.x, input.pointer.y, 0.8);
    } else {
      const target = bestPassTarget(game.players, c, input.pointer.x, input.pointer.y);
      if (target) doPass(game, audio, c, target);
      else doPass(game, audio, c, null, input.pointer.x, input.pointer.y);
    }
  }
  // SPACE: tap to pass, hold to charge a shot.
  if (c.hasBall) {
    if (held(input, KEY.pass)) {
      game.charging = true;
      game.shotCharge = Math.min(1, game.shotCharge + dt / 0.9);
    } else if (game.charging) {
      if (game.shotCharge > 0.35) {
        doShoot(game, audio, c, undefined, undefined, game.shotCharge);
      } else {
        const dirX = c.faceX !== 0 || c.faceY !== 0 ? c.faceX : 1;
        const dirY = c.faceY;
        const target = bestPassTarget(game.players, c, c.x + dirX * 300, c.y + dirY * 300);
        if (target) doPass(game, audio, c, target);
        else doPass(game, audio, c, null, c.x + dirX * 260, c.y + dirY * 260);
      }
      game.charging = false;
      game.shotCharge = 0;
    }
  } else {
    game.charging = false;
    game.shotCharge = 0;
  }
}

/** A loose ball near a player is trapped: that player becomes the carrier. */
function checkPickup(game) {
  if (game.carrier) return;
  if (Math.hypot(game.ball.vx, game.ball.vy) > 300) return;
  for (const p of game.players) {
    const d = Math.hypot(p.x - game.ball.x, p.y - game.ball.y);
    if (d < 24) {
      game.carrier = p;
      p.hasBall = true;
      game.ball.vx = 0;
      game.ball.vy = 0;
      game.ball.lastTouch = p.side;
      game.ball.lastTouchPlayer = p;
      if (p.side === 'home' && p.role !== 'GK') game.controlled = p;
      return;
    }
  }
}

/** Goalkeeper save: a fast ball on goal is deflected by a nearby keeper. */
function checkSave(game, audio) {
  const ball = game.ball;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 380 || ball.z > 40) return;
  for (const p of game.players) {
    if (p.role !== 'GK') continue;
    // The keeper's goal is the one its side defends this half.
    const defendSide = 1 - attackGoalSide(game, p.side);
    const closing = defendSide === 0 ? ball.vx < 0 : ball.vx > 0;
    if (!closing) continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < 48) {
      ball.vx = -ball.vx * 0.45 + (Math.random() - 0.5) * 160;
      ball.vy = (Math.random() - 0.5) * 420;
      ball.vz = 60;
      ball.lastTouch = p.side;
      ball.lastTouchPlayer = p;
      saySave(game.commentary);
      playSave(audio);
      setCrowd(audio, 0.1);
      return;
    }
  }
}

/** One simulation step while the match is live. */
function stepPlay(game, input, audio, dt) {
  game.elapsed += dt;
  game.time += dt;
  // Possession clock.
  const possSide = game.carrier ? game.carrier.side : game.ball.lastTouch;
  if (possSide) game.possessionTime[possSide] += dt;
  const totalPoss = game.possessionTime.home + game.possessionTime.away;
  if (totalPoss > 0) {
    game.stats.possession.home = Math.round((game.possessionTime.home / totalPoss) * 100);
    game.stats.possession.away = 100 - game.stats.possession.home;
  }
  humanControl(game, input, audio, dt);
  // AI for every player except the controlled one.
  const ctx2 = {
    players: game.players,
    ball: game.ball,
    carrier: game.carrier,
    attackingSide: game.carrier ? game.carrier.side : null,
    attackGoal: (side) => attackGoalSide(game, side),
    defendGoal: (side) => 1 - attackGoalSide(game, side),
    decide: (player, players, ball) => aiCarrierDecision(player, players, ball, attackGoalSide(game, player.side)),
  };
  game.aiTimer -= dt;
  const aiReady = game.aiTimer <= 0;
  for (const p of game.players) {
    if (p === game.controlled) continue;
    const action = driveAI(p, ctx2, dt);
    if (action && p.hasBall && aiReady) {
      if (action.type === 'pass' && action.target) doPass(game, audio, p, action.target);
      else if (action.type === 'shoot') doShoot(game, audio, p, action.tx, action.ty, 0.7);
    }
  }
  if (aiReady) game.aiTimer = 0.45;
  // An AI presser can win a loose duel against the human carrier.
  if (game.carrier && game.carrier.side === 'home') {
    const presser = nearestTo(game.players, 'away', game.carrier.x, game.carrier.y);
    const d = presser ? Math.hypot(presser.x - game.carrier.x, presser.y - game.carrier.y) : 999;
    if (d < 24) {
      game.stealTimer += dt;
      // One roll per duel: win the ball, or lose the duel and reset the clock.
      if (game.stealTimer > 0.9) {
        game.stealTimer = 0;
        if (Math.random() < 0.35) {
          const old = game.carrier;
          old.hasBall = false;
          game.carrier = presser;
          presser.hasBall = true;
          game.ball.lastTouch = 'away';
          game.ball.lastTouchPlayer = presser;
          game.stats.tackles.away += 1;
          sayTackle(game.commentary, presser.name);
          playTackle(audio);
        }
      }
    } else {
      game.stealTimer = 0;
    }
  }
  // Ball follows its carrier; otherwise it rolls free.
  if (game.carrier) {
    const c = game.carrier;
    game.ball.x = c.x + c.faceX * 17;
    game.ball.y = c.y + c.faceY * 17 + 4;
    game.ball.z = 0;
    game.ball.trail.push({ x: game.ball.x, y: game.ball.y, z: 0 });
    if (game.ball.trail.length > 14) game.ball.trail.shift();
  } else {
    checkSave(game, audio);
    // Which team scores depends on which goal the ball crossed: the side
    // defending that goal concedes, the other side scores.
    stepBall(game.ball, dt, (goalSide) => {
      const homeDefends = 1 - attackGoalSide(game, 'home');
      onGoalScored(game, audio, homeDefends === goalSide ? 'away' : 'home');
    });
    checkPickup(game);
  }
  for (const p of game.players) integratePlayer(p, dt);
  if (game.passLine) {
    game.passLine.ttl -= dt;
    if (game.passLine.ttl <= 0) game.passLine = null;
  }
  if (game.shotLine) {
    game.shotLine.ttl -= dt;
    if (game.shotLine.ttl <= 0) game.shotLine = null;
  }
  stepConfetti(game.confetti, dt);
  stepCommentary(game.commentary, dt);
  game.crowdExcite = Math.max(0, game.crowdExcite - dt * 0.25);
  if (game.banner) {
    game.banner.ttl -= dt;
    if (game.banner.ttl <= 0) game.banner = null;
  }
  // Half time, then full time.
  if (game.half === 1 && game.elapsed >= HALF_SECONDS) {
    game.half = 2;
    game.screen = SCREEN_HALF;
    game.screenTimer = 0;
    game.banner = { title: 'HALF TIME', sub: `Persada Merapi ${game.score.home}–${game.score.away} Laskar Samudra`, colour: '#ffffff', ttl: 3 };
    playWhistle(audio, true);
    placeForKickoff(game, 'away');
    setCrowd(audio, 0.04);
  } else if (game.elapsed >= MATCH_SECONDS) {
    game.screen = SCREEN_FULL;
    game.screenTimer = 0;
    game.banner = null;
    playWhistle(audio, true);
    setCrowd(audio, 0.06);
    try {
      const best = JSON.parse(localStorage.getItem(BEST_KEY) || 'null');
      const won = game.score.home > game.score.away;
      if (!best || (won && !best.won) || game.score.home > best.home) {
        localStorage.setItem(BEST_KEY, JSON.stringify({ home: game.score.home, away: game.score.away, won }));
      }
      game.best = JSON.parse(localStorage.getItem(BEST_KEY) || 'null');
    } catch {
      game.best = null;
    }
  }
}

/** One fixed simulation step, dispatched by screen. */
export function stepGame(game, input, audio, dt) {
  if (game.screen === SCREEN_PLAY) {
    stepPlay(game, input, audio, dt);
  } else if (game.screen === SCREEN_GOAL) {
    game.time += dt;
    game.screenTimer += dt;
    stepConfetti(game.confetti, dt);
    game.crowdExcite = Math.max(0, game.crowdExcite - dt * 0.2);
    if (game.screenTimer > 2.8) {
      const conceded = game.lastGoal.side === 'home' ? 'away' : 'home';
      placeForKickoff(game, conceded);
      game.screen = SCREEN_PLAY;
      game.banner = null;
      setCrowd(audio, 0.05);
    }
  } else if (game.screen === SCREEN_HALF) {
    game.time += dt;
    game.screenTimer += dt;
    if (game.screenTimer > 3) {
      game.screen = SCREEN_PLAY;
      game.banner = { title: '2ND HALF', sub: 'Tim bertukar sisi lapangan', colour: '#ffd166', ttl: 2 };
    }
  } else if (game.screen === SCREEN_TITLE || game.screen === SCREEN_FULL) {
    game.time += dt;
    stepConfetti(game.confetti, dt);
  }
  endStep(input);
}

/** Draw the whole scene for the current state. */
export function renderGame(ctx, game) {
  const time = game.time;
  drawStands(ctx, game.crowd, time, game.crowdExcite);
  drawPitch(ctx);
  drawGoal(ctx, 0);
  drawGoal(ctx, 1);
  // Pass / shot guide lines.
  for (const line of [game.passLine, game.shotLine]) {
    if (!line) continue;
    ctx.save();
    ctx.strokeStyle = line === game.shotLine ? '#ff6b6b' : '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([10, 8]);
    ctx.globalAlpha = Math.min(1, line.ttl * 2);
    ctx.beginPath();
    ctx.moveTo(line.x1, line.y1);
    ctx.lineTo(line.x2, line.y2);
    ctx.stroke();
    ctx.setLineDash([]);
    const ang = Math.atan2(line.y2 - line.y1, line.x2 - line.x1);
    ctx.beginPath();
    ctx.moveTo(line.x2, line.y2);
    ctx.lineTo(line.x2 - 12 * Math.cos(ang - 0.4), line.y2 - 12 * Math.sin(ang - 0.4));
    ctx.lineTo(line.x2 - 12 * Math.cos(ang + 0.4), line.y2 - 12 * Math.sin(ang + 0.4));
    ctx.closePath();
    ctx.fillStyle = line === game.shotLine ? '#ff6b6b' : '#ffffff';
    ctx.fill();
    ctx.restore();
  }
  for (const p of game.players) drawPlayer(ctx, p, p === game.controlled && game.screen === SCREEN_PLAY, time);
  drawBall(ctx, game.ball);
  drawConfetti(ctx, game.confetti);
  if (game.screen !== SCREEN_TITLE) {
    drawScoreboard(ctx, game);
    drawStats(ctx, game.stats);
    drawRadar(ctx, game.players, game.ball);
    if (game.screen === SCREEN_PLAY && game.controlled) drawMeters(ctx, game.controlled, game.charging ? game.shotCharge : 0);
    drawCommentary(ctx, game.commentary.line, game.commentary.age);
  }
  if (game.banner && game.screen !== SCREEN_TITLE && game.screen !== SCREEN_FULL) {
    drawBanner(ctx, game.banner.title, game.banner.sub, game.banner.colour);
  }
  if (game.screen === SCREEN_TITLE) drawTitle(ctx, game);
  if (game.screen === SCREEN_FULL) drawFullTime(ctx, game);
  if (game.screen === SCREEN_PAUSE) {
    drawBanner(ctx, 'PAUSED', 'Tekan P untuk lanjut', '#ffffff');
  }
}

/** The title screen: name, teams, controls, kick-off prompt. */
function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(6,16,11,0.62)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 76px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 16;
  ctx.fillText('DERBI KAMPUNG', FIELD.width / 2, 150);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Persada Merapi  vs  Laskar Samudra', FIELD.width / 2, 212);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('7-a-side · dua babak · stadion kampung di kaki Merapi', FIELD.width / 2, 246);
  const controls = [
    'WASD / Panah — bergerak',
    'SPACE ketuk — passing · tahan SPACE — isi tembakan, lepas untuk menembak',
    'SHIFT — sprint (menguras stamina) · X — tackle · C — ganti pemain',
    'Klik mouse — passing ke arah kursor · klik dekat gawang — tembak',
    'P — jeda · M — bisu',
  ];
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.text;
  controls.forEach((line, i) => ctx.fillText(line, FIELD.width / 2, 320 + i * 30));
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillStyle = Math.sin(game.time * 4) > 0 ? PALETTE.gold : PALETTE.text;
  ctx.fillText('Tekan ENTER untuk kick-off', FIELD.width / 2, 520);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Dibuat untuk make.fun — Best Soccer Game · suara dibuat dengan Web Audio', FIELD.width / 2, 560);
  if (game.best) {
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(`Hasil terbaikmu: Merapi ${game.best.home}–${game.best.away} Samudra`, FIELD.width / 2, 596);
  }
}

/** The full-time screen: final score, stats and rematch prompt. */
function drawFullTime(ctx, game) {
  ctx.fillStyle = 'rgba(6,16,11,0.66)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText('FULL TIME', FIELD.width / 2, 150);
  const result =
    game.score.home > game.score.away
      ? 'Persada Merapi menang!'
      : game.score.home < game.score.away
        ? 'Laskar Samudra menang!'
        : 'Hasil imbang — derbi yang sengit!';
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`Persada Merapi ${game.score.home} – ${game.score.away} Laskar Samudra`, FIELD.width / 2, 235);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(result, FIELD.width / 2, 275);
  const s = game.stats;
  const rows = [
    `Shots: Merapi ${s.shots.home} — ${s.shots.away} Samudra`,
    `Passes: Merapi ${s.passes.home} — ${s.passes.away} Samudra`,
    `Tackles: Merapi ${s.tackles.home} — ${s.tackles.away} Samudra`,
    `Possession: Merapi ${s.possession.home}% — ${s.possession.away}% Samudra`,
  ];
  ctx.font = '18px system-ui, sans-serif';
  rows.forEach((line, i) => ctx.fillText(line, FIELD.width / 2, 330 + i * 30));
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = Math.sin(game.time * 4) > 0 ? PALETTE.gold : PALETTE.text;
  ctx.fillText('Tekan ENTER untuk REMATCH', FIELD.width / 2, 500);
}

/** Boot the game on a canvas; returns the live objects for the shot stager. */
export function boot(canvas) {
  const ctx = canvas.getContext('2d');
  const input = createInput(canvas);
  const audio = createAudio();
  const game = createGame();
  try {
    game.best = JSON.parse(localStorage.getItem(BEST_KEY) || 'null');
  } catch {
    game.best = null;
  }
  placeForKickoff(game, 'home');
  const resize = () => {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    canvas.width = FIELD.width;
    canvas.height = FIELD.height;
    canvas.style.width = `${Math.floor(FIELD.width * scale)}px`;
    canvas.style.height = `${Math.floor(FIELD.height * scale)}px`;
  };
  window.addEventListener('resize', resize);
  resize();
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (justPressed(input, KEY.mute)) {
      audio.muted = !audio.muted;
      if (audio.ctx) audio.crowdGain.gain.value = audio.muted ? 0 : audio.crowdLevel;
    }
    if (justPressed(input, KEY.pause) && (game.screen === SCREEN_PLAY || game.screen === SCREEN_PAUSE)) {
      game.screen = game.screen === SCREEN_PLAY ? SCREEN_PAUSE : SCREEN_PLAY;
    }
    if (justPressed(input, KEY.start)) {
      ensureAudio(audio);
      if (game.screen === SCREEN_TITLE || game.screen === SCREEN_FULL) startMatch(game, audio);
    }
    if (game.screen !== SCREEN_PAUSE) {
      acc += dt;
      while (acc >= STEP) {
        stepGame(game, input, audio, STEP);
        acc -= STEP;
      }
    } else {
      endStep(input);
    }
    updateCrowd(audio);
    renderGame(ctx, game);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return { game, input, audio, ctx };
}
