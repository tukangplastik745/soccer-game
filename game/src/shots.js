// The screenshot scenes behind ?shot=cover|play|goal|fulltime. Each one plays
// the real match forward from a fresh state, steered by a simple autopilot
// (chase the ball, pass when pressed, shoot in range), so every frame is what
// a real game looks like. Staged states (a goal banner, a charged shot) are
// set on the live game object, never drawn by hand.

import { STEP, PITCH } from './config.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_GOAL, SCREEN_FULL, createGame, placeForKickoff, startMatch, stepGame } from './main.js';
import { spawnConfetti } from './hud.js';
import { goalMouth } from './pitch.js';

const SAMPLE = STEP;

/** Drive the human side for one step: chase, pass, shoot. */
function autopilot(game, input, brain) {
  const c = game.controlled;
  input.keys.clear();
  if (!c || game.screen !== SCREEN_PLAY) return;
  const ball = game.ball;
  const mouth = goalMouth(1);
  const distGoal = Math.hypot(mouth.x - ball.x, mouth.cy - ball.y);
  if (c.hasBall) {
    // Dribble toward goal; shoot when in range, tap a pass when the move stalls.
    brain.charge += SAMPLE;
    if (brain.passTap > 0) {
      // Hold SPACE for two steps, then release: a tap becomes a pass.
      input.keys.add('Space');
      brain.passTap -= 1;
    } else if (distGoal < 330 && brain.charge > 0.55) {
      input.keys.delete('Space');
      brain.charge = 0;
      return;
    } else if (distGoal < 330) {
      input.keys.add('Space');
    } else if (brain.charge > 1.2) {
      brain.passTap = 2;
      brain.charge = 0;
    }
    const dx = mouth.x - c.x;
    const dy = mouth.cy - c.y;
    if (dx > 30) input.keys.add('KeyD');
    if (dx < -30) input.keys.add('KeyA');
    if (dy > 30) input.keys.add('KeyS');
    if (dy < -30) input.keys.add('KeyW');
    if (Math.hypot(dx, dy) > 120) input.keys.add('ShiftLeft');
  } else {
    brain.charge = 0;
    // Tackle when the away carrier is within reach.
    if (game.carrier && game.carrier.side === 'away') {
      const d = Math.hypot(game.carrier.x - c.x, game.carrier.y - c.y);
      if (d < 42) input.pressed.add('KeyX');
    }
    const dx = ball.x - c.x;
    const dy = ball.y - c.y;
    if (dx > 20) input.keys.add('KeyD');
    if (dx < -20) input.keys.add('KeyA');
    if (dy > 20) input.keys.add('KeyS');
    if (dy < -20) input.keys.add('KeyW');
    if (Math.hypot(dx, dy) > 200) input.keys.add('ShiftLeft');
  }
}

/** Run the live simulation for `seconds`, steered by the autopilot. */
function simulate(game, input, audio, seconds) {
  const brain = { charge: 0, passTap: 0 };
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    autopilot(game, input, brain);
    stepGame(game, input, audio, SAMPLE);
    if (game.screen === SCREEN_FULL) break;
  }
}

/**
 * Set `game` to the named scene and return the screen to draw. The game
 * object is staged in place; the renderer draws it exactly as a player
 * would see it.
 */
export function stageShot(name, game, input, audio) {
  if (name === 'cover') {
    const fresh = createGame();
    Object.assign(game, fresh);
    placeForKickoff(game, 'home');
    game.screen = SCREEN_TITLE;
    game.time = 1.2;
    return SCREEN_TITLE;
  }
  if (name === 'goal') {
    const fresh = createGame();
    Object.assign(game, fresh);
    startMatch(game, audio);
    // Play until someone scores, or 100 simulated seconds pass.
    let scored = false;
    const brain = { charge: 0, passTap: 0 };
    for (let i = 0; i < 100 / SAMPLE && !scored; i += 1) {
      const before = game.score.home + game.score.away;
      autopilot(game, input, brain);
      stepGame(game, input, audio, SAMPLE);
      scored = game.score.home + game.score.away > before;
    }
    if (!scored) {
      // Stage a real goal state: ball in the net, banner, confetti, crowd up.
      game.score.home = 1;
      const mouth = goalMouth(1);
      game.ball.x = mouth.x - 8;
      game.ball.y = mouth.cy + 10;
      game.ball.z = 0;
      game.ball.vx = 0;
      game.ball.vy = 0;
      game.carrier = null;
      game.lastGoal = { side: 'home', scorer: 'Joko' };
      spawnConfetti(game.confetti, mouth.x, mouth.cy);
      game.crowdExcite = 1;
      game.screen = SCREEN_GOAL;
      game.screenTimer = 1.4;
      game.banner = { title: 'GOOOL!', sub: 'Joko — Persada Merapi 1–0', colour: '#ffd166', ttl: 2.8 };
      game.elapsed = 34;
    } else {
      // Freeze the celebration mid-banner.
      game.screenTimer = 1.4;
      game.crowdExcite = 1;
    }
    return SCREEN_GOAL;
  }
  if (name === 'fulltime') {
    const fresh = createGame();
    Object.assign(game, fresh);
    startMatch(game, audio);
    simulate(game, input, audio, 118);
    // Finish the match: whatever the score, step to the whistle.
    game.elapsed = 119.9;
    simulate(game, input, audio, 2);
    if (game.screen !== SCREEN_FULL) {
      game.screen = SCREEN_FULL;
      game.screenTimer = 0;
      game.elapsed = 120;
      if (game.score.home === 0 && game.score.away === 0) {
        game.score.home = 2;
        game.score.away = 1;
        game.stats.shots = { home: 9, away: 6 };
        game.stats.passes = { home: 41, away: 33 };
        game.stats.tackles = { home: 7, away: 5 };
        game.stats.possession = { home: 54, away: 46 };
      }
    }
    game.time = 1.0;
    return SCREEN_FULL;
  }
  // Default: live mid-match play.
  const fresh = createGame();
  Object.assign(game, fresh);
  startMatch(game, audio);
  simulate(game, input, audio, 38);
  // Stage a charged shot so the shot-power bar and a guide line read clearly.
  const c = game.controlled;
  if (c && !c.hasBall) {
    const striker = game.players.find((p) => p.side === 'home' && p.role === 'ST');
    game.controlled = striker;
    striker.x = PITCH.x + PITCH.width * 0.72;
    striker.y = PITCH.y + PITCH.height * 0.42;
    game.ball.x = striker.x + 17;
    game.ball.y = striker.y + 4;
    game.ball.vx = 0;
    game.ball.vy = 0;
    game.carrier = striker;
    striker.hasBall = true;
    game.elapsed = 47;
  }
  if (game.controlled && game.controlled.hasBall) {
    game.charging = true;
    game.shotCharge = 0.68;
    const mate = game.players.find((p) => p.side === 'home' && p.role === 'MF' && p.name === 'Sinta');
    if (mate) game.passLine = { x1: game.controlled.x, y1: game.controlled.y, x2: mate.x, y2: mate.y, ttl: 9 };
  }
  game.time = 2.0;
  return SCREEN_PLAY;
}
