import { formatMinute } from '../../core/text';

interface Props { startMinute: number; elapsed: number; budget: number; relaxed: boolean }

/** Horloge imprimée du bandeau : heure de la nuit et arc jusqu'à l'aube. */
export function Clock({ startMinute, elapsed, budget, relaxed }: Props) {
  const now = startMinute + elapsed;
  const h = (now / 60) % 12;
  const m = now % 60;
  const ratio = relaxed ? 0 : Math.min(1, elapsed / budget);
  const left = Math.max(0, budget - elapsed);
  const danger = !relaxed && left <= 60;
  const R = 21;
  const C = 2 * Math.PI * R;
  return (
    <div class={`clock ${danger ? 'is-danger' : ''}`} aria-label={`Il est ${formatMinute(now)}`}>
      <svg viewBox="0 0 56 56" width="44" height="44" aria-hidden="true">
        <circle cx="28" cy="28" r="25" class="clock-rim" />
        <circle cx="28" cy="28" r={R} class="clock-track" />
        {!relaxed && <circle cx="28" cy="28" r={R} class="clock-arc" stroke-dasharray={`${C * (1 - ratio)} ${C}`} transform="rotate(-90 28 28)" />}
        {Array.from({ length: 12 }, (_, i) => (
          <line key={i} x1="28" y1="9" x2="28" y2={i % 3 === 0 ? 13 : 11} class="clock-tick" transform={`rotate(${i * 30} 28 28)`} />
        ))}
        <line x1="28" y1="28" x2="28" y2="17" class="clock-hour" transform={`rotate(${h * 30 + m / 2} 28 28)`} />
        <line x1="28" y1="28" x2="28" y2="12" class="clock-min" transform={`rotate(${m * 6} 28 28)`} />
        <circle cx="28" cy="28" r="2" class="clock-pin" />
      </svg>
      <div class="clock-text">
        <strong>{formatMinute(now)}</strong>
        <span>{relaxed ? 'Mode détente' : left === 0 ? 'L’aube !' : `Aube dans ${Math.floor(left / 60)} h ${String(left % 60).padStart(2, '0')}`}</span>
      </div>
    </div>
  );
}
