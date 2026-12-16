export class EngineAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.engineFilter = null;
    this.engineGain = null;
    this.screechGain = null;
    this.screechFilter = null;
    this.gravelGain = null;
    this.gravelFilter = null;
    this.initialized = false;
    this.muted = false;

    this._bindUnlock();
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

    // 2. Shared white noise buffer for tire screech & gravel
    const bufferSize = this.ctx.sampleRate * 2;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    // Tire screech (bandpass around 1150 Hz)
    const screechSource = this.ctx.createBufferSource();
    screechSource.buffer = noiseBuffer;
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

    // Gravel / dirt rumble (low bandpass around 260 Hz)
    const gravelSource = this.ctx.createBufferSource();
    gravelSource.buffer = noiseBuffer;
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

  update({ speed = 0, maxSpeed = 44, throttle = false, isDrifting = false, driftIntensity = 0, offRoad = false, active = true }) {
    if (!this.initialized || !this.ctx || this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    if (!active) {
      this.engineGain.gain.setTargetAtTime(0.04, now, 0.08);
      this.screechGain.gain.setTargetAtTime(0.0, now, 0.05);
      this.gravelGain.gain.setTargetAtTime(0.0, now, 0.05);
      return;
    }

    // Simulate 5-speed gearbox RPM curve
    const speedNorm = Math.min(1, Math.max(0, speed / maxSpeed));
    const gearFloat = speedNorm * 4.4;
    const gearFraction = gearFloat - Math.floor(gearFloat);
    const rpmNorm = Math.min(1, 0.22 + gearFraction * 0.65 + (throttle ? 0.16 : 0));

    const baseFreq = 44 + rpmNorm * 118 + speedNorm * 24;
    this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.04);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * 2.01, now, 0.04);

    const filterFreq = 160 + rpmNorm * 680 + (throttle ? 240 : 0);
    this.engineFilter.frequency.setTargetAtTime(filterFreq, now, 0.05);

    const targetEngineGain = 0.16 + (throttle ? 0.14 : 0.04) + rpmNorm * 0.08;
    this.engineGain.gain.setTargetAtTime(targetEngineGain, now, 0.05);

    // Tire screech on tarmac drift
    const targetScreech = (isDrifting && !offRoad) ? Math.min(0.24, driftIntensity * 0.24) : 0;
    this.screechFilter.frequency.setTargetAtTime(980 + driftIntensity * 340, now, 0.05);
    this.screechGain.gain.setTargetAtTime(targetScreech, now, 0.04);

    // Gravel sound off-road
    const targetGravel = (offRoad && speed > 2) ? Math.min(0.32, (speed / maxSpeed) * 0.36) : 0;
    this.gravelFilter.frequency.setTargetAtTime(210 + speedNorm * 190, now, 0.05);
    this.gravelGain.gain.setTargetAtTime(targetGravel, now, 0.04);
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
