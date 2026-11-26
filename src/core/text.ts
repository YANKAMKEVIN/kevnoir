import { CAST } from '../data/cast';
import type { PersonId } from './types';

export interface TextVars {
  s?: PersonId;
  v?: PersonId;
  w?: PersonId;
  [key: string]: string | undefined;
}

/**
 * Remplit un gabarit : {s} {v} {w} -> nom complet, {s.short} -> nom court,
 * [s:masc|fem] -> accord selon le genre de la personne, {cle} -> variable libre.
 */
export function fill(template: string, vars: TextVars): string {
  return template
    .replace(/\[(s|v|w):([^|\]]*)\|([^\]]*)\]/g, (_m, who: 's' | 'v' | 'w', masc: string, fem: string) => {
      const id = vars[who] as PersonId | undefined;
      if (!id) return masc;
      return CAST[id].gender === 'f' ? fem : masc;
    })
    .replace(/\{(\w+)(\.short)?\}/g, (m, key: string, short?: string) => {
      const val = vars[key];
      if (val === undefined) return m;
      if (key === 's' || key === 'v' || key === 'w') {
        const p = CAST[val as PersonId];
        return short ? p.short : p.name;
      }
      return val;
    })
    .replace(/\b(de|que) ([AEIOUÉÈÊÂÎÔÛH])/g, (_m, w: string, c: string) => `${w === 'de' ? 'd’' : 'qu’'}${c}`)
    .replace(/\b(De|Que) ([AEIOUÉÈÊÂÎÔÛH])/g, (_m, w: string, c: string) => `${w === 'De' ? 'D’' : 'Qu’'}${c}`);
}

/** 22.5 -> « 22 h 30 », 25 -> « 1 h 00 ». */
export function formatHour(hour: number): string {
  const total = Math.round(hour * 60);
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  return `${h} h ${m.toString().padStart(2, '0')}`;
}

export function formatMinute(minuteOfNight: number): string {
  return formatHour(minuteOfNight / 60);
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
