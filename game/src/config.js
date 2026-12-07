// Derbi Kampung — every tuning number, colour and roster in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A full match lasts this many real seconds; the clock shows 90 minutes over it. */
export const MATCH_SECONDS = 120;
export const HALF_SECONDS = MATCH_SECONDS / 2;

/** Pitch rectangle (the grass), with the stands drawn around it. */
export const PITCH = { x: 30, y: 74, width: 1220, height: 616 };
export const GOAL = { mouth: 150, depth: 26 };

export const PLAYER = {
  radius: 13,
  walkSpeed: 205,
  sprintSpeed: 295,
  accel: 1500,
  staminaMax: 100,
  staminaDrain: 34,
  staminaRegen: 16,
  staminaSprintMin: 8,
};

export const BALL = {
  radius: 7,
  friction: 0.92,
  passSpeed: 430,
  shotSpeed: 760,
  maxSpeed: 900,
};

export const TEAMS = {
  home: {
    key: 'home',
    short: 'MER',
    name: 'Persada Merapi',
    city: 'Magelang',
    kit: '#e63946',
    kitTrim: '#ffffff',
    shorts: '#1d3557',
    skin: ['#f1c27d', '#e0ac69', '#c68642', '#8d5524'],
  },
  away: {
    key: 'away',
    short: 'SAM',
    name: 'Laskar Samudra',
    city: 'Banyuwangi',
    kit: '#118ab2',
    kitTrim: '#ffd166',
    shorts: '#073b4c',
    skin: ['#f1c27d', '#e0ac69', '#c68642', '#8d5524'],
  },
};

/**
 * 7-a-side squads. Each player has a name, a role and a formation anchor
 * (fractions of the pitch, measured from the team's own goal, 0..1 across and
 * 0..1 down). Anchors are mirrored for the away side.
 */
export const SQUADS = {
  home: [
    { name: 'Bima', role: 'GK', anchor: [0.06, 0.5] },
    { name: 'Agus', role: 'DF', anchor: [0.24, 0.24] },
    { name: 'Raka', role: 'DF', anchor: [0.24, 0.76] },
    { name: 'Dimas', role: 'MF', anchor: [0.45, 0.5] },
    { name: 'Sinta', role: 'MF', anchor: [0.44, 0.16] },
    { name: 'Putri', role: 'MF', anchor: [0.44, 0.84] },
    { name: 'Joko', role: 'ST', anchor: [0.68, 0.5] },
  ],
  away: [
    { name: 'Dewi', role: 'GK', anchor: [0.06, 0.5] },
    { name: 'Fajar', role: 'DF', anchor: [0.24, 0.24] },
    { name: 'Laras', role: 'DF', anchor: [0.24, 0.76] },
    { name: 'Tono', role: 'MF', anchor: [0.45, 0.5] },
    { name: 'Wulan', role: 'MF', anchor: [0.44, 0.16] },
    { name: 'Bayu', role: 'MF', anchor: [0.44, 0.84] },
    { name: 'Kirana', role: 'ST', anchor: [0.68, 0.5] },
  ],
};

/** Kick-off spots and the direction each team attacks in the first half. */
export const KICKOFF = { home: [0.5, 0.5], away: [0.5, 0.5] };

export const PALETTE = {
  backdrop: '#0b1f14',
  grassA: '#2f9e44',
  grassB: '#2b8f3d',
  line: 'rgba(255,255,255,0.92)',
  stand: '#101820',
  standRoof: '#1b2a38',
  net: 'rgba(255,255,255,0.85)',
  post: '#ffffff',
  text: '#f4f6f0',
  muted: '#b9c4b2',
  gold: '#ffd166',
  panel: 'rgba(10, 26, 18, 0.88)',
  panelEdge: 'rgba(255,255,255,0.22)',
  home: '#e63946',
  away: '#118ab2',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'derbi-kampung.best';
