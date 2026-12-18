'use client';
/*
 * Optional, subtle UI sounds synthesised with Web Audio (no audio files).
 * Off by default; only plays after the visitor turns sound on with the toggle (a user gesture).
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface SoundState {
  on: boolean;
  toggle: () => void;
}
export const useSound = create<SoundState>()(persist((set) => ({ on: false, toggle: () => set((s) => ({ on: !s.on })) }), { name: 'banito-sound' }));

let ctx: AudioContext | null = null;
function ac() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const A = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!A) return null;
    ctx = new A();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

type Kind = 'open' | 'add' | 'section';

export function playSound(kind: Kind) {
  if (!useSound.getState().on) return;
  const c = ac();
  if (!c) return;
  const t = c.currentTime + 0.01;
  const out = c.createGain();
  out.gain.value = 0.18;
  out.connect(c.destination);
  const tone = (f: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 1) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t + start);
    g.gain.setValueAtTime(0.0001, t + start);
    g.gain.exponentialRampToValueAtTime(vol, t + start + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + start + dur);
    o.connect(g);
    g.connect(out);
    o.start(t + start);
    o.stop(t + start + dur + 0.05);
  };
  if (kind === 'open') {
    // soft wooden lid: filtered noise swoosh + low knock
    const len = 0.6;
    const buf = c.createBuffer(1, c.sampleRate * len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
    const n = c.createBufferSource();
    n.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(600, t);
    f.frequency.exponentialRampToValueAtTime(2400, t + len);
    const g = c.createGain();
    g.gain.value = 0.35;
    n.connect(f);
    f.connect(g);
    g.connect(out);
    n.start(t);
    tone(140, 0.02, 0.25, 'sine', 0.6);
  } else if (kind === 'add') {
    tone(880, 0, 0.12, 'sine', 0.7);
    tone(1320, 0.06, 0.18, 'sine', 0.5);
  } else {
    tone(523, 0, 0.3, 'triangle', 0.25);
  }
}
