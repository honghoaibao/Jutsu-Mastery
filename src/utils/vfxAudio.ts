let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

/**
 * Lightweight Web Audio procedural SFX preview matching Bedrock sound categories
 * (no external audio downloads required; gracefully no-ops if AudioContext is blocked).
 */
export function playVfxPreviewSound(soundId: string, pitch = 1.0): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const clampedPitch = Math.max(0.45, Math.min(2.2, pitch));
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.22, now);
    master.connect(ctx.destination);

    const id = soundId.toLowerCase();

    if (id.includes('anvil')) {
      // Kabutowari / Heavy armor-shatter: metallic clang + sub-bass impact
      const metal1 = ctx.createOscillator();
      const metal2 = ctx.createOscillator();
      const mGain = ctx.createGain();
      metal1.type = 'triangle';
      metal2.type = 'square';
      metal1.frequency.setValueAtTime(520 * clampedPitch, now);
      metal1.frequency.exponentialRampToValueAtTime(240 * clampedPitch, now + 0.42);
      metal2.frequency.setValueAtTime(1180 * clampedPitch, now);
      metal2.frequency.exponentialRampToValueAtTime(640 * clampedPitch, now + 0.35);
      mGain.gain.setValueAtTime(0.48, now);
      mGain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      metal1.connect(mGain);
      metal2.connect(mGain);
      mGain.connect(master);
      metal1.start(now);
      metal2.start(now);
      metal1.stop(now + 0.5);
      metal2.stop(now + 0.42);

      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(115 * clampedPitch, now);
      sub.frequency.exponentialRampToValueAtTime(34, now + 0.36);
      subGain.gain.setValueAtTime(0.65, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      sub.connect(subGain);
      subGain.connect(master);
      sub.start(now);
      sub.stop(now + 0.4);
      return;
    }

    if (id.includes('lightning')) {
      // Crackling sharp electric snap + thunder roll
      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, 0.45);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2600 * clampedPitch, now);
      filter.frequency.exponentialRampToValueAtTime(320, now + 0.42);
      filter.Q.value = 1.6;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.55, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(master);
      noise.start(now);

      const zap = ctx.createOscillator();
      const zGain = ctx.createGain();
      zap.type = 'sawtooth';
      zap.frequency.setValueAtTime(980 * clampedPitch, now);
      zap.frequency.exponentialRampToValueAtTime(120, now + 0.22);
      zGain.gain.setValueAtTime(0.28, now);
      zGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      zap.connect(zGain);
      zGain.connect(master);
      zap.start(now);
      zap.stop(now + 0.25);
      return;
    }

    if (id.includes('explode') || id.includes('wither') || id.includes('enderdragon')) {
      // Heavy explosion / meteor / Susanoo roar
      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, 0.65);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(920 * clampedPitch, now);
      filter.frequency.exponentialRampToValueAtTime(95, now + 0.62);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.65, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.64);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(master);
      noise.start(now);

      const boom = ctx.createOscillator();
      const bGain = ctx.createGain();
      boom.type = 'sine';
      boom.frequency.setValueAtTime(95 * clampedPitch, now);
      boom.frequency.exponentialRampToValueAtTime(28, now + 0.55);
      bGain.gain.setValueAtTime(0.65, now);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
      boom.connect(bGain);
      bGain.connect(master);
      boom.start(now);
      boom.stop(now + 0.6);
      return;
    }

    if (id.includes('splash') || id.includes('riptide') || id.includes('blaze') || id.includes('sweep')) {
      // Fluid / Wind / Fire / Blade whoosh
      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, 0.38);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      const startFreq = id.includes('splash') ? 1400 : id.includes('sweep') ? 2100 : 1200;
      filter.frequency.setValueAtTime(startFreq * clampedPitch, now);
      filter.frequency.exponentialRampToValueAtTime(380 * clampedPitch, now + 0.34);
      filter.Q.value = id.includes('sweep') ? 2.4 : 1.1;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.45, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(master);
      noise.start(now);
      return;
    }

    // Chakra / Beacon / Portal / Glass harmonic chime
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();
    osc1.type = id.includes('portal') ? 'sawtooth' : 'sine';
    osc2.type = 'triangle';
    const baseFreq = id.includes('glass') ? 1120 : id.includes('portal') ? 240 : 440;
    osc1.frequency.setValueAtTime(baseFreq * clampedPitch, now);
    osc1.frequency.exponentialRampToValueAtTime(baseFreq * 1.35 * clampedPitch, now + 0.32);
    osc2.frequency.setValueAtTime(baseFreq * 1.5 * clampedPitch, now);
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(master);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.44);
    osc2.stop(now + 0.44);
  } catch {
    // Graceful no-op in headless/restricted contexts
  }
}
