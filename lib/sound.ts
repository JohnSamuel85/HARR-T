// Pure Web Audio API procedural sound effects (zero external audio files, zero autoplay)

let audioCtx: AudioContext | null = null;
let activeAlertNodes: AudioScheduledSourceNode[] = [];

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function unlockAudio(): boolean {
  const ctx = getContext();
  if (!ctx) return false;
  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }
  return ctx.state === "running";
}

export function isAudioReady(): boolean {
  if (typeof window === "undefined" || !audioCtx) return false;
  return audioCtx.state === "running";
}

export function stopAdminAlerts() {
  activeAlertNodes.forEach((node) => {
    try {
      node.stop();
      node.disconnect();
    } catch {}
  });
  activeAlertNodes = [];
}

/** Crisp wooden-board knife chop + micro-burst */
export function playChopSound(muted: boolean) {
  if (muted) return;
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(165, now);
  osc.frequency.exponentialRampToValueAtTime(52, now + 0.085);

  gain.gain.setValueAtTime(0.26, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.09);

  const bufferSize = Math.floor(ctx.sampleRate * 0.04);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.value = 2400;

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.11, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

  noise.connect(filter);
  filter.connect(noiseGain);
  noiseGain.connect(ctx.destination);
  noise.start(now);
}

/** Tactile glass-capsule tick when switching weight or navigation pills */
export function playWeightTick(muted: boolean, pitchMultiplier = 1) {
  if (muted) return;
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = "sine";
  osc.frequency.setValueAtTime(520 * pitchMultiplier, now);
  osc.frequency.exponentialRampToValueAtTime(680 * pitchMultiplier, now + 0.045);

  gain.gain.setValueAtTime(0.055, now);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.055);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.06);
}

/** Warm botanical harmonic shimmer when opening a product's chromatic studio */
export function playStudioOpen(muted: boolean) {
  if (muted) return;
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  [440, 659.25].forEach((freq, i) => {
    const start = now + i * 0.035;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, start);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.03, start + 0.14);

    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(0.065, start + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.16);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.17);
  });
}

/** Crisp double-drop chime for adding to prep basket */
export function playAddChime(muted: boolean) {
  if (muted) return;
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = "sine";
  osc.frequency.setValueAtTime(587.33, now);
  osc.frequency.exponentialRampToValueAtTime(880, now + 0.11);

  gain.gain.setValueAtTime(0.11, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.14);
}

/** Gentle tactile pop for cart steppers and sheet open */
export function playCartSnap(muted: boolean, rising = true) {
  if (muted) return;
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = "triangle";
  osc.frequency.setValueAtTime(rising ? 460 : 540, now);
  osc.frequency.exponentialRampToValueAtTime(rising ? 640 : 380, now + 0.06);

  gain.gain.setValueAtTime(0.075, now);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.07);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.075);
}

/** Smooth ascending chime when customer places an order */
export function playOrderSuccessSound(muted: boolean) {
  if (muted) return;
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99, 1046.5];

  notes.forEach((freq, idx) => {
    const start = now + idx * 0.085;
    const duration = idx === notes.length - 1 ? 0.42 : 0.22;

    const osc = ctx.createOscillator();
    const shimmer = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, start);

    shimmer.type = "triangle";
    shimmer.frequency.setValueAtTime(freq * 2, start);

    const shimmerGain = ctx.createGain();
    shimmerGain.gain.setValueAtTime(0.035, start);
    shimmerGain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(0.16, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0008, start + duration);

    osc.connect(gain);
    shimmer.connect(shimmerGain);
    shimmerGain.connect(gain);
    gain.connect(ctx.destination);

    osc.start(start);
    shimmer.start(start);
    osc.stop(start + duration);
    shimmer.stop(start + duration);
  });
}

/** Continuous 5-second kitchen ring alert when a new order arrives on Admin */
export function playAdminNewOrderBeep(muted: boolean) {
  if (muted) return;
  const ctx = getContext();
  if (!ctx) return;

  const triggerOrderRing = () => {
    stopAdminAlerts();

    const now = ctx.currentTime;
    const totalDuration = 5.0;
    const cycleLength = 0.5;
    const cycles = Math.floor(totalDuration / cycleLength);

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(2800, now);
    filter.connect(ctx.destination);

    for (let i = 0; i < cycles; i++) {
      const cycleStart = now + i * cycleLength;

      [0, 0.19].forEach((subOffset, idx) => {
        const start = cycleStart + subOffset;
        const end = start + 0.15;

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = "square";
        const freqA = idx === 0 ? 880 : 1046.5;
        const freqB = idx === 0 ? 1174.66 : 1318.51;

        osc.frequency.setValueAtTime(freqA, start);
        osc.frequency.setValueAtTime(freqB, start + 0.06);

        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.28, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, end);

        osc.connect(gain);
        gain.connect(filter);

        osc.start(start);
        osc.stop(end + 0.01);
        activeAlertNodes.push(osc);
      });
    }
  };

  if (ctx.state === "suspended") {
    ctx.resume().then(triggerOrderRing).catch(() => {});
  } else {
    triggerOrderRing();
  }
}

/** Continuous emergency siren alarm when any vegetable hits low stock */
export function playLowStockAlarm(muted: boolean) {
  if (muted) return;
  const ctx = getContext();
  if (!ctx) return;

  const triggerEmergencySiren = () => {
    stopAdminAlerts();

    const now = ctx.currentTime;
    const totalDuration = 3.0;
    const sweeps = 8;
    const sweepDuration = totalDuration / sweeps;

    const mainOsc = ctx.createOscillator();
    const subOsc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const masterGain = ctx.createGain();

    mainOsc.type = "sawtooth";
    subOsc.type = "square";

    filter.type = "bandpass";
    filter.frequency.setValueAtTime(900, now);
    filter.Q.setValueAtTime(1.1, now);

    mainOsc.frequency.setValueAtTime(540, now);
    subOsc.frequency.setValueAtTime(270, now);

    for (let i = 0; i < sweeps; i++) {
      const tStart = now + i * sweepDuration;
      const tPeak = tStart + sweepDuration * 0.5;
      const tEnd = tStart + sweepDuration;

      mainOsc.frequency.linearRampToValueAtTime(1040, tPeak);
      mainOsc.frequency.linearRampToValueAtTime(540, tEnd);

      subOsc.frequency.linearRampToValueAtTime(520, tPeak);
      subOsc.frequency.linearRampToValueAtTime(270, tEnd);
    }

    masterGain.gain.setValueAtTime(0.001, now);
    masterGain.gain.linearRampToValueAtTime(0.35, now + 0.06);
    masterGain.gain.setValueAtTime(0.35, now + totalDuration - 0.15);
    masterGain.gain.exponentialRampToValueAtTime(0.001, now + totalDuration);

    mainOsc.connect(filter);
    subOsc.connect(filter);
    filter.connect(masterGain);
    masterGain.connect(ctx.destination);

    mainOsc.start(now);
    subOsc.start(now);
    mainOsc.stop(now + totalDuration + 0.02);
    subOsc.stop(now + totalDuration + 0.02);

    activeAlertNodes.push(mainOsc, subOsc);
  };

  if (ctx.state === "suspended") {
    ctx.resume().then(triggerEmergencySiren).catch(() => {});
  } else {
    triggerEmergencySiren();
  }
}
