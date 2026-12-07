// The commentary line: short, lively lines in Indonesian-flavoured English
// that react to what just happened on the pitch. One line is shown at a time
// and fades after a few seconds.

const OPENERS = [
  'Selamat datang di Derbi Kampung — Merapi melawan Samudra!',
  'Wasit meniup peluit. Pertandingan dimulai!',
  'Suasana stadion malam ini luar biasa meriah.',
  'Dua tim kampung terbaik akhirnya bertemu di final ini.',
];

const PASS_LINES = [
  'Umpan pendek yang rapi dari {name}.',
  '{name} mengalirkan bola ke depan.',
  'Sentuhan satu dua yang cantik!',
  'Bola berpindah cepat dari kaki ke kaki.',
];

const SHOT_LINES = [
  '{name} melepaskan tembakan keras!',
  'Tembakan dari {name} — penjaga gawang waspada!',
  'Sepakan keras mengarah ke gawang!',
];

const TACKLE_LINES = [
  'Tackle bersih! Bola direbut.',
  'Tekel keras dari {name} — bola lepas!',
];

const GOAL_LINES = [
  'GOOOL! {name} mencetak gol untuk {team}!',
  'GOOOL! Stadion meledak! {name} tak terbendung!',
  'GOOOL! {name} — tendangan yang tak bisa dihentikan!',
];

const SAVE_LINES = [
  'Penyelamatan gemilang dari penjaga gawang!',
  'Tepisan luar biasa! Gawang selamat.',
];

const IDLE_LINES = [
  'Kedua tim masih mencari celah.',
  'Tempo permainan mulai naik.',
  'Penonton bersorak dari tribun.',
  'Bola berputar di tengah lapangan.',
];

function fill(template, vars) {
  return template.replace(/\{(\w+)\}/g, (_, key) => vars[key] ?? '');
}

/** A fresh commentary state: current line, how long it has shown, idle timer. */
export function createCommentary() {
  return { line: OPENERS[0], age: 0, idle: 0, index: 0 };
}

/** Set a line from a pool, with the named player filled in. */
export function say(commentary, pool, vars) {
  commentary.line = fill(pool[(Math.random() * pool.length) | 0], vars || {});
  commentary.age = 0;
  commentary.idle = 0;
}

export function sayPass(commentary, name) {
  say(commentary, PASS_LINES, { name });
}
export function sayShot(commentary, name) {
  say(commentary, SHOT_LINES, { name });
}
export function sayTackle(commentary, name) {
  say(commentary, TACKLE_LINES, { name });
}
export function sayGoal(commentary, name, team) {
  say(commentary, GOAL_LINES, { name, team });
}
export function saySave(commentary) {
  say(commentary, SAVE_LINES, {});
}

/** Age the line; after a while fall back to a quiet idle line. */
export function stepCommentary(commentary, dt) {
  commentary.age += dt;
  commentary.idle += dt;
  if (commentary.idle > 7) {
    commentary.index = (commentary.index + 1) % IDLE_LINES.length;
    commentary.line = IDLE_LINES[commentary.index];
    commentary.idle = 0;
    commentary.age = 0;
  }
}
