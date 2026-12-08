/**
 * audio.js — Procedural Web Audio API sound effects for PLATFORM PAINTER
 */
(function (global) {
  'use strict';

  class SoundManager {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      this.volume = 0.7;
    }

    ensureContext() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    setEnabled(val) {
      this.enabled = Boolean(val);
    }

    setVolume(val) {
      this.volume = Math.max(0, Math.min(1, Number(val)));
    }

    playTone({ type = 'sine', freqStart = 440, freqEnd = 440, duration = 0.12, gainPeak = 0.25, delay = 0 }) {
      const ctx = this.ensureContext();
      if (!ctx || this.volume <= 0) return;

      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
      }

      const peak = gainPeak * this.volume;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playJump() {
      this.playTone({ type: 'triangle', freqStart: 240, freqEnd: 560, duration: 0.14, gainPeak: 0.22 });
    }

    playLand() {
      this.playTone({ type: 'sine', freqStart: 150, freqEnd: 75, duration: 0.07, gainPeak: 0.14 });
    }

    playPaint() {
      this.playTone({ type: 'sine', freqStart: 360, freqEnd: 740, duration: 0.11, gainPeak: 0.22 });
      this.playTone({ type: 'triangle', freqStart: 620, freqEnd: 920, duration: 0.09, gainPeak: 0.14, delay: 0.04 });
    }

    playInvalid() {
      this.playTone({ type: 'sawtooth', freqStart: 170, freqEnd: 115, duration: 0.14, gainPeak: 0.15 });
    }

    playInkRefill() {
      this.playTone({ type: 'sine', freqStart: 420, freqEnd: 660, duration: 0.1, gainPeak: 0.2 });
      this.playTone({ type: 'sine', freqStart: 660, freqEnd: 980, duration: 0.14, gainPeak: 0.2, delay: 0.07 });
    }

    playDrop() {
      this.playTone({ type: 'triangle', freqStart: 680, freqEnd: 1050, duration: 0.11, gainPeak: 0.18 });
    }

    playStar() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        this.playTone({ type: 'triangle', freqStart: f, freqEnd: f * 1.03, duration: 0.14, gainPeak: 0.18, delay: idx * 0.055 });
      });
    }

    playWarning() {
      this.playTone({ type: 'square', freqStart: 480, freqEnd: 460, duration: 0.06, gainPeak: 0.07 });
    }

    playDeath() {
      this.playTone({ type: 'sawtooth', freqStart: 340, freqEnd: 95, duration: 0.34, gainPeak: 0.24 });
      this.playTone({ type: 'triangle', freqStart: 220, freqEnd: 70, duration: 0.38, gainPeak: 0.2, delay: 0.06 });
    }

    playVictory() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        this.playTone({ type: 'triangle', freqStart: f, freqEnd: f, duration: 0.2, gainPeak: 0.22, delay: idx * 0.09 });
      });
    }

    playMasterpiece() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.5];
      notes.forEach((f, idx) => {
        this.playTone({ type: 'triangle', freqStart: f, freqEnd: f, duration: 0.24, gainPeak: 0.24, delay: idx * 0.1 });
      });
    }
  }

  global.PlatformPainterAudio = new SoundManager();
})(window);
