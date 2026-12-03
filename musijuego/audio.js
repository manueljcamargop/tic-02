import { NOTE_MAP, RHYTHM_FIGURES, getChordFrequencies } from './theory.js';

class MusicAudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.activeTimers = new Set();
    this.instrument = 'marimba'; // 'marimba' | 'piano' | 'bell'
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = muted;
  }

  setInstrument(inst) {
    this.instrument = inst;
  }

  stopAllScheduled() {
    for (const id of this.activeTimers) {
      clearTimeout(id);
      clearInterval(id);
    }
    this.activeTimers.clear();
  }

  _scheduleCallback(delayMs, fn) {
    const id = setTimeout(() => {
      this.activeTimers.delete(id);
      fn();
    }, Math.max(0, delayMs));
    this.activeTimers.add(id);
    return id;
  }

  playTone(freq, duration = 0.45, startOffset = 0, gainPeak = 0.28, timbre = null) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    const now = ctx.currentTime + startOffset;
    const inst = timbre || this.instrument;

    const masterGain = ctx.createGain();
    masterGain.connect(ctx.destination);

    if (inst === 'bell') {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 2, now);

      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.25, now);
      osc2.connect(g2);
      g2.connect(masterGain);
      osc1.connect(masterGain);

      masterGain.gain.setValueAtTime(0.001, now);
      masterGain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
      masterGain.gain.exponentialRampToValueAtTime(0.001, now + duration + 0.25);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + duration + 0.3);
      osc2.stop(now + duration + 0.3);
    } else if (inst === 'piano') {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'triangle';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 2, now);

      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.18, now);
      osc1.connect(masterGain);
      osc2.connect(g2);
      g2.connect(masterGain);

      masterGain.gain.setValueAtTime(0.001, now);
      masterGain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
      masterGain.gain.exponentialRampToValueAtTime(gainPeak * 0.45, now + duration * 0.4);
      masterGain.gain.exponentialRampToValueAtTime(0.001, now + duration + 0.15);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + duration + 0.2);
      osc2.stop(now + duration + 0.2);
    } else {
      // Marimba (default, super pleasant and clear for kids 8-11)
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 4, now);

      const harmonicGain = ctx.createGain();
      harmonicGain.gain.setValueAtTime(0.14, now);
      harmonicGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

      osc1.connect(masterGain);
      osc2.connect(harmonicGain);
      harmonicGain.connect(masterGain);

      masterGain.gain.setValueAtTime(0.001, now);
      masterGain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.01);
      masterGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + duration + 0.05);
      osc2.stop(now + duration + 0.05);
    }
  }

  playNote(noteId, duration = 0.45, startOffset = 0) {
    const note = NOTE_MAP[noteId];
    if (!note) return;
    this.playTone(note.freq, duration, startOffset);
  }

  playDrum(type, startOffset = 0) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    const now = ctx.currentTime + startOffset;

    if (type === 'kick') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.13);
      gain.gain.setValueAtTime(0.65, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.26);

      // Subtle beater click so the kick cuts through laptop speakers
      const click = ctx.createOscillator();
      const clickGain = ctx.createGain();
      click.type = 'triangle';
      click.frequency.setValueAtTime(280, now);
      click.frequency.exponentialRampToValueAtTime(85, now + 0.035);
      clickGain.gain.setValueAtTime(0.28, now);
      clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      click.connect(clickGain);
      clickGain.connect(ctx.destination);
      click.start(now);
      click.stop(now + 0.045);
    } else if (type === 'shhh') {
      // Soft vocal-like "shshshshs" breathy noise for musical rests (silencios)
      const dur = 0.38;
      const bufferSize = Math.floor(ctx.sampleRate * dur);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.setValueAtTime(2400, now);
      bandpass.Q.setValueAtTime(1.8, now);

      const highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.setValueAtTime(1100, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.26, now + 0.045);
      gain.gain.setValueAtTime(0.24, now + 0.16);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      noise.connect(bandpass);
      bandpass.connect(highpass);
      highpass.connect(gain);
      gain.connect(ctx.destination);
      noise.start(now);
      noise.stop(now + dur + 0.02);
    } else if (type === 'snare') {
      // Filtered noise + short tone snap
      const bufferSize = Math.floor(ctx.sampleRate * 0.14);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(900, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noise.start(now);

      const snap = ctx.createOscillator();
      const snapGain = ctx.createGain();
      snap.type = 'triangle';
      snap.frequency.setValueAtTime(210, now);
      snap.frequency.exponentialRampToValueAtTime(95, now + 0.08);
      snapGain.gain.setValueAtTime(0.24, now);
      snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      snap.connect(snapGain);
      snapGain.connect(ctx.destination);
      snap.start(now);
      snap.stop(now + 0.1);
    } else if (type === 'hihat') {
      // Crisp clave / woodblock / hihat hybrid
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1180, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.05);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.08);
    } else if (type === 'metronome_accent') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1250, now);
      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.07);
    } else {
      // metronome normal
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(860, now);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.06);
    }
  }

  playMelody(noteIds, bpm = 100, onNoteStep = null, onDone = null) {
    this.stopAllScheduled();
    if (!noteIds || !noteIds.length) {
      if (onDone) onDone();
      return;
    }
    const beatSec = 60 / bpm;
    noteIds.forEach((noteId, idx) => {
      const offsetSec = idx * beatSec * 0.85;
      if (noteId && noteId !== 'REST') {
        this.playNote(noteId, Math.min(0.65, beatSec * 0.75), offsetSec);
      }
      if (onNoteStep) {
        this._scheduleCallback(offsetSec * 1000, () => onNoteStep(idx, noteId));
      }
    });
    const totalMs = noteIds.length * beatSec * 0.85 * 1000 + 250;
    this._scheduleCallback(totalMs, () => {
      if (onNoteStep) onNoteStep(-1, null);
      if (onDone) onDone();
    });
  }

  playChord(noteIds, mode = 'block', rootId = null) {
    const freqs = getChordFrequencies(noteIds, rootId);
    if (!freqs.length) return;

    if (mode === 'arpeggio') {
      freqs.forEach((f, idx) => {
        this.playTone(f, 0.75, idx * 0.19, 0.24);
      });
    } else if (mode === 'both') {
      freqs.forEach((f, idx) => {
        this.playTone(f, 0.55, idx * 0.16, 0.22);
      });
      freqs.forEach((f) => {
        this.playTone(f, 0.95, freqs.length * 0.16 + 0.18, 0.18);
      });
    } else {
      freqs.forEach((f) => {
        this.playTone(f, 1.0, 0, 0.18);
      });
    }
  }

  playRhythmFigures(figures, bpm = 95, onBeat = null, onDone = null, withCountIn = false) {
    this.stopAllScheduled();
    const beatSec = 60 / bpm;
    let cursorBeats = 0;

    if (withCountIn) {
      for (let c = 0; c < 4; c++) {
        const t = c * beatSec;
        this.playDrum('kick', t);
        if (onBeat) {
          this._scheduleCallback(t * 1000, () => onBeat(-1 - c, true));
        }
      }
      cursorBeats = 4;
    }

    figures.forEach((figId, idx) => {
      const fig = RHYTHM_FIGURES[figId] || RHYTHM_FIGURES.quarter;
      const startSec = cursorBeats * beatSec;

      if (onBeat) {
        this._scheduleCallback(startSec * 1000, () => onBeat(idx, false));
      }

      if (fig.id === 'quarter') {
        this.playDrum('kick', startSec);
      } else if (fig.id === 'eighth_pair') {
        this.playDrum('kick', startSec);
        this.playDrum('hihat', startSec + beatSec * 0.5);
      } else if (fig.id === 'half') {
        this.playDrum('kick', startSec);
        this.playTone(130.81, Math.min(1.1, beatSec * 1.5), startSec, 0.2, 'marimba');
      } else {
        // rest: soft "shshshshs" sound so kids recognize the silent beat
        this.playDrum('shhh', startSec);
      }

      cursorBeats += fig.beats;
    });

    const totalMs = cursorBeats * beatSec * 1000 + 200;
    this._scheduleCallback(totalMs, () => {
      if (onBeat) onBeat(-99, false);
      if (onDone) onDone();
    });
  }

  playSequencerPattern(tracks, steps = 8, bpm = 100, loop = false, onStep = null, onDone = null) {
    this.stopAllScheduled();
    const stepSec = (60 / bpm) / 2; // 8th-note steps

    const scheduleCycle = (cycleDelaySec = 0) => {
      for (let s = 0; s < steps; s++) {
        const t = cycleDelaySec + s * stepSec;
        if (tracks.kick?.[s]) this.playDrum('kick', t);
        if (tracks.snare?.[s]) this.playDrum('snare', t);
        if (tracks.hihat?.[s]) this.playDrum('hihat', t);
        if (onStep) {
          this._scheduleCallback(t * 1000, () => onStep(s));
        }
      }
    };

    scheduleCycle(0);

    if (loop) {
      const cycleMs = steps * stepSec * 1000;
      const intervalId = setInterval(() => {
        scheduleCycle(0);
      }, cycleMs);
      this.activeTimers.add(intervalId);
    } else {
      const totalMs = steps * stepSec * 1000 + 180;
      this._scheduleCallback(totalMs, () => {
        if (onStep) onStep(-1);
        if (onDone) onDone();
      });
    }
  }

  playSuccess() {
    this.playTone(523.25, 0.16, 0, 0.22, 'bell');
    this.playTone(659.25, 0.18, 0.09, 0.22, 'bell');
    this.playTone(783.99, 0.32, 0.18, 0.24, 'bell');
  }

  playCombo() {
    this.playTone(587.33, 0.14, 0, 0.2, 'bell');
    this.playTone(783.99, 0.16, 0.07, 0.22, 'bell');
    this.playTone(1046.5, 0.35, 0.14, 0.24, 'bell');
  }

  playError() {
    this.playTone(220, 0.18, 0, 0.2, 'piano');
    this.playTone(185, 0.28, 0.13, 0.18, 'piano');
  }

  playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      this.playTone(f, i === 3 ? 0.65 : 0.2, i * 0.12, 0.24, 'bell');
    });
  }
}

export const audio = new MusicAudioEngine();
