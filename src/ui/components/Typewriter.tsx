import { useEffect, useState } from 'preact/hooks';
import { audio } from '../../audio/audio';

interface Props { text: string; speed?: number; instant?: boolean; onDone?: () => void; class?: string }

/** Texte tapé à la machine ; un clic l'affiche en entier. */
export function Typewriter({ text, speed = 22, instant = false, onDone, class: cls }: Props) {
  const [n, setN] = useState(instant ? text.length : 0);
  useEffect(() => {
    if (instant) { setN(text.length); onDone?.(); return; }
    setN(0);
    let i = 0;
    const id = setInterval(() => {
      i += 1;
      if (i % 3 === 0) audio.play('type');
      setN(i);
      if (i >= text.length) { clearInterval(id); onDone?.(); }
    }, speed);
    return () => clearInterval(id);
  }, [text, instant]);
  const done = n >= text.length;
  return (
    <span class={`typewriter ${cls ?? ''}`} onClick={() => { if (!done) { setN(text.length); onDone?.(); } }}>
      <span>{text.slice(0, n)}</span>
      <span class="typewriter-ghost" aria-hidden="true">{text.slice(n)}</span>
    </span>
  );
}
