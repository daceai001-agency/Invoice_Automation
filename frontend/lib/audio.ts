/**
 * Procedural audio — no asset files required.
 * All sounds generated via Web Audio API.
 */

let ctx: AudioContext | null = null;

function getCtx(): AudioContext {
  if (!ctx) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const Ctor = window.AudioContext || (window as any).webkitAudioContext;
    ctx = new Ctor();
  }
  return ctx;
}

/** Resume the AudioContext after a user gesture (browser policy). */
export function ensureAudioReady(): void {
  try {
    const c = getCtx();
    if (c.state === "suspended") {
      c.resume().catch(() => {});
    }
  } catch {
    // Silently ignore — audio is non-critical
  }
}

/** Short typewriter clack — 50–80ms square wave with randomised pitch. */
export function playTypewriterClack(): void {
  try {
    const c = getCtx();
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = "square";
    osc.frequency.value = 600 + Math.random() * 400;
    gain.gain.setValueAtTime(0.0, c.currentTime);
    gain.gain.linearRampToValueAtTime(0.04, c.currentTime + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.06);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + 0.07);
  } catch {
    // Non-critical — swallow all audio errors
  }
}

/** Soft printer click — lower pitch, 100ms. */
export function playPrinterClick(): void {
  try {
    const c = getCtx();
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = "square";
    osc.frequency.value = 300 + Math.random() * 150;
    gain.gain.setValueAtTime(0.0, c.currentTime);
    gain.gain.linearRampToValueAtTime(0.03, c.currentTime + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.1);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + 0.11);
  } catch {
    // Non-critical
  }
}

/** Cash-register ding — 1200 Hz triangle, 200ms decay. */
export function playCashRegister(): void {
  try {
    const c = getCtx();
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = "triangle";
    osc.frequency.value = 1200;
    gain.gain.setValueAtTime(0.0, c.currentTime);
    gain.gain.linearRampToValueAtTime(0.12, c.currentTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + 0.26);
  } catch {
    // Non-critical
  }
}

/** Paper-rustle — brief filtered noise burst. */
export function playPaperRustle(): void {
  try {
    const c = getCtx();
    // White noise via a tiny buffer
    const bufLen = Math.floor(c.sampleRate * 0.15);
    const buf = c.createBuffer(1, bufLen, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = c.createBufferSource();
    src.buffer = buf;

    const filter = c.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1800;
    filter.Q.value = 0.5;

    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0, c.currentTime);
    gain.gain.linearRampToValueAtTime(0.06, c.currentTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.14);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start();
    src.stop(c.currentTime + 0.15);
  } catch {
    // Non-critical
  }
}
