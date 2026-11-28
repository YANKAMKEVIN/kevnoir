import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Garde-fou d'architecture : aucun fichier-dieu dans src/ (plafond de 400 lignes). */
const MAX_LINES = 400;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx|css)$/.test(name) ? [p] : [];
  });
}

describe('taille des fichiers source', () => {
  it(`aucun fichier de src/ ne dépasse ${MAX_LINES} lignes`, () => {
    const big = files('src')
      .map((f) => ({ f, n: readFileSync(f, 'utf8').split('\n').length }))
      .filter((x) => x.n > MAX_LINES);
    expect(big).toEqual([]);
  });
});
