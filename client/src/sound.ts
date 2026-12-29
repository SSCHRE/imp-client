import { useSyncExternalStore } from 'react';

const storageKey = 'imposter.muted';

export type Cue = 'tap' | 'turn' | 'flip' | 'hide' | 'reveal' | 'win' | 'lose' | 'timeUp';

const notes: Record<Cue, [number, number][]> = {
  tap: [[660, 0.06]],
  turn: [[523, 0.1], [784, 0.16]],
  flip: [[392, 0.07], [587, 0.12]],
  hide: [[587, 0.07], [392, 0.12]],
  reveal: [[330, 0.12], [415, 0.12], [494, 0.2]],
  win: [[523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.25]],
  lose: [[392, 0.15], [330, 0.15], [262, 0.3]],
  timeUp: [[880, 0.12], [880, 0.12], [880, 0.25]],
};

let muted = readMuted();
let context: AudioContext | null = null;
const listeners = new Set<() => void>();

function readMuted() {
  try {
    return localStorage.getItem(storageKey) === '1';
  } catch {
    return false;
  }
}

function audio() {
  if (!context) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
  }
  if (context.state === 'suspended') void context.resume();
  return context;
}

export function play(cue: Cue) {
  if (muted) return;
  const ctx = audio();
  if (!ctx) return;
  let start = ctx.currentTime + 0.01;
  for (const [frequency, length] of notes[cue]) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.12, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + length + 0.02);
    start += length * 0.9;
  }
}

export function setMuted(value: boolean) {
  muted = value;
  try {
    localStorage.setItem(storageKey, value ? '1' : '0');
  } catch {
    muted = value;
  }
  listeners.forEach((listener) => listener());
  if (!value) play('tap');
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useMuted() {
  return useSyncExternalStore(subscribe, () => muted);
}
