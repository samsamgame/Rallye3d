export class EngineAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.engineFilter = null;
    this.engineGain = null;
    this.turboOsc = null;
    this.turboGain = null;
    this.screechGain = null;
    this.screechFilter = null;
    this.gravelGain = null;
    this.gravelFilter = null;
    this.noiseBuffer = null;
    this.initialized = false;
    this.muted = false;
    this.lastGear = 0;

    this._bindUnlock();
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.28, this.ctx.currentTime, 0.03);
    }
    return this.muted;
  }

  toggleMute() {
    return this.setMuted(!this.muted);
  }

  _bindUnlock() {
    const unlock = () => {
      if (!this.initialized) {
        this._initContext();
      } else if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  _initContext() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.28;
    this.masterGain.connect(this.ctx.destination);

    // 1. Engine oscillators (4-cylinder rally boxer/turbo growl)
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 180;
    this.engineFilter.Q.value = 3.2;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.0;

    this.engineOsc1 = this.ctx.createOscillator();
    this.engineOsc1.type = 'sawtooth';
    this.engineOsc1.frequency.value = 55;

    this.engineOsc2 = this.ctx.createOscillator();
    this.engineOsc2.type = 'triangle';
    this.engineOsc2.frequency.value = 110;

    this.engineOsc1.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);

    this.engineOsc1.start();
    this.engineOsc2.start();

    // 2. Turbocharger & Nitro turbine harmonic whistle
    this.turboOsc = this.ctx.createOscillator();
    this.turboOsc.type = 'sine';
    this.turboOsc.frequency.value = 1400;

    this.turboGain = this.ctx.createGain();
    this.turboGain.gain.value = 0.0;

    this.turboOsc.connect(this.turboGain);
    this.turboGain.connect(this.masterGain);
    this.turboOsc.start();

    // 3. Shared white noise buffer for tire screech, gravel & blow-off
    const bufferSize = this.ctx.sampleRate * 2;
    this.noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    // Tire screech (bandpass around 1150 Hz)
    const screechSource = this.ctx.createBufferSource();
    screechSource.buffer = this.noiseBuffer;
    screechSource.loop = true;

    this.screechFilter = this.ctx.createBiquadFilter();
    this.screechFilter.type = 'bandpass';
    this.screechFilter.frequency.value = 1150;
    this.screechFilter.Q.value = 6.5;

    this.screechGain = this.ctx.createGain();
    this.screechGain.gain.value = 0.0;

    screechSource.connect(this.screechFilter);
    this.screechFilter.connect(this.screechGain);
    this.screechGain.connect(this.masterGain);
    screechSource.start();

    // Gravel / snow rumble (low bandpass around 260 Hz)
    const gravelSource = this.ctx.createBufferSource();
    gravelSource.buffer = this.noiseBuffer;
    gravelSource.loop = true;

    this.gravelFilter = this.ctx.createBiquadFilter();
    this.gravelFilter.type = 'bandpass';
    this.gravelFilter.frequency.value = 260;
    this.gravelFilter.Q.value = 1.4;

    this.gravelGain = this.ctx.createGain();
    this.gravelGain.gain.value = 0.0;

    gravelSource.connect(this.gravelFilter);
    this.gravelFilter.connect(this.gravelGain);
    this.gravelGain.connect(this.masterGain);
    gravelSource.start();

    this.initialized = true;
  }

  update({ speed = 0, maxSpeed = 44, throttle = false, isDrifting = false, driftIntensity = 0, offRoad = false, isNitro = false, isIce = false, active = true }) {
    if (!this.initialized || !this.ctx || this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    if (!active) {
      this.engineGain.gain.setTargetAtTime(0.03, now, 0.08);
      this.turboGain.gain.setTargetAtTime(0.0, now, 0.05);
      this.screechGain.gain.setTargetAtTime(0.0, now, 0.05);
      this.gravelGain.gain.setTargetAtTime(0.0, now, 0.05);
      return;
    }

    // Simulate 5-speed gearbox RPM curve
    const speedNorm = Math.min(1.18, Math.max(0, speed / maxSpeed));
    const gearFloat = Math.min(4.95, speedNorm * 4.4);
    const currentGear = Math.floor(gearFloat);
    if (currentGear > this.lastGear && speed > 10) {
      this._playBlowOff();
    }
    this.lastGear = currentGear;

    const gearFraction = gearFloat - currentGear;
    const rpmNorm = Math.min(1.15, 0.22 + gearFraction * 0.65 + (throttle || isNitro ? 0.18 : 0));

    const baseFreq = 44 + rpmNorm * 120 + speedNorm * 26 + (isNitro ? 16 : 0);
    this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.04);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * 2.01, now, 0.04);

    const filterFreq = 160 + rpmNorm * 720 + (throttle ? 240 : 0) + (isNitro ? 360 : 0);
    this.engineFilter.frequency.setTargetAtTime(filterFreq, now, 0.05);

    const targetEngineGain = 0.16 + (throttle || isNitro ? 0.15 : 0.04) + rpmNorm * 0.08;
    this.engineGain.gain.setTargetAtTime(targetEngineGain, now, 0.05);

    // Turbo & Nitro spool
    const turboFreq = 1250 + rpmNorm * 1650 + (isNitro ? 950 : 0);
    const turboTargetGain = isNitro ? 0.075 : ((throttle && rpmNorm > 0.65) ? (rpmNorm - 0.65) * 0.08 : 0);
    this.turboOsc.frequency.setTargetAtTime(turboFreq, now, 0.06);
    this.turboGain.gain.setTargetAtTime(turboTargetGain, now, 0.06);

    // Tire screech on tarmac drift (softer, higher pitch on ice)
    const targetScreech = (isDrifting && !offRoad) ? Math.min(0.24, driftIntensity * (isIce ? 0.13 : 0.24)) : 0;
    this.screechFilter.frequency.setTargetAtTime((isIce ? 1480 : 980) + driftIntensity * 340, now, 0.05);
    this.screechGain.gain.setTargetAtTime(targetScreech, now, 0.04);

    // Gravel / snow sound off-road
    const targetGravel = (offRoad && speed > 2) ? Math.min(0.32, (speed / maxSpeed) * 0.36) : 0;
    this.gravelFilter.frequency.setTargetAtTime((isIce ? 340 : 210) + speedNorm * 190, now, 0.05);
    this.gravelGain.gain.setTargetAtTime(targetGravel, now, 0.04);
  }

  _playBlowOff() {
    if (!this.initialized || !this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2800, now);
    filter.frequency.exponentialRampToValueAtTime(1400, now + 0.14);
    filter.Q.value = 4.5;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.16);
  }

  playComboChime(step = 1) {
    if (!this.initialized || !this.ctx || this.ctx.state !== 'running') return;
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
    const freq = scale[Math.min(scale.length - 1, Math.max(0, step - 1))];
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.03, now + 0.18);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.23);
  }

  playNitroBoost() {
    if (!this.initialized || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.32);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.37);
  }

  playBeep(high = false) {
    if (!this.initialized || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(high ? 880 : 440, now);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (high ? 0.28 : 0.14));
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + (high ? 0.3 : 0.15));
  }

  playImpact(metallic = false) {
    if (!this.initialized || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = metallic ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(metallic ? 240 : 125, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.18);
    gain.gain.setValueAtTime(0.38, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.21);
  }
}
