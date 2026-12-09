import { editionDate, editionNumber } from './edition';

interface Props { date: Date; played: number }

/** Manchette de la une : filet de folio (numéro, date, édition), titre du journal, devise. */
export function Manchette({ date, played }: Props) {
  return (
    <header class="manchette">
      <p class="folio">
        <span>{editionNumber(played)}</span>
        <span class="folio-date">Vellune, {editionDate(date)}</span>
        <span>Édition de nuit</span>
      </p>
      <h1 class="logo-word">Gazette Noire</h1>
      <p class="logo-kicker"><span>Les nuits de Vellune</span><span aria-hidden="true">Le crime ne dort jamais</span></p>
    </header>
  );
}
