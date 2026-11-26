/** Générateur pseudo-aléatoire déterministe (mulberry32) : même graine => même affaire. */
export interface Rng {
  /** Flottant dans [0, 1). */
  next(): number;
  /** Entier dans [min, max] inclus. */
  int(min: number, max: number): number;
  pick<T>(items: readonly T[]): T;
  shuffle<T>(items: readonly T[]): T[];
  chance(p: number): boolean;
  /** Graine dérivée, pour isoler des sous-tirages. */
  fork(label: string): Rng;
}

export function hashString(text: string): number {
  // FNV-1a 32 bits
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function createRng(seed: number): Rng {
  let state = seed >>> 0 || 0x9e3779b9;
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const rng: Rng = {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick: (items) => {
      if (items.length === 0) throw new Error('pick sur une liste vide');
      return items[Math.floor(next() * items.length)] as (typeof items)[number];
    },
    shuffle: (items) => {
      const out = items.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j] as (typeof out)[number], out[i] as (typeof out)[number]];
      }
      return out;
    },
    chance: (p) => next() < p,
    fork: (label) => createRng(hashString(`${seed}:${label}`)),
  };
  return rng;
}

const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

/** Code d'affaire lisible et partageable (ex. « K7Q-2MX »), bijectif sur 30 bits. */
export function seedToCode(seed: number): string {
  let s = seed >>> 0 & 0x3fffffff;
  let out = '';
  for (let i = 0; i < 6; i++) {
    out = ALPHABET[s & 31] + out;
    s >>>= 5;
  }
  return `${out.slice(0, 3)}-${out.slice(3)}`;
}

export function codeToSeed(code: string): number | null {
  const clean = code.toUpperCase().replace(/[^0-9A-Z]/g, '');
  if (clean.length !== 6) return null;
  let s = 0;
  for (const ch of clean) {
    const v = ALPHABET.indexOf(ch);
    if (v < 0) return null;
    s = s * 32 + v;
  }
  return s >>> 0;
}

export function randomSeed(): number {
  const buf = new Uint32Array(1);
  globalThis.crypto.getRandomValues(buf);
  return (buf[0] as number) & 0x3fffffff;
}

/** Graine de l'affaire du jour (identique pour tous les joueurs à une date donnée). */
export function dailySeed(date: Date): number {
  const key = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
  return hashString(`kevnoir-jour-${key}`) & 0x3fffffff;
}
