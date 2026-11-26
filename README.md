# Kevnoir — Les nuits de Vellune

Jeu d'enquête procédural, jouable au doigt sur téléphone comme à la souris.
Chaque nuit, un nouveau crime : une victime, quatre suspects, une arme, un mobile, et l'aube comme seule limite.

**Boucle de jeu**

1. **Fouiller** les lieux (illustrations peintes) : chaque recoin coûte du temps, certains cachent des indices, d'autres rien.
2. **Interroger** les suspects : alibi, rapport à la victime, témoignage, et observations (main, pointure, cheveux, tabac).
3. **Confronter** un mensonge avec la bonne pièce : le suspect craque et avoue une partie de la vérité.
4. **Relier** sur le tableau de liège : chaque fil rouge est évalué (« Écarté », « Mobile », « Alibi », « Mensonge », « L'arme du crime »…).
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
| Tests | Vitest : 76 tests (générateur sur 750 affaires, solveur, règles, déductions, score, sauvegarde, store) |
| Bot | Enquêteur automatique qui **ne lit jamais la solution** : 1 200 affaires résolues à 100 % ; équilibrage vérifié (≥ 97 % avant l'aube en Commissaire) |
| Parcours | Playwright : enquête complète jouée **à travers l'interface** sur ordinateur et mobile, jusqu'à la Gazette, + reprise après rechargement |
| CI | GitHub Actions : types → tests → build → budget de poids (JS < 60 Ko gzip) → bot Playwright ; publication GitHub Pages |
| Perf mobile | 35 Ko de JS gzip, images WebP en deux tailles (`srcset`), pluie en canvas suspendue hors écran, son 100 % procédural (aucun fichier audio), PWA hors ligne |

## Lancer

```bash
npm install
npm run dev        # http://localhost:5173
npm run check      # types + tests + build
npm run e2e        # bot de parcours (après npm run build)
```

## Images

Toutes les illustrations sont originales, générées avec Codex à partir de prompts de direction artistique
(`art/prompts/`), puis converties par `scripts/assets.py` (WebP, deux tailles, recadrage).
