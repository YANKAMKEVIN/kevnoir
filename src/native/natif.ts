/**
 * Pont avec l'appli Android (Capacitor). Dans le navigateur, rien ne change. Dans l'appli, le
 * bouton retour suit actionRetour() au lieu de fermer l'appli en pleine journée, et la partie
 * est enregistrée (son coupé) quand l'appli passe derrière.
 */
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { actionRetour, type ActionRetour, type EtatRetour } from './retour';
import { VERSION } from './version';

/** Ce que le pont attend du jeu. */
export interface JeuNatif {
  etatRetour(): EtatRetour;
  retour(a: Exclude<ActionRetour, 'quitter'>): void;
  veille(active: boolean): void;
}

/** Vrai dans l'appli (Android ou iOS). */
export const isNative = (): boolean => Capacitor.isNativePlatform();

/** Branche le bouton retour et la mise en arrière-plan (sans effet dans le navigateur). */
export function initNatif(app: JeuNatif): void {
  if (!isNative()) return;
  document.documentElement.classList.add('natif');
  // Dans l'appli, pas de zoom au pincement (comme une appli native) ; le site web, lui, le garde.
  const vp = document.querySelector('meta[name="viewport"]');
  if (vp && !vp.getAttribute('content')?.includes('user-scalable')) vp.setAttribute('content', `${vp.getAttribute('content')}, maximum-scale=1, user-scalable=no`);
  // Événements envoyés par MainActivity (voir pourquoi là-bas) : retour, arrière-plan, retour au premier plan.
  document.addEventListener('kevretour', () => {
    const a = actionRetour(app.etatRetour());
    console.info(`KEVNOIR retour : ${a}`);
    // iOS ne laisse pas une appli se fermer elle-même : « quitter » n'y fait rien.
    if (a === 'quitter') { if (Capacitor.getPlatform() === 'android') void CapApp.exitApp(); }
    else app.retour(a);
  });
  document.addEventListener('kevpause', () => app.veille(true));
  document.addEventListener('kevreprise', () => app.veille(false));
  console.info(`KEVNOIR natif prêt v${VERSION}`);
}
