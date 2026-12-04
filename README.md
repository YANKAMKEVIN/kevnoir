# Kevnoir — Les nuits de Vellune

Jeu d'enquête procédural, jouable au doigt sur téléphone comme à la souris.
Chaque nuit, un nouveau crime : une victime, quatre suspects, une arme, un mobile, et l'aube comme seule limite.

**Premier lancement** : l'accueil est la une de *La Gazette de Vellune* ; un seul gros bandeau jaune, « Ouvrir le dossier » (première enquête), ouvre une affaire au grade Inspecteur. Le dossier tient sur un écran, puis une main désigne la scène du crime et le premier recoin à fouiller.

**Boucle de jeu**

1. **Fouiller** les lieux (illustrations peintes) : chaque recoin coûte du temps, certains cachent des indices, d'autres rien.
2. **Interroger** les suspects : alibi, rapport à la victime, témoignage, et observations (main, pointure, cheveux, tabac).
3. **Confronter** un mensonge avec la bonne pièce : le suspect craque et avoue une partie de la vérité.
4. **Relier** sur le tableau de liège : chaque fil rouge est évalué (« Écarté », « Mobile », « Alibi », « Mensonge », « L'arme du crime »…). Pincez à deux doigts (ou Ctrl + molette, ou les boutons − et +) pour zoomer.
5. **Accuser** le coupable, l'arme et le mobile avant l'aube. Le verdict tombe en une de *La Gazette de Vellune*.

Affaire du jour (même crime pour tout le monde), codes d'affaire partageables (`K7Q-2MX`, rouverts au grade choisi),
trois grades (Inspecteur, Commissaire, Légende), mode détente sans limite de temps, archives et séries.

**Au clavier** : tout se joue avec Tab, Entrée et Échap. Le focus suit chaque changement d'écran ou d'onglet, les
fenêtres le gardent (Tab ne sort pas) et se ferment avec Échap ; Échap revient aussi en arrière depuis les
sous-menus du titre, les réglages et les archives ; sur le tableau, Entrée tend un fil, Échap le lâche,
les flèches déplacent la carte (Maj + flèche : pas plus grand).

**Au doigt** : chaque commande offre une cible d'au moins 44 × 44 px (les petites pastilles du tableau gardent
leur dessin, leur zone de toucher est élargie).

**Animations** : « Selon l'appareil » par défaut (suit le réglage « réduire les animations » du téléphone ou de
l'ordinateur, même s'il change pendant la partie), ou « Réduites » / « Complètes » au choix du joueur.

## Technique

