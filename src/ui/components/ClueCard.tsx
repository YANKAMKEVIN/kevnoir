import type { Clue } from '../../core/types';
import { PLACES } from '../../data/locations';
import { item } from '../assets';

interface Props { clue: Clue; compact?: boolean; selected?: boolean; onClick?: () => void; fresh?: boolean }

export function ClueCard({ clue, compact, selected, onClick, fresh }: Props) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag class={`clue-card ${compact ? 'is-compact' : ''} ${selected ? 'is-selected' : ''} ${fresh ? 'is-fresh' : ''}`} onClick={onClick} data-clue={clue.id}>
      <div class="clue-card-art"><img src={item(clue.icon)} alt="" loading="lazy" decoding="async" width="160" height="160" /></div>
      <div class="clue-card-body">
        <div class="clue-card-place">{clue.slot ? PLACES[clue.location].short : 'Dossier'}</div>
        <h4>{clue.title}</h4>
        {!compact && <p>{clue.text}</p>}
      </div>
    </Tag>
  );
}
