/**
 * Ultrasonic Inaudible Audio Engine (17.2 kHz - 18.2 kHz)
 * 
 * Generates and detects high-frequency acoustic tokens in real-time.
 * Inaudible to adults in ambient room conditions, passes through mobile mic ADCs,
 * stripped by VoIP audio codecs (WhatsApp/Zoom/Discord),
 * and physically contained within classroom walls.
 */

export interface BroadcasterTelemetry {
  active: boolean;
  suspended: boolean;
  frequencyHz: number;
  outputEnergy: number; // 0 - 100
  state: AudioContextState | 'uninitialized';
}

export class UltrasonicBroadcaster {
  private audioCtx: AudioContext | null = null;
  private carrierOsc: OscillatorNode | null = null;
  private lfoOsc: OscillatorNode | null = null;
  private lfoGain: GainNode | null = null;
  private gainNode: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private active = false;
  private currentFrequency = 17200;
  private telemetryData = new Uint8Array(64);

  /**
   * Starts broadcasting high-energy inaudible ultrasonic acoustic token.
   * Emits a primary carrier with subtle FM warble (±35Hz @ 4Hz) to eliminate
   * standing-wave room nulls and bypass OS anti-howling/noise filters.
   */
  public async startBroadcast(frequencyHz = 17200): Promise<boolean> {
    try {
      this.currentFrequency = frequencyHz;

      // If already broadcasting on this exact frequency and audio is running, preserve it
      if (this.audioCtx && this.audioCtx.state === 'running' && this.carrierOsc && this.active) {
        this.carrierOsc.frequency.setValueAtTime(frequencyHz, this.audioCtx.currentTime);
        return true;
      }

      this.stopBroadcast();

      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) {
        console.warn('[UltrasonicBroadcaster] Web Audio API unsupported.');
        return false;
      }

      this.audioCtx = new AudioContextClass({ latencyHint: 'interactive' });

      // Create primary carrier oscillator
      this.carrierOsc = this.audioCtx.createOscillator();
      this.carrierOsc.type = 'sine';
      this.carrierOsc.frequency.setValueAtTime(frequencyHz, this.audioCtx.currentTime);

      // Create FM warble modulator (±35 Hz deviation at 4 Hz rate)
      // This eliminates spatial standing wave dead-zones where phone mics catch zero volume
      this.lfoOsc = this.audioCtx.createOscillator();
      this.lfoGain = this.audioCtx.createGain();
      this.lfoOsc.type = 'sine';
      this.lfoOsc.frequency.setValueAtTime(4, this.audioCtx.currentTime);
      this.lfoGain.gain.setValueAtTime(35, this.audioCtx.currentTime);
      this.lfoOsc.connect(this.lfoGain);
      this.lfoGain.connect(this.carrierOsc.frequency);

      // Main output gain node - solid, unclipped 88% amplitude
      this.gainNode = this.audioCtx.createGain();
      this.gainNode.gain.setValueAtTime(0.88, this.audioCtx.currentTime);

      // Output analyser for live UI spectrum / soundwave meter
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 128;

      // Connect audio routing graph: carrier -> gain -> analyser -> destination
      this.carrierOsc.connect(this.gainNode);
      this.gainNode.connect(this.analyser);
      this.analyser.connect(this.audioCtx.destination);

      // Start oscillators
      this.carrierOsc.start();
      this.lfoOsc.start();

      // Attempt immediate resume if suspended
      if (this.audioCtx.state === 'suspended') {
        try {
          await this.audioCtx.resume();
        } catch {
          // Normal: requires user interaction per browser autoplay policy
        }
      }

      this.active = this.audioCtx.state === 'running';

      // Attach auto-resume handlers to window for first user touch/click
      if (this.audioCtx.state === 'suspended' && typeof window !== 'undefined') {
        const autoResume = async () => {
          if (this.audioCtx && (this.audioCtx.state as string) === 'suspended') {
            await this.resume().catch(() => {});
          }
        };
        ['click', 'keydown', 'touchstart', 'pointerdown'].forEach((evt) => {
          window.addEventListener(evt, autoResume, { once: true, passive: true });
        });
      }

      return this.active;
    } catch (err) {
      console.warn('[UltrasonicBroadcaster] Failed to start audio broadcast:', err);
      this.active = false;
      return false;
    }
  }

  /**
   * Resumes AudioContext on user interaction and ensures gain is fully open.
   */
  public async resume(): Promise<boolean> {
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      try {
        await this.audioCtx.resume();
        if (this.gainNode && this.audioCtx) {
          this.gainNode.gain.cancelScheduledValues(this.audioCtx.currentTime);
          this.gainNode.gain.setValueAtTime(0.88, this.audioCtx.currentTime);
        }
        this.active = (this.audioCtx.state as AudioContextState) === 'running';
        return this.active;
      } catch (e) {
        console.warn('[UltrasonicBroadcaster] AudioContext resume failed:', e);
        return false;
      }
    }
    return this.isActive();
  }

  /**
   * Returns live telemetry and real-time output signal level for UI display.
   */
  public getTelemetry(): BroadcasterTelemetry {
    let outputEnergy = 0;
    if (this.analyser && this.isActive()) {
      this.analyser.getByteFrequencyData(this.telemetryData);
      let maxVal = 0;
      for (let i = 0; i < this.telemetryData.length; i++) {
        if (this.telemetryData[i] > maxVal) maxVal = this.telemetryData[i];
      }
      outputEnergy = Math.round((maxVal / 255) * 100);
    }

    return {
      active: this.isActive(),
      suspended: this.isSuspended(),
      frequencyHz: this.currentFrequency,
      outputEnergy,
      state: this.audioCtx ? this.audioCtx.state : 'uninitialized',
    };
  }

  /**
   * Checks if audio context is currently suspended waiting for user gesture.
   */
  public isSuspended(): boolean {
    return this.audioCtx ? this.audioCtx.state === 'suspended' : false;
  }

  /**
   * Plays a brief audible confirmation chime (880Hz -> 1320Hz for 0.35s)
   * so teachers can audibly confirm device speaker output and unlock browser audio.
   */
  public async playAudibleTestChirp(): Promise<boolean> {
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return false;

      // Also unpause main broadcaster if suspended
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        this.resume().catch(() => {});
      }

      const ctx = new AudioContextClass();
      if (ctx.state === 'suspended') await ctx.resume();

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.25);

      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.35, ctx.currentTime + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.38);

      setTimeout(() => ctx.close().catch(() => {}), 500);
      return true;
    } catch (err) {
      console.warn('Audible test chirp failed:', err);
      return false;
    }
  }

  /**
   * Stops broadcasting and releases audio graph nodes.
   */
  public stopBroadcast(): void {
    try {
      if (this.carrierOsc) {
        this.carrierOsc.stop();
        this.carrierOsc.disconnect();
        this.carrierOsc = null;
      }
      if (this.lfoOsc) {
        this.lfoOsc.stop();
        this.lfoOsc.disconnect();
        this.lfoOsc = null;
      }
      if (this.lfoGain) {
        this.lfoGain.disconnect();
        this.lfoGain = null;
      }
      if (this.gainNode) {
        this.gainNode.disconnect();
        this.gainNode = null;
      }
      if (this.analyser) {
        this.analyser.disconnect();
        this.analyser = null;
      }
      if (this.audioCtx) {
        this.audioCtx.close().catch(() => {});
        this.audioCtx = null;
      }
    } catch {
      // Ignore cleanup errors
    } finally {
      this.active = false;
    }
  }

  public isActive(): boolean {
    return this.active && this.audioCtx?.state === 'running';
  }
}

