// Engine hum, tyre squeal, countdown beeps and a finish fanfare, all synthesised
// with WebAudio — no audio files, no network. Sound starts on the first gesture;
// the game never needs it, so a silent browser still plays fine.

export function makeAudio() {
  const audio = {
    ctx: null,
    engine: null,
    engineGain: null,
    skid: null,
    skidGain: null,
    muted: false,
    enabled: false,
  };

  function ensure() {
    if (audio.ctx) return true;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return false;
      audio.ctx = new Ctx();
      // Engine: a sawtooth through a low-pass, pitched by speed.
      audio.engine = audio.ctx.createOscillator();
      audio.engine.type = 'sawtooth';
      audio.engine.frequency.value = 60;
      const filter = audio.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      audio.engineGain = audio.ctx.createGain();
      audio.engineGain.gain.value = 0;
      audio.engine.connect(filter);
      filter.connect(audio.engineGain);
      audio.engineGain.connect(audio.ctx.destination);
      audio.engine.start();
      // Skid: looped white noise through a band-pass, faded in when sliding.
      const len = audio.ctx.sampleRate;
      const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      audio.skid = audio.ctx.createBufferSource();
      audio.skid.buffer = buffer;
      audio.skid.loop = true;
      const band = audio.ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1100;
      band.Q.value = 0.8;
      audio.skidGain = audio.ctx.createGain();
      audio.skidGain.gain.value = 0;
      audio.skid.connect(band);
      band.connect(audio.skidGain);
      audio.skidGain.connect(audio.ctx.destination);
      audio.skid.start();
      audio.enabled = true;
      return true;
    } catch {
      return false;
    }
  }

  /** Call from any user gesture; also resumes a suspended context. */
  audio.unlock = function unlock() {
    if (!ensure()) return;
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
  };

  /** Continuous engine + skid levels, called every frame from the game loop. */
  audio.update = function update(speed, topSpeed, skidding, offTrack, racing) {
    if (!audio.enabled || audio.muted || !racing) {
      if (audio.engineGain) audio.engineGain.gain.value = 0;
      if (audio.skidGain) audio.skidGain.gain.value = 0;
      return;
    }
    const ratio = Math.max(0, Math.min(1, Math.abs(speed) / topSpeed));
    audio.engine.frequency.setTargetAtTime(55 + ratio * 165, audio.ctx.currentTime, 0.05);
    audio.engineGain.gain.setTargetAtTime(0.05 + ratio * 0.05, audio.ctx.currentTime, 0.08);
    const skidLevel = skidding || offTrack ? 0.05 : 0;
    audio.skidGain.gain.setTargetAtTime(skidLevel, audio.ctx.currentTime, 0.06);
  };

  function beep(freq, when, dur, vol) {
    if (!audio.enabled || audio.muted) return;
    const t = audio.ctx.currentTime + when;
    const osc = audio.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.value = freq;
    const gain = audio.ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(audio.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  audio.countdownBeep = function countdownBeep(final) {
    beep(final ? 880 : 440, 0, final ? 0.5 : 0.18, 0.12);
  };

  audio.fanfare = function fanfare() {
    if (!audio.enabled || audio.muted) return;
    [523, 659, 784, 1047].forEach((freq, i) => beep(freq, i * 0.14, 0.35, 0.12));
  };

  audio.toggleMute = function toggleMute() {
    audio.muted = !audio.muted;
    return audio.muted;
  };

  return audio;
}
