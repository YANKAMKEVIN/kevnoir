import { describe, expect, it } from 'vitest';
import { capitalize, fill, formatHour, formatMinute } from '../src/core/text';

describe('text', () => {
  it('remplace les noms complets et courts', () => {
    expect(fill('{s} / {s.short}', { s: 'delorme' })).toBe('Margaux Delorme / Delorme');
  });
  it('accorde selon le genre', () => {
    expect(fill('[s:arrivé|arrivée]', { s: 'delorme' })).toBe('arrivée');
    expect(fill('[s:arrivé|arrivée]', { s: 'vasseur' })).toBe('arrivé');
    expect(fill('[v:il|elle] et [s:il|elle]', { s: 'vasseur', v: 'marchal' })).toBe('elle et il');
  });
  it('élide « de » et « que » devant une voyelle ou un h', () => {
    expect(fill('Le carnet de {v}', { v: 'marchal' })).toBe('Le carnet d’Odette Marchal');
    expect(fill('On dit que {v} ment', { v: 'saintaubin' })).toBe('On dit qu’Hélène de Saint-Aubin ment');
    expect(fill('Le carnet de {v}', { v: 'vasseur' })).toBe('Le carnet de Augustin Vasseur'.replace('de A', 'd’A'));
    expect(fill('Le carnet de {v}', { v: 'cazal' })).toBe('Le carnet de Victor Cazal');
  });
  it('laisse les variables inconnues intactes', () => {
    expect(fill('{x}', {})).toBe('{x}');
  });
  it('formate les heures de la nuit', () => {
    expect(formatHour(22.5)).toBe('22 h 30');
    expect(formatHour(25)).toBe('1 h 00');
    expect(formatMinute(23 * 60 + 5)).toBe('23 h 05');
  });
  it('capitalise', () => {
    expect(capitalize('vellune')).toBe('Vellune');
  });
});