| Sujet | Choix |
|---|---|
| Code | TypeScript strict (`noUncheckedIndexedAccess`), Preact, Vite |
| Architecture | `core/` (RNG, textes) · `data/` (casting, lieux, objets) · `engine/` (générateur, solveur, règles, état rejouable, déductions, score, bot) · `save/` · `ui/` · `audio/` |
| Génération | Graine → affaire déterministe. Chaque affaire est **vérifiée soluble par deux chemins indépendants** (traits physiques seuls, alibis seuls) avant d'être servie |
| État | Réducteur pur + journal d'actions : la partie se reconstruit à l'identique depuis la graine et le journal |
| Sauvegarde | Enveloppe versionnée (v4) + somme de contrôle + migrations v1→v4 + copie de secours + assainissement des champs ; une sauvegarde d'une version plus récente du jeu n'est jamais écrasée |
| Tests | Vitest : 161 tests — identité « une de journal » (date et numéro d'édition, fil des dépêches, filet du bouclage, palette de la planche, police embarquée, composants communs retirés), éloges et premier geste guidé (200 affaires), palette (contrastes, simulation de daltonisme), générateur sur 750 affaires, **tests de propriété** sur 300 graines × 3 grades (solution unique, chaque mensonge confrontable, nuit suffisante avec ≥ 1 h de marge), **fuzz** du moteur (150 parties jouées au hasard, rejouables à l'identique), solveur, règles, déductions, score, sauvegarde (quota plein, JSON corrompu, stockage absent), store, pluie (DPR, pause onglet caché), garde-fou « aucun fichier > 400 lignes », calculs du zoom du tableau, fenêtres accessibles (focus, Tab, Échap), affaire du jour finie après minuit, animations selon l'appareil |
| Bot | Enquêteur automatique qui **ne lit jamais la solution** : 1 200 affaires résolues à 100 % ; équilibrage vérifié (≥ 97 % avant l'aube en Commissaire) |
| Parcours | Playwright (ordinateur + Pixel 7) : enquête complète jouée **à travers l'interface** jusqu'à la Gazette, reprise après rechargement, tous les écrans sans débordement horizontal, tableau de liège relié et glissé **au doigt**, **pincé pour zoomer à deux doigts** (vrais événements tactiles), Ctrl + molette et boutons de zoom, sauvegarde corrompue, **enquête entière au clavier**, dossier partagé rouvert au bon grade, Échap = retour, **cibles de 44 px au doigt sur chaque écran**, animations qui suivent le système, sauvegarde plus récente protégée, **24 captures de référence comparées**, **grille du top 10 mobile** (`e2e/grille.spec.ts` : un seul gros bouton à 75 % de la hauteur, deux écrans avant de jouer, main fantôme sur la scène du crime puis sur un recoin qui cache un indice, premier indice en moins de 10 s, contrastes ≥ 4,5:1, une de la Gazette en file) |
| CI | GitHub Actions : types → tests → build → budget de poids (JS < 60 Ko gzip) → bot Playwright → job « CI complète » à rendre obligatoire ; publication GitHub Pages |
| Perf mobile | 35 Ko de JS gzip, images WebP en deux tailles (`srcset`), pluie en canvas suspendue hors écran, son 100 % procédural (aucun fichier audio), PWA hors ligne |

## Identité visuelle : une de journal et dossier de police

Le menu est un objet du monde du jeu. Cinq choix, propres à Kevnoir :

| Choix | Ici |
|---|---|
| Matière | Papier journal tramé (la une, le bandeau de l'enquête, les légendes) et chemise cartonnée kraft (onglets, étiquettes, feuilles agrafées) |
| Lettrage | Rozha One (embarquée : `src/fonts/`, licence OFL), Courier Prime pour ce qui est tapé à la machine |
| Bouton | Bandeau jaune de une (action principale), étiquette de pièce à conviction à œillet (actions secondaires), tampon rouge (accusation) |
| Verbe | « Ouvrir le dossier » |
| Mouvement | Le fil des dépêches « Dernière minute » défile sous la manchette (immobile en animations réduites) |

Palette : encre `#111111`, jaune de une `#F2C230`, rouge tampon `#A51C1C`, papier journal `#E8E2D2` (`src/styles/tokens.css`).
L'habillage vit dans `src/styles/presse.css` et `src/ui/presse/` (manchette, dépêches, date et numéro d'édition).
En enquête : bandeau de tête imprimé dont le double filet se remplit de rouge à mesure que l'aube approche, onglets de
chemise en guise de navigation, recoins à fouiller marqués par des cavaliers jaunes numérotés.

## Captures de référence

`e2e/captures/` contient 12 écrans × 2 appareils (ordinateur 1024 × 640 et Pixel 7) que la CI **compare pixel par
pixel** à chaque passage (`e2e/captures.spec.ts`, tolérance 1 % pour l'anticrénelage). Un changement visuel non voulu
fait échouer la CI ; l'image obtenue et la différence sont dans l'artefact « captures-et-rapport ». Pour valider un
changement voulu : `npm run build && npx playwright test captures --update-snapshots`, puis relire les images modifiées.
Stabilisation : polices embarquées, `--font-render-hinting=none`, date figée, animations coupées, pluie masquée.

`docs/captures/` garde les 18 écrans du parcours (ordinateur 1440 × 900 et Pixel 7) en WebP, pour l'œil.
Pour les refaire : `npm run build && CAPTURES=captures npm run e2e`.

## Décisions en attente (Kevin)

- **Heure de l'aube** : la constante `DAWN_MINUTE` (6 h 30) n'est utilisée nulle part. L'aube réelle d'une partie
  tombe à l'heure de départ + le temps du grade (vers 5 h 25 en moyenne). Faire coïncider les deux changerait
  le temps disponible, donc l'équilibrage : rien n'a été modifié.
- **Protection de `main`** : rendre obligatoire le contrôle « CI complète ».
- **Affaire du jour ratée** : seule une affaire du jour *résolue* la verrouille ; ratée, elle peut être rejouée
  (en connaissant déjà le coupable). De même, relancer l'affaire du jour pendant qu'elle est en cours la recommence
  de zéro. Rien n'a été changé : c'est une règle de jeu.

## Lancer

```bash
npm install
npm run dev        # http://localhost:5173
npm run check      # types + tests + build
npm run e2e        # bot de parcours (après npm run build) ; port au hasard entre 5200 et 5999, ou PORT=5xxx
```

## Images

Toutes les illustrations sont originales, générées avec Codex à partir de prompts de direction artistique
(`art/prompts/`), puis converties par `scripts/assets.py` (WebP, deux tailles, recadrage).

## Appli Android

Kevnoir existe aussi en appli Android (Capacitor) : plein écran, icône et écran de démarrage tirés de l'illustration du titre (l'enquêtrice au parapluie sous la pluie de Vellune), polices et images embarquées (aucune connexion nécessaire, pas de service worker dans l'appli).

- **Télécharger** : [kevnoir.apk](https://github.com/yankamkevin/kevnoir/releases/latest/download/kevnoir.apk) (dernière version publiée).
- **Bouton retour** (`src/native/retour.ts`) : il ferme la fenêtre ouverte comme Échap ; pendant l'enquête, il remonte d'un onglet (interrogatoire → suspects → ville) puis ramène au titre, l'affaire enregistrée ; sur le titre, un sous-menu revient au menu principal ; depuis le menu principal, il quitte l'appli.
- **Arrière-plan** : l'affaire est enregistrée tout de suite.
- **CI** (`.github/workflows/android.yml`) : construction de l'APK, puis parcours au doigt sur un émulateur Android (`e2e/android.mjs`, un lieu visité au doigt) ; à chaque fusion sur `main`, l'APK est publié dans les Releases (`android-v<version>`).

```bash
npm run mobile:sync     # build + contrôle de dist/ + copie dans android/
npm run mobile:icones   # icônes et écran de démarrage depuis public/assets/ui/titre-1920.webp
npm run mobile:apk      # APK signé (clé fournie par KEV_KEYSTORE)
npm run mobile:test     # parcours au doigt sur un Android branché (adb)
```

Signature : `bash mobile/creer-cle.sh kevnoir` crée la clé et l'enregistre dans les secrets GitHub (jamais dans le dépôt).

## Appli iOS

Le même jeu existe en appli iPhone et iPad (Capacitor), construite et lancée sur un simulateur iPhone à chaque PR (`.github/workflows/ios.yml`, `e2e/ios.mjs`).

- **Usages d'iOS** : plein écran sans barre d'état, indicateur d'accueil discret (un premier glisser du bas ne quitte pas la partie par mégarde), interface hors de l'encoche et de la barre d'accueil (`env(safe-area-inset-*)`), pas de rebond de la page. Le **glisser depuis le bord gauche** fait ce que fait le bouton retour d'Android ; l'appli ne se ferme jamais d'elle-même (règle de l'App Store). En arrière-plan, la partie se met en pause.
- **Icône et démarrage** : `npm run mobile:icones-ios` (même source que l'icône Android).
- **Version** : `npm run mobile:ios` reprend la version de `package.json` (et le numéro de build, comme le versionCode d'Android).

```bash
npm run mobile:ios      # jeu construit -> ios/ (Mac avec Xcode pour la suite)
open ios/App/App.xcodeproj
```

**Ce qu'il reste à faire de ton côté (Kevin)** : sans compte Apple Developer (99 $ par an), l'appli n'est pas signée ; elle tourne sur le simulateur mais ne s'installe ni sur un vrai iPhone, ni sur TestFlight, ni sur l'App Store. Avec le compte, il faudra créer l'identifiant `dev.kevin.kevnoir` dans App Store Connect et ajouter aux secrets du dépôt le certificat de distribution et une clé d'API App Store Connect ; la CI pourra alors publier sur TestFlight.
