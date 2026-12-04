interface Props { lines: readonly string[] }

/**
 * Fil des dépêches : bandeau « Dernière minute » qui défile en continu (mouvement signature au repos).
 * Une seule transformation CSS ; en animations réduites le fil reste immobile. La seconde copie, qui
 * ne sert qu'à boucler sans à-coup, est cachée aux lecteurs d'écran.
 */
export function Depeche({ lines }: Props) {
  const fil = (hidden: boolean) => (
    <span class="depeche-copie" aria-hidden={hidden ? 'true' : undefined}>
      {lines.map((l) => <span key={l} class="depeche-ligne">{l}</span>)}
    </span>
  );
  return (
    <div class="depeche" data-testid="depeche">
      <strong class="depeche-titre">Dernière minute</strong>
      <div class="depeche-fil"><div class="depeche-bande">{fil(false)}{fil(true)}</div></div>
    </div>
  );
}
