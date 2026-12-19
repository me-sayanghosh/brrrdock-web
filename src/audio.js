// Chimes and sleigh bells, synthesised as the app's are. Silent until the visitor switches them on.

let context = null;
let enabled = false;

export function setSound(on) {
  enabled = on;
  if (!on) return;
  // Browsers only let a page make noise after a click, which switching this on is.
  context ??= new (window.AudioContext ?? window.webkitAudioContext)();
  context.resume();
}

function tone(frequency, at, length, volume) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(volume, at + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(at);
  oscillator.stop(at + length);
}

/** Jingle Bells, a note for each bulb along the string. */
const TUNE = [659, 659, 659, 659, 659, 659, 659, 784, 523, 587, 659];

export function chime(index) {
  if (!enabled || !context) return;
  const note = TUNE[index % TUNE.length];
  tone(note * 2, context.currentTime, 0.7, 0.07);
  tone(note * 5.4, context.currentTime, 0.25, 0.015);
}

export function sleighBells() {
  if (!enabled || !context) return;
  for (let shake = 0; shake < 8; shake++) {
    const at = context.currentTime + shake * 0.16;
    for (const frequency of [2093, 2794, 3322]) tone(frequency * (1 + Math.random() * 0.01), at, 0.13, 0.022);
  }
}
