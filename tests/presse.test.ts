import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEPECHES, DEPECHES_PAR_JOUR, PREMIER_NUMERO, bouclage, depechesDuJour, editionDate, editionNumber } from '../src/ui/presse/edition';
import { contrast, hex } from './support/vision';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const styles = readdirSync(new URL('../src/styles/', import.meta.url)).filter((f) => f.endsWith('.css'));
const css = Object.fromEntries(styles.map((f) => [f, read(`src/styles/${f}`)]));
const token = (name: string) => css['tokens.css']!.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`))?.[1]?.toLowerCase();

describe('la une : date et numéro d’édition', () => {
  it('écrit la date en toutes lettres, sans année', () => {
    expect(editionDate(new Date(2026, 10, 28))).toBe('samedi 28 novembre');
    expect(editionDate(new Date(2027, 1, 1))).toBe('lundi 1er février');
    expect(editionDate(new Date(2026, 7, 16))).toBe('dimanche 16 août');
  });
  it('numérote l’édition sur quatre chiffres, un numéro par affaire jouée', () => {
    expect(editionNumber(0)).toBe(`N° ${String(PREMIER_NUMERO).padStart(4, '0')}`);
    expect(editionNumber(3)).toBe('N° 0415');
    expect(editionNumber(12_000)).toBe('N° 12412');
  });
  it('ne casse pas sur un compteur abîmé', () => {
    for (const bad of [-4, Number.NaN, Number.POSITIVE_INFINITY, 2.7]) expect(editionNumber(bad)).toMatch(/^N° \d{4,}$/);
    expect(editionNumber(-4)).toBe(editionNumber(0));
  });
});

describe('la une : fil des dépêches', () => {
  it('sert le même fil toute la journée, sans doublon', () => {
    const matin = depechesDuJour(new Date(2026, 10, 28, 6, 0));
    const soir = depechesDuJour(new Date(2026, 10, 28, 23, 59));
    expect(matin).toEqual(soir);
    expect(matin).toHaveLength(DEPECHES_PAR_JOUR);
    expect(new Set(matin).size).toBe(DEPECHES_PAR_JOUR);
  });
  it('décale le fil d’une dépêche chaque jour et finit par toutes les montrer', () => {
    const j1 = depechesDuJour(new Date(2026, 10, 28));
    const j2 = depechesDuJour(new Date(2026, 10, 29));
    expect(j2.slice(0, -1)).toEqual(j1.slice(1));
    const vues = new Set<string>();
    for (let d = 0; d < DEPECHES.length; d++) for (const l of depechesDuJour(new Date(2026, 0, 1 + d))) vues.add(l);
    expect(vues.size).toBe(DEPECHES.length);
  });
  it('tient sur une ligne de téléscripteur : dépêches courtes, sans point final, avant 1970 compris', () => {
    for (const l of DEPECHES) { expect(l.length).toBeLessThanOrEqual(60); expect(l).not.toMatch(/\.$/); }
    expect(depechesDuJour(new Date(1931, 4, 2))).toHaveLength(DEPECHES_PAR_JOUR);
  });
});

describe('bandeau de l’enquête : filet rouge du bouclage', () => {
  it('suit la part de la nuit écoulée, bornée entre 0 et 1', () => {
    expect(bouclage(0, 400, false)).toBe(0);
    expect(bouclage(100, 400, false)).toBe(0.25);
    expect(bouclage(900, 400, false)).toBe(1);
    expect(bouclage(-5, 400, false)).toBe(0);
  });
  it('reste vide en mode détente ou sans échéance', () => {
    expect(bouclage(200, 400, true)).toBe(0);
    expect(bouclage(200, 0, false)).toBe(0);
  });
});

describe('identité « une de journal et dossier de police »', () => {
  it('porte la palette de la planche : encre, jaune de une, rouge tampon, papier journal', () => {
    expect(token('ink-900')).toBe('#111111');
    expect(token('amber-400')).toBe('#f2c230');
    expect(token('carmine')).toBe('#a51c1c');
    expect(token('paper')).toBe('#e8e2d2');
  });
  it('garde l’encre lisible sur le bandeau jaune, le kraft et le tampon rouge (4,5:1)', () => {
    expect(contrast(hex('#111111'), hex('#f2c230'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(hex(token('kraft-ink')!), hex(token('kraft-2')!))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(hex('#fff4ee'), hex(token('carmine')!))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(hex('#fff4ee'), hex(token('carmine-deep')!))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(hex(token('carmine-deep')!), hex(token('paper-2')!))).toBeGreaterThanOrEqual(4.5);
  });
  it('embarque Rozha One avec sa licence (jeu hors ligne, aucun CDN)', () => {
    for (const f of ['rozha-one-latin-400-normal.woff2', 'rozha-one-latin-ext-400-normal.woff2']) {
      expect(statSync(new URL(`../src/fonts/${f}`, import.meta.url)).size).toBeGreaterThan(8_000);
      expect(css['fonts.css']).toContain(f);
    }
    expect(read('src/fonts/RozhaOne-OFL.txt')).toContain('SIL Open Font License');
    expect(css['tokens.css']).toMatch(/--font-display:\s*'Rozha One'/);
    expect(read('src/main.tsx')).toContain("./styles/fonts.css");
    for (const f of styles) expect(css[f], f).not.toMatch(/url\(\s*['"]?https?:|@import/);
  });
  it('n’a plus les composants communs : pastilles arrondies, affiche plein écran, ancienne police', () => {
    for (const f of styles) {
      expect(css[f], f).not.toMatch(/border-radius:\s*999px/);
      expect(css[f], f).not.toMatch(/Limelight|\.title-shade/);
    }
    expect(read('package.json')).not.toContain('limelight');
    expect(existsSync(new URL('../src/ui/presse/Manchette.tsx', import.meta.url))).toBe(true);
    const titre = read('src/ui/screens/TitleScreen.tsx');
    expect(titre).toContain('<Manchette');
    expect(titre).toContain('<Depeche');
    expect(titre).toContain('Ouvrir le dossier');
  });
  it('coupe le défilement des dépêches en animations réduites', () => {
    expect(css['presse.css']).toMatch(/@media \(prefers-reduced-motion: reduce\) \{ \.depeche-bande \{ animation: none; \} \}/);
    expect(css['presse.css']).toMatch(/\.reduced-motion \.depeche-bande \{ animation: none; \}/);
  });
});
