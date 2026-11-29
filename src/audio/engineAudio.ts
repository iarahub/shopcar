/**
 * Procedural Real-Time Automotive Sound Synthesizer (Web Audio API)
 * Models the Chevrolet Onix 2024 1.0 Turbo Flex 3-cylinder firing cadence,
 * starter motor cranking, turbo spool + blow-off valve, dual-tone horn,
 * turn-signal relay, hood latch, gearshift detent, and cabin NVH isolation.
 */

class OnixAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private cabinFilter: BiquadFilterNode | null = null;

  // Engine synth nodes
  private engineGain: GainNode | null = null;
  private oscFire1: OscillatorNode | null = null;
  private oscSub: OscillatorNode | null = null;
  private oscHarm2: OscillatorNode | null = null;
  private oscHarm3: OscillatorNode | null = null;
  private engineCombustionShaper: WaveShaperNode | null = null;
  private engineLowpass: BiquadFilterNode | null = null;
  private exhaustResonator: BiquadFilterNode | null = null;

  // Intake / induction noise
  private intakeSource: AudioBufferSourceNode | null = null;
  private intakeFilter: BiquadFilterNode | null = null;
  private intakeGain: GainNode | null = null;

  // Turbocharger spool whistle
  private turboOsc: OscillatorNode | null = null;
  private turboNoiseSource: AudioBufferSourceNode | null = null;
  private turboNoiseFilter: BiquadFilterNode | null = null;
  private turboGain: GainNode | null = null;

  // Horn nodes
  private hornOsc1: OscillatorNode | null = null;
  private hornOsc2: OscillatorNode | null = null;
  private hornGain: GainNode | null = null;

  private noiseBuffer: AudioBuffer | null = null;
  private isEngineGraphActive = false;
  private isMuted = false;
  private isCabinIsolated = false;
  private prevBoostBar = 0;
  private prevRpm = 0;
  private lastBovTime = 0;
  private lastBurbleTime = 0;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.cabinFilter = this.ctx.createBiquadFilter();
      this.cabinFilter.type = 'lowpass';
      this.cabinFilter.frequency.value = 18000;
      this.cabinFilter.Q.value = 0.6;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.isMuted ? 0 : 0.72;

      this.cabinFilter.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.noiseBuffer = this.createPinkNoiseBuffer(this.ctx, 3.0);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    return this.ctx;
  }

  private createPinkNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0,
      b1 = 0,
      b2 = 0,
      b3 = 0,
      b4 = 0,
      b5 = 0,
      b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  private createCombustionCurve(amount = 24): Float32Array<ArrayBuffer> {
    const samples = 1024;
    const buffer = new ArrayBuffer(samples * 4);
    const curve = new Float32Array(buffer);
    const deg = Math.PI / 180;
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      // Asymmetric warm combustion saturation
      curve[i] =
        ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x)) +
        0.08 * Math.sin(x * Math.PI);
    }
    return curve;
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.04);
    }
  }

  public setCabinIsolation(isolated: boolean) {
    this.isCabinIsolated = isolated;
    if (this.ctx && this.cabinFilter) {
      const now = this.ctx.currentTime;
      // Inside cabin: laminated glass & firewall attenuate >460 Hz sharply
      this.cabinFilter.frequency.setTargetAtTime(isolated ? 460 : 18000, now, 0.12);
    }
  }

  private startContinuousEngineGraph() {
    const ctx = this.ensureContext();
    if (this.isEngineGraphActive || !this.cabinFilter || !this.noiseBuffer) return;

    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0.001;

    this.engineCombustionShaper = ctx.createWaveShaper();
    this.engineCombustionShaper.curve = this.createCombustionCurve(18);
    this.engineCombustionShaper.oversample = '2x';

    this.engineLowpass = ctx.createBiquadFilter();
    this.engineLowpass.type = 'lowpass';
    this.engineLowpass.frequency.value = 210;
    this.engineLowpass.Q.value = 2.2;

    this.exhaustResonator = ctx.createBiquadFilter();
    this.exhaustResonator.type = 'peaking';
    this.exhaustResonator.frequency.value = 92;
    this.exhaustResonator.Q.value = 2.5;
    this.exhaustResonator.gain.value = 7.5;

    // 3-cylinder firing oscillators
    this.oscFire1 = ctx.createOscillator();
    this.oscFire1.type = 'sawtooth';
    this.oscFire1.frequency.value = 21.25;

    this.oscSub = ctx.createOscillator();
    this.oscSub.type = 'triangle';
    this.oscSub.frequency.value = 10.6;

    this.oscHarm2 = ctx.createOscillator();
    this.oscHarm2.type = 'sawtooth';
    this.oscHarm2.frequency.value = 42.5;

    this.oscHarm3 = ctx.createOscillator();
    this.oscHarm3.type = 'square';
    this.oscHarm3.frequency.value = 63.75;

    const g1 = ctx.createGain();
    g1.gain.value = 0.55;
    const gSub = ctx.createGain();
    gSub.gain.value = 0.65;
    const g2 = ctx.createGain();
    g2.gain.value = 0.28;
    const g3 = ctx.createGain();
    g3.gain.value = 0.11;

    this.oscFire1.connect(g1);
    this.oscSub.connect(gSub);
    this.oscHarm2.connect(g2);
    this.oscHarm3.connect(g3);

    g1.connect(this.engineCombustionShaper);
    gSub.connect(this.engineCombustionShaper);
    g2.connect(this.engineCombustionShaper);
    g3.connect(this.engineCombustionShaper);

    this.engineCombustionShaper.connect(this.engineLowpass);
    this.engineLowpass.connect(this.exhaustResonator);
    this.exhaustResonator.connect(this.engineGain);

    // Intake air induction noise
    this.intakeSource = ctx.createBufferSource();
    this.intakeSource.buffer = this.noiseBuffer;
    this.intakeSource.loop = true;

    this.intakeFilter = ctx.createBiquadFilter();
    this.intakeFilter.type = 'bandpass';
    this.intakeFilter.frequency.value = 340;
    this.intakeFilter.Q.value = 1.4;

    this.intakeGain = ctx.createGain();
    this.intakeGain.gain.value = 0.06;

    this.intakeSource.connect(this.intakeFilter);
    this.intakeFilter.connect(this.intakeGain);
    this.intakeGain.connect(this.engineGain);

    // Turbocharger spool whistle
    this.turboOsc = ctx.createOscillator();
    this.turboOsc.type = 'sine';
    this.turboOsc.frequency.value = 2100;

    this.turboNoiseSource = ctx.createBufferSource();
    this.turboNoiseSource.buffer = this.noiseBuffer;
    this.turboNoiseSource.loop = true;

    this.turboNoiseFilter = ctx.createBiquadFilter();
    this.turboNoiseFilter.type = 'bandpass';
    this.turboNoiseFilter.frequency.value = 2800;
    this.turboNoiseFilter.Q.value = 6.0;

    this.turboGain = ctx.createGain();
    this.turboGain.gain.value = 0.0;

    const turboOscGain = ctx.createGain();
    turboOscGain.gain.value = 0.25;
    this.turboOsc.connect(turboOscGain);
    turboOscGain.connect(this.turboGain);
    this.turboNoiseSource.connect(this.turboNoiseFilter);
    this.turboNoiseFilter.connect(this.turboGain);
    this.turboGain.connect(this.cabinFilter);

    this.engineGain.connect(this.cabinFilter);

    const now = ctx.currentTime;
    this.oscFire1.start(now);
    this.oscSub.start(now);
    this.oscHarm2.start(now);
    this.oscHarm3.start(now);
    this.intakeSource.start(now);
    this.turboOsc.start(now);
    this.turboNoiseSource.start(now);

    this.isEngineGraphActive = true;
    this.setCabinIsolation(this.isCabinIsolated);
  }

  public stopEngineSound() {
    if (!this.ctx || !this.isEngineGraphActive) return;
    const now = this.ctx.currentTime;

    // Key-off sputter drop
    if (this.engineGain && this.oscFire1) {
      this.oscFire1.frequency.setTargetAtTime(10, now, 0.14);
      this.engineGain.gain.setTargetAtTime(0.0001, now, 0.12);
    }
    if (this.turboGain) {
      this.turboGain.gain.setTargetAtTime(0.0001, now, 0.08);
    }

    const stopRefs = [
      this.oscFire1,
      this.oscSub,
      this.oscHarm2,
      this.oscHarm3,
      this.intakeSource,
      this.turboOsc,
      this.turboNoiseSource,
    ];
    this.isEngineGraphActive = false;

    window.setTimeout(() => {
      stopRefs.forEach((node) => {
        try {
          node?.stop();
          node?.disconnect();
        } catch {
          // ignore already stopped
        }
      });
      this.engineGain?.disconnect();
      this.turboGain?.disconnect();
    }, 260);
  }

  /**
   * Plays realistic starter motor cranking + ignition catch sound sequence (~1.2s)
   */
  public playStarterCrank(onCatch?: () => void) {
    const ctx = this.ensureContext();
    if (!this.cabinFilter || !this.noiseBuffer) return;

    const now = ctx.currentTime;

    // 1. Starter solenoid metallic clack
    const clackSrc = ctx.createBufferSource();
    clackSrc.buffer = this.noiseBuffer;
    const clackFilter = ctx.createBiquadFilter();
    clackFilter.type = 'bandpass';
    clackFilter.frequency.value = 1650;
    clackFilter.Q.value = 2.5;
    const clackGain = ctx.createGain();
    clackGain.gain.setValueAtTime(0.55, now);
    clackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    clackSrc.connect(clackFilter);
    clackFilter.connect(clackGain);
    clackGain.connect(this.cabinFilter);
    clackSrc.start(now);
    clackSrc.stop(now + 0.055);

    // 2. Starter electric gear-reduction whine (195 Hz + 390 Hz)
    const starterMotorOsc = ctx.createOscillator();
    starterMotorOsc.type = 'sawtooth';
    starterMotorOsc.frequency.setValueAtTime(165, now + 0.03);
    starterMotorOsc.frequency.linearRampToValueAtTime(215, now + 0.92);
    starterMotorOsc.frequency.linearRampToValueAtTime(290, now + 1.1);

    const starterLfo = ctx.createOscillator();
    starterLfo.type = 'sine';
    starterLfo.frequency.value = 4.6; // ~275 RPM cranking compression cadence

    const starterLfoGain = ctx.createGain();
    starterLfoGain.gain.value = 32;
    starterLfo.connect(starterLfoGain);
    starterLfoGain.connect(starterMotorOsc.frequency);

    const starterFilter = ctx.createBiquadFilter();
    starterFilter.type = 'bandpass';
    starterFilter.frequency.value = 420;
    starterFilter.Q.value = 1.6;

    const starterEnv = ctx.createGain();
    starterEnv.gain.setValueAtTime(0.001, now);
    starterEnv.gain.linearRampToValueAtTime(0.24, now + 0.06);
    starterEnv.gain.setValueAtTime(0.24, now + 0.88);
    starterEnv.gain.exponentialRampToValueAtTime(0.001, now + 1.15);

    starterMotorOsc.connect(starterFilter);
    starterFilter.connect(starterEnv);
    starterEnv.connect(this.cabinFilter);

    starterMotorOsc.start(now + 0.02);
    starterLfo.start(now + 0.02);
    starterMotorOsc.stop(now + 1.18);
    starterLfo.stop(now + 1.18);

    // 3. Compression chug bursts (4 compression strokes before catching)
    const chugTimes = [0.1, 0.31, 0.52, 0.74];
    chugTimes.forEach((offset) => {
      const chug = ctx.createBufferSource();
      chug.buffer = this.noiseBuffer!;
      const cf = ctx.createBiquadFilter();
      cf.type = 'lowpass';
      cf.frequency.value = 260;
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.01, now + offset);
      cg.gain.linearRampToValueAtTime(0.32, now + offset + 0.05);
      cg.gain.exponentialRampToValueAtTime(0.01, now + offset + 0.16);
      chug.connect(cf);
      cf.connect(cg);
      cg.connect(this.cabinFilter!);
      chug.start(now + offset);
      chug.stop(now + offset + 0.18);
    });

    // 4. Ignition catch flare at ~0.92s
    window.setTimeout(() => {
      this.startContinuousEngineGraph();
      this.updateEngineParams(2150, 0.35, 0.25, false);
      onCatch?.();
    }, 920);
  }

  /**
   * Continuously updates engine RPM, throttle load, turbo boost, and triggers BOV/burble
   */
  public updateEngineParams(
    rpm: number,
    throttle: number,
    boostBar: number,
    hoodOpen: boolean,
  ) {
    if (!this.ctx || !this.isEngineGraphActive) return;
    if (!this.oscFire1 || !this.oscSub || !this.oscHarm2 || !this.oscHarm3) return;
    if (!this.engineLowpass || !this.engineGain || !this.intakeFilter || !this.intakeGain) return;
    if (!this.turboOsc || !this.turboNoiseFilter || !this.turboGain) return;

    const now = this.ctx.currentTime;
    // 3-cylinder 4-stroke firing frequency = (RPM / 60) * 1.5
    const clampedRpm = Math.max(550, Math.min(6800, rpm));
    const firingFreq = (clampedRpm / 60) * 1.5;

    this.oscFire1.frequency.setTargetAtTime(firingFreq, now, 0.03);
    this.oscSub.frequency.setTargetAtTime(firingFreq * 0.5, now, 0.03);
    this.oscHarm2.frequency.setTargetAtTime(firingFreq * 2.0, now, 0.03);
    this.oscHarm3.frequency.setTargetAtTime(firingFreq * 3.0, now, 0.03);

    // Filter opens with RPM and throttle load
    const rpmNorm = (clampedRpm - 800) / 5700;
    const cutoff = 165 + rpmNorm * 1350 + throttle * 480;
    this.engineLowpass.frequency.setTargetAtTime(cutoff, now, 0.04);

    // Hood open adds extra top-end valvetrain & intake presence
    const hoodFactor = hoodOpen ? 1.24 : 1.0;
    const baseVolume = (0.19 + rpmNorm * 0.18 + throttle * 0.11) * hoodFactor;
    this.engineGain.gain.setTargetAtTime(baseVolume, now, 0.04);

    // Intake air roar
    this.intakeFilter.frequency.setTargetAtTime(280 + rpmNorm * 1150, now, 0.04);
    this.intakeGain.gain.setTargetAtTime(
      (0.05 + throttle * 0.16 + rpmNorm * 0.1) * hoodFactor,
      now,
      0.04,
    );

    // Turbo spool whine
    const turboFreq = 1850 + boostBar * 2900 + rpmNorm * 650;
    this.turboOsc.frequency.setTargetAtTime(turboFreq, now, 0.05);
    this.turboNoiseFilter.frequency.setTargetAtTime(turboFreq * 1.12, now, 0.05);
    const turboVol = Math.max(0, boostBar - 0.12) * 0.095 * (hoodOpen ? 1.45 : 1.0);
    this.turboGain.gain.setTargetAtTime(turboVol, now, 0.05);

    // Blow-off valve flutter when lifting throttle from boost
    if (
      this.prevBoostBar > 0.45 &&
      throttle < 0.08 &&
      now - this.lastBovTime > 0.65
    ) {
      this.playBlowOffValve(this.prevBoostBar);
      this.lastBovTime = now;
    }

    // Subtle exhaust overrun burble when dropping from high RPM
    if (
      this.prevRpm > 4300 &&
      clampedRpm < this.prevRpm - 120 &&
      throttle < 0.05 &&
      now - this.lastBurbleTime > 0.45
    ) {
      this.playExhaustBurble();
      this.lastBurbleTime = now;
    }

    this.prevBoostBar = boostBar;
    this.prevRpm = clampedRpm;
  }

  public playBlowOffValve(intensity = 0.7) {
    const ctx = this.ensureContext();
    if (!this.cabinFilter || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const pulses = [0, 0.065, 0.135];
    pulses.forEach((offset, idx) => {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer!;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(3400 - idx * 450, now + offset);
      filter.Q.value = 3.2;

      const gain = ctx.createGain();
      const peak = 0.14 * intensity * Math.pow(0.55, idx);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(peak, now + offset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.09);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.cabinFilter!);
      src.start(now + offset);
      src.stop(now + offset + 0.1);
    });
  }

  private playExhaustBurble() {
    const ctx = this.ensureContext();
    if (!this.cabinFilter || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 240;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.cabinFilter);
    src.start(now);
    src.stop(now + 0.09);
  }

  /**
   * Dual-tone Chevrolet Fiamm-style automotive horn (410 Hz + 515 Hz)
   */
  public startHorn() {
    const ctx = this.ensureContext();
    if (!this.cabinFilter || this.hornOsc1) return;
    const now = ctx.currentTime;

    this.hornOsc1 = ctx.createOscillator();
    this.hornOsc2 = ctx.createOscillator();
    this.hornOsc1.type = 'sawtooth';
    this.hornOsc2.type = 'sawtooth';
    this.hornOsc1.frequency.value = 410;
    this.hornOsc2.frequency.value = 515;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 920;
    filter.Q.value = 1.3;

    this.hornGain = ctx.createGain();
    this.hornGain.gain.setValueAtTime(0.001, now);
    this.hornGain.gain.linearRampToValueAtTime(0.26, now + 0.02);

    this.hornOsc1.connect(filter);
    this.hornOsc2.connect(filter);
    filter.connect(this.hornGain);
    this.hornGain.connect(this.cabinFilter);

    this.hornOsc1.start(now);
    this.hornOsc2.start(now);
  }

  public stopHorn() {
    if (!this.ctx || !this.hornGain || !this.hornOsc1 || !this.hornOsc2) return;
    const now = this.ctx.currentTime;
    const osc1 = this.hornOsc1;
    const osc2 = this.hornOsc2;
    const gain = this.hornGain;
    this.hornOsc1 = null;
    this.hornOsc2 = null;
    this.hornGain = null;

    gain.gain.setTargetAtTime(0.0001, now, 0.025);
    window.setTimeout(() => {
      try {
        osc1.stop();
        osc2.stop();
        osc1.disconnect();
        osc2.disconnect();
        gain.disconnect();
      } catch {
        // ignore
      }
    }, 90);
  }

  /**
   * Crisp automotive turn-signal relay click-clack
   */
  public playTurnSignalTick(isOnPhase: boolean) {
    const ctx = this.ensureContext();
    if (!this.masterGain) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isOnPhase ? 1280 : 940, now);
    osc.frequency.exponentialRampToValueAtTime(isOnPhase ? 380 : 280, now + 0.018);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(isOnPhase ? 0.16 : 0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.022);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.028);
  }

  public playHoodLatch(opening: boolean) {
    const ctx = this.ensureContext();
    if (!this.masterGain || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Mechanical latch click
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(opening ? 320 : 190, now);
    osc.frequency.exponentialRampToValueAtTime(opening ? 120 : 75, now + 0.06);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);

    // Subtle gas-strut swoosh
    const strut = ctx.createBufferSource();
    strut.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(opening ? 650 : 420, now);
    f.Q.value = 1.8;
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.001, now + 0.04);
    sg.gain.linearRampToValueAtTime(0.055, now + 0.14);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    strut.connect(f);
    f.connect(sg);
    sg.connect(this.masterGain);
    strut.start(now + 0.03);
    strut.stop(now + 0.45);
  }

  public playGearShift() {
    const ctx = this.ensureContext();
    if (!this.masterGain) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(85, now + 0.055);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playMechanicalAssemble(expanding: boolean) {
    const ctx = this.ensureContext();
    if (!this.masterGain) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(expanding ? 180 : 340, now);
    osc.frequency.exponentialRampToValueAtTime(expanding ? 340 : 140, now + 0.18);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.22);
  }
}

export const onixAudio = new OnixAudioEngine();
