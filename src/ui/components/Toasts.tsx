import { useStore } from '../store';

export function Toasts() {
  const toasts = useStore((s) => s.toasts);
  return (
    <div class="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} class={`toast toast-${t.tone}`}>
          <strong>{t.title}</strong>
          {t.text && <span>{t.text}</span>}
        </div>
      ))}
    </div>
  );
}
