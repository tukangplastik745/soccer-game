// All sound in Derbi Kampung is made with the Web Audio API: short
// synthesised blips and noise bursts, no audio files and no network. The
// crowd is a looped filtered-noise bed whose level follows the excitement.

export function createAudio() {
  const audio = {
    ctx: null,
    muted: false,
    crowdGain: null,
    crowdFilter: null,
    crowdLevel: 0.02,
    crowdTarget: 0.02,
  };
  return audio;
}

/** Start the audio context on the first user gesture; safe to call often. */
export function ensureAudio(audio) {
  if (audio.ctx) {
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
    return;
  }
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  audio.ctx = new Ctx();
  // Crowd bed: looped brown-ish noise through a low-pass filter.
  const len = audio.ctx.sampleRate * 2;
  const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i += 1) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    data[i] = last * 3.5;
  }
  const source = audio.ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  audio.crowdFilter = audio.ctx.createBiquadFilter();
  audio.crowdFilter.type = 'lowpass';
  audio.crowdFilter.frequency.value = 420;
  audio.crowdGain = audio.ctx.createGain();
  audio.crowdGain.gain.value = audio.crowdLevel;
  source.connect(audio.crowdFilter).connect(audio.crowdGain).connect(audio.ctx.destination);
  source.start();
}

/** Raise or lower the crowd bed toward a target level (0..0.16). */
export function setCrowd(audio, level) {
  audio.crowdTarget = Math.max(0, Math.min(0.16, level));
}

/** A short tone: frequency, duration, waveform and volume. */
function tone(audio, freq, dur, type, vol, slideTo) {
  if (!audio.ctx || audio.muted) return;
  const t0 = audio.ctx.currentTime;
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(audio.ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

/** A short burst of filtered noise, for kicks, tackles and whistles. */
function noise(audio, dur, freq, vol) {
  if (!audio.ctx || audio.muted) return;
  const t0 = audio.ctx.currentTime;
  const len = Math.max(1, Math.floor(audio.ctx.sampleRate * dur));
  const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const source = audio.ctx.createBufferSource();
  source.buffer = buffer;
  const filter = audio.ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = 0.8;
  const gain = audio.ctx.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  source.connect(filter).connect(gain).connect(audio.ctx.destination);
  source.start(t0);
}

export function playKick(audio, hard) {
  noise(audio, 0.09, hard ? 900 : 500, hard ? 0.5 : 0.3);
  tone(audio, hard ? 180 : 140, 0.08, 'triangle', 0.25, 60);
}
export function playPass(audio) {
  noise(audio, 0.06, 1200, 0.22);
  tone(audio, 320, 0.06, 'sine', 0.12, 520);
}
export function playTackle(audio) {
  noise(audio, 0.12, 300, 0.4);
}
export function playWhistle(audio, long) {
  if (!audio.ctx || audio.muted) return;
  tone(audio, 2350, long ? 0.7 : 0.22, 'square', 0.08);
  setTimeout(() => tone(audio, 2350, long ? 0.5 : 0.18, 'square', 0.08), long ? 120 : 0);
}
export function playGoal(audio) {
  tone(audio, 523, 0.18, 'triangle', 0.3);
  setTimeout(() => tone(audio, 659, 0.18, 'triangle', 0.3), 140);
  setTimeout(() => tone(audio, 784, 0.35, 'triangle', 0.35), 280);
  noise(audio, 0.9, 800, 0.35);
}
export function playSave(audio) {
  tone(audio, 300, 0.12, 'sawtooth', 0.18, 140);
  noise(audio, 0.15, 600, 0.3);
}

/** Ease the crowd bed toward its target; call once a frame. */
export function updateCrowd(audio) {
  if (!audio.ctx || !audio.crowdGain) return;
  audio.crowdLevel += (audio.crowdTarget - audio.crowdLevel) * 0.03;
  audio.crowdGain.gain.value = audio.muted ? 0 : audio.crowdLevel;
}
