# Kevnoir — Les nuits de Vellune

Jeu d'enquête procédural, jouable au doigt sur téléphone comme à la souris.
Chaque nuit, un nouveau crime : une victime, quatre suspects, une arme, un mobile, et l'aube comme seule limite.

**Boucle de jeu**

1. **Fouiller** les lieux (illustrations peintes) : chaque recoin coûte du temps, certains cachent des indices, d'autres rien.
2. **Interroger** les suspects : alibi, rapport à la victime, témoignage, et observations (main, pointure, cheveux, tabac).
3. **Confronter** un mensonge avec la bonne pièce : le suspect craque et avoue une partie de la vérité.
4. **Relier** sur le tableau de liège : chaque fil rouge est évalué (« Écarté », « Mobile », « Alibi », « Mensonge », « L'arme du crime »…). Pincez à deux doigts (ou Ctrl + molette, ou les boutons − et +) pour zoomer.
5. **Accuser** le coupable, l'arme et le mobile avant l'aube. Le verdict tombe en une de *La Gazette de Vellune*.

Affaire du jour (même crime pour tout le monde), codes d'affaire partageables (`K7Q-2MX`), trois grades
(Inspecteur, Commissaire, Légende), mode détente sans limite de temps, archives et séries.

## Technique

| Sujet | Choix |
|---|---|
| Code | TypeScript strict (`noUncheckedIndexedAccess`), Preact, Vite |
| Architecture | `core/` (RNG, textes) · `data/` (casting, lieux, objets) · `engine/` (générateur, solveur, règles, état rejouable, déductions, score, bot) · `save/` · `ui/` · `audio/` |
| Génération | Graine → affaire déterministe. Chaque affaire est **vérifiée soluble par deux chemins indépendants** (traits physiques seuls, alibis seuls) avant d'être servie |
| État | Réducteur pur + journal d'actions : la partie se reconstruit à l'identique depuis la graine et le journal |
| Sauvegarde | Enveloppe versionnée (v3) + somme de contrôle + migrations v1→v3 + copie de secours + assainissement des champs |
| Tests | Vitest : 107 tests — générateur sur 750 affaires, **tests de propriété** sur 300 graines × 3 grades (solution unique, chaque mensonge confrontable, nuit suffisante avec ≥ 1 h de marge), **fuzz** du moteur (150 parties jouées au hasard, rejouables à l'identique), solveur, règles, déductions, score, sauvegarde (quota plein, JSON corrompu, stockage absent), store, pluie (DPR, pause onglet caché), garde-fou « aucun fichier > 400 lignes », calculs du zoom du tableau |
| Bot | Enquêteur automatique qui **ne lit jamais la solution** : 1 200 affaires résolues à 100 % ; équilibrage vérifié (≥ 97 % avant l'aube en Commissaire) |
| Parcours | Playwright (ordinateur + Pixel 7) : enquête complète jouée **à travers l'interface** jusqu'à la Gazette, reprise après rechargement, tous les écrans sans débordement horizontal, tableau de liège relié et glissé **au doigt**, **pincé pour zoomer à deux doigts** (vrais événements tactiles), Ctrl + molette et boutons de zoom, sauvegarde corrompue |
| CI | GitHub Actions : types → tests → build → budget de poids (JS < 60 Ko gzip) → bot Playwright → job « CI complète » à rendre obligatoire ; publication GitHub Pages |
| Perf mobile | 35 Ko de JS gzip, images WebP en deux tailles (`srcset`), pluie en canvas suspendue hors écran, son 100 % procédural (aucun fichier audio), PWA hors ligne |

## Captures de référence

`docs/captures/` contient les 18 écrans du parcours (ordinateur 1440 × 900 et Pixel 7), pris par le bot Playwright
le 28/11/2026 et réduits en WebP. Chaque passage de la CI produit les captures du moment dans l'artefact
« captures-et-rapport » : il suffit de les comparer à celles-ci pour voir ce qui a changé à l'écran.
Pour les refaire en local : `npm run build && CAPTURES=captures npm run e2e`.

## Décisions en attente (Kevin)

- **Heure de l'aube** : la constante `DAWN_MINUTE` (6 h 30) n'est utilisée nulle part. L'aube réelle d'une partie
  tombe à l'heure de départ + le temps du grade (vers 5 h 25 en moyenne). Faire coïncider les deux changerait
  le temps disponible, donc l'équilibrage : rien n'a été modifié.
- **Protection de `main`** : rendre obligatoire le contrôle « CI complète ».

## Lancer

```bash
npm install
npm run dev        # http://localhost:5173
npm run check      # types + tests + build
npm run e2e        # bot de parcours (après npm run build) ; PORT=5xxx pour changer de port
```

## Images

Toutes les illustrations sont originales, générées avec Codex à partir de prompts de direction artistique
(`art/prompts/`), puis converties par `scripts/assets.py` (WebP, deux tailles, recadrage).
