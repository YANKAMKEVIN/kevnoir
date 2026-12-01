import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { type Deficiency, contrast, deltaE, hex, simulate } from './support/vision';

const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');
const token = (name: string) => {
  const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`jeton introuvable : ${name}`);
  return hex(m[1]!);
};

describe('palette : lisibilité', () => {
  it('les textes sur la nuit tiennent 4,5:1', () => {
    for (const bg of ['ink-950', 'ink-900', 'ink-800'] as const) {
      for (const fg of ['text', 'text-dim', 'text-faint', 'amber-300', 'amber-400'] as const) {
        expect(contrast(token(fg), token(bg)), `${fg} sur ${bg}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
  it('les textes sur le papier tiennent 4,5:1 (brun sur crème, jamais noir sur blanc)', () => {
    for (const bg of ['paper', 'paper-2'] as const) {
      for (const fg of ['paper-ink', 'paper-muted', 'carmine-deep'] as const) {
        expect(contrast(token(fg), token(bg)), `${fg} sur ${bg}`).toBeGreaterThanOrEqual(4.5);
      }
    }
    expect(css).not.toMatch(/--paper:\s*#fff(fff)?\b/i);
    expect(css).not.toMatch(/--paper-ink:\s*#000(000)?\b/i);
  });
});

describe('palette : daltonisme', () => {
  it('« bon » et « mauvais » restent distincts dans chaque simulation (ΔE ≥ 10)', () => {
    for (const d of ['protanopie', 'deutéranopie', 'tritanopie'] as Deficiency[]) {
      expect(deltaE(simulate(token('good'), d), simulate(token('bad'), d)), d).toBeGreaterThanOrEqual(10);
      expect(deltaE(simulate(token('amber-400'), d), simulate(token('carmine'), d)), `ambre / carmin en ${d}`).toBeGreaterThanOrEqual(10);
    }
  });
  it('le verdict ne repose jamais sur la couleur seule : ✓ et ✗ accompagnent l’arme et le mobile', () => {
    const verdict = readFileSync(new URL('../src/ui/screens/VerdictScreen.tsx', import.meta.url), 'utf8');
    expect(verdict).toContain("'✓' : '✗'");
    expect(verdict).toContain("score.rank === 'X' ? '✗'");
  });
});
