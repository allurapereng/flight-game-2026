// Island Courier sound: every sound is synthesised with WebAudio —
// engine hum that follows the throttle, ring chime, fuel warning, landing
// thud and crash sting. No audio files, no network. Everything is guarded:
// before the first user gesture the context does not exist and the game
// stays silent (headless runs included).
export function createAudio() {
  const audio = {
    ctx: null,
    master: null,
    engineOsc: null,
    engineOsc2: null,
    engineGain: null,
    muted: false,
    lastBeep: 0,

    ensure() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        return true;
      }
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.5;
        this.master.connect(this.ctx.destination);
        this.engineOsc = this.ctx.createOscillator();
        this.engineOsc.type = 'sawtooth';
        this.engineOsc.frequency.value = 55;
        this.engineOsc2 = this.ctx.createOscillator();
        this.engineOsc2.type = 'triangle';
        this.engineOsc2.frequency.value = 110;
        this.engineGain = this.ctx.createGain();
        this.engineGain.gain.value = 0;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 420;
        this.engineOsc.connect(filter);
        this.engineOsc2.connect(filter);
        filter.connect(this.engineGain);
        this.engineGain.connect(this.master);
        this.engineOsc.start();
        this.engineOsc2.start();
        return true;
      } catch {
        this.ctx = null;
        return false;
      }
    },

    setEngine(throttle, boosting, flying) {
      if (!this.ctx || !this.engineGain || this.muted) return;
      const target = flying ? 0.05 + throttle * 0.11 + (boosting ? 0.05 : 0) : 0.02;
      this.engineGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.15);
      const freq = 48 + throttle * 55 + (boosting ? 28 : 0);
      this.engineOsc.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.1);
      this.engineOsc2.frequency.setTargetAtTime(freq * 2.02, this.ctx.currentTime, 0.1);
    },

    blip(freq, dur, type, vol, when = 0) {
      if (!this.ctx || this.muted) return;
      try {
        const t = this.ctx.currentTime + when;
        const osc = this.ctx.createOscillator();
        osc.type = type;
        osc.frequency.value = freq;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(g);
        g.connect(this.master);
        osc.start(t);
        osc.stop(t + dur + 0.05);
      } catch { /* silent */ }
    },

    ring() {
      this.blip(880, 0.35, 'sine', 0.25);
      this.blip(1318, 0.4, 'sine', 0.18, 0.07);
    },

    fuelBeep(now) {
      if (now - this.lastBeep < 1.0) return;
      this.lastBeep = now;
      this.blip(1046, 0.12, 'square', 0.1);
    },

    thud() {
      this.blip(90, 0.25, 'sine', 0.4);
      this.blip(180, 0.18, 'triangle', 0.2, 0.02);
    },

    crash() {
      this.blip(220, 0.5, 'sawtooth', 0.3);
      this.blip(110, 0.7, 'sawtooth', 0.3, 0.08);
      this.blip(55, 0.9, 'sine', 0.35, 0.12);
    },

    click() {
      this.blip(660, 0.08, 'sine', 0.15);
    },

    setMuted(m) {
      this.muted = m;
      if (this.master) this.master.gain.value = m ? 0 : 0.5;
    },
  };
  return audio;
}
