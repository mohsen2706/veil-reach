// Veil Reach — sound: tiny synthesised blips, no audio files.
// Everything is an oscillator through a gain envelope; nothing is loaded.
export function createAudio() {
  const audio = { ctx: null, muted: false };
  return audio;
}

function ensureCtx(audio) {
  if (audio.ctx) return audio.ctx;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audio.ctx = new Ctx();
  } catch {
    return null;
  }
  return audio.ctx;
}

function blip(audio, freq, durSec, type, volume, slideTo) {
  if (audio.muted) return;
  const ctx = ensureCtx(audio);
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + durSec);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durSec);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durSec + 0.05);
}

export function playScan(audio) {
  blip(audio, 880, 0.5, 'sine', 0.12, 1760);
}

export function playSurvey(audio) {
  blip(audio, 523, 0.18, 'triangle', 0.14);
  setTimeout(() => blip(audio, 784, 0.3, 'triangle', 0.14), 140);
}

export function playClick(audio) {
  blip(audio, 1200, 0.06, 'square', 0.05);
}

export function playAlarm(audio) {
  blip(audio, 220, 0.25, 'sawtooth', 0.1, 160);
}

export function playWin(audio) {
  [523, 659, 784, 1046].forEach((f, i) => {
    setTimeout(() => blip(audio, f, 0.35, 'triangle', 0.13), i * 160);
  });
}