export interface AcousticDetectionResult {
  detected: boolean;
  token?: string;
  frequencyHz?: number;
  energy?: number;
  reason?: string;
}

export class UltrasonicReceiver {
  public static readonly BASE_FREQ = 17200;
  public static readonly STEP_HZ = 250;
  public static readonly SLOTS = 5;

  /**
   * Listens on microphone for up to timeoutMs to detect acoustic token.
   * Disables OS noise suppression and echo cancellation for raw frequency capture.
   */
  public static async detectAcousticToken(
    expectedToken?: string,
    timeoutMs = 2200
  ): Promise<AcousticDetectionResult> {
    let stream: MediaStream | null = null;
    let audioCtx: AudioContext | null = null;

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        return { detected: false, reason: 'Audio capture unsupported in browser' };
      }

      // Request raw, uncompressed audio with graceful fallback to standard
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          },
        });
      } catch (micErr) {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }

      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      audioCtx = new AudioContextClass();
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }

      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 4096; // ~11.7 Hz per bin resolution at 48kHz
      source.connect(analyser);

      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);
      const sampleRate = audioCtx.sampleRate;
      const binWidth = sampleRate / analyser.fftSize;

      // Parse expected target frequency if available (e.g. AGY-U2-17700 -> 17700)
      const freqMatch = expectedToken ? expectedToken.match(/-(\d+)$/) : null;
      const targetFreq = freqMatch ? parseInt(freqMatch[1]) : 17200;

      return new Promise<AcousticDetectionResult>((resolve) => {
        const startTime = Date.now();
        let checkInterval: any = null;
        let consecutiveHits = 0;
        let bestTargetFreq = targetFreq;
        let bestEnergy = 0;

        const cleanup = () => {
          if (checkInterval) clearInterval(checkInterval);
          if (stream) {
            stream.getTracks().forEach((track) => {
              track.enabled = false;
              track.stop();
            });
          }
          if (audioCtx && audioCtx.state !== 'closed') {
            audioCtx.close().catch(() => {});
          }
        };

        checkInterval = setInterval(() => {
          analyser.getByteFrequencyData(dataArray);

          // Scan range 16,800 Hz to 18,600 Hz (covers 17,200 to 18,200 Hz band)
          const minBin = Math.floor(16800 / binWidth);
          const maxBin = Math.min(bufferLength - 1, Math.ceil(18600 / binWidth));

          let maxEnergy = 0;
          let peakBin = 0;
          let sumEnergy = 0;
          let binCount = 0;

          for (let bin = minBin; bin <= maxBin; bin++) {
            const val = dataArray[bin];
            sumEnergy += val;
            binCount++;
            if (val > maxEnergy) {
              maxEnergy = val;
              peakBin = bin;
            }
          }

          const avgNoise = binCount > 0 ? sumEnergy / binCount : 0;
          const peakFreq = Math.round(peakBin * binWidth);

          // Check specifically around target frequency bin (with ±300 Hz tolerance for clock jitter)
          const targetBin = Math.round(targetFreq / binWidth);
          const targetTolerance = Math.ceil(300 / binWidth);
          let targetEnergy = 0;
          for (let b = Math.max(0, targetBin - targetTolerance); b <= Math.min(bufferLength - 1, targetBin + targetTolerance); b++) {
            if (dataArray[b] > targetEnergy) {
              targetEnergy = dataArray[b];
            }
          }

          // Responsive detection:
          // 1. Target bin has distinct energy (>= 6/255) and is above local noise floor
          // 2. OR peak energy in band is >= 8 and clearly above noise floor
          const isTargetMatched = targetEnergy >= 6 && targetEnergy >= avgNoise * 1.10;
          const isBandMatched = maxEnergy >= 8 && maxEnergy >= avgNoise * 1.15 && peakFreq >= 16800 && peakFreq <= 18600;

          if (isTargetMatched || isBandMatched) {
            consecutiveHits++;
            bestTargetFreq = isTargetMatched ? targetFreq : peakFreq;
            bestEnergy = Math.max(bestEnergy, isTargetMatched ? targetEnergy : maxEnergy);

            // Require 2 consecutive confirmations (~200ms) for reliable match
            if (consecutiveHits >= 2) {
              cleanup();
              const confirmedFreq = bestTargetFreq;
              const slot = Math.max(0, Math.min(4, Math.round((confirmedFreq - 17200) / 250)));
              const detectedToken = `AGY-U${slot}-${17200 + slot * 250}`;

              resolve({
                detected: true,
                token: detectedToken,
                frequencyHz: confirmedFreq,
                energy: bestEnergy,
              });
              return;
            }
          } else {
            consecutiveHits = Math.max(0, consecutiveHits - 1);
          }

          // Timeout reached
          if (Date.now() - startTime >= timeoutMs) {
            cleanup();
            resolve({
              detected: false,
              energy: maxEnergy,
              reason: 'Acoustic signal timed out (low speaker volume or mic hardware filter)',
            });
          }
        }, 100);
      });
    } catch (err: any) {
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
      if (audioCtx) {
        audioCtx.close().catch(() => {});
      }
      return {
        detected: false,
        reason: err.message || 'Microphone access denied',
      };
    }
  }
}

