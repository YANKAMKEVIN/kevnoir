/**
 * Parcours complet de l'appli Android de Kevnoir sur un vrai Android (émulateur de la CI ou
 * téléphone branché en USB) : installation, démarrage, polices embarquées, pont natif, nouvelle
 * affaire au doigt (grade, briefing), bouton retour (sous-menu, briefing, onglets, enquête),
 * reprise de l'enquête, un lieu visité au doigt, arrière-plan (affaire enregistrée), paysage,
 * cadence d'images, puis sortie de l'appli.
 *
 * Lancer : npm run mobile:test -- [chemin/vers/app.apk]
 * (APK de debug par défaut : il autorise l'inspection de la WebView par adb)
 */
import { back, check, diag, finish, homeAndBack, inForeground, launch, measureFps, MIN_FPS, rotate, sh, shot, sleep, tapOn, until, VERSION } from './android-kit.mjs';

const APK = process.argv[2] || 'android/app/build/outputs/apk/debug/app-debug.apk';

// Prédicats exécutés dans la page : ils ne dépendent que de leur argument.
const ecran = (e) => window.__KEVNOIR__?.store.get().screen === e;
const menuTitre = () => window.__KEVNOIR__?.store.get().screen === 'titre' && !!document.querySelector('.title-menu') && !document.querySelector('.title-menu[role=group]');
const grades = () => !!document.querySelector('[data-difficulty]');
const onglet = (o) => { const s = window.__KEVNOIR__?.store.get(); return s?.screen === 'enquete' && s.tab === o && !document.querySelector('[role=dialog][aria-modal=true]'); };

/** Toucher, puis attente du résultat ; sur l'émulateur lent un toucher se perd parfois : on réessaie. */
async function toucherVers(page, sel, libelle, fn, arg = null) {
  for (let essai = 1; essai <= 3; essai++) {
    const la = await page.evaluate((s) => (s.startsWith('text=') ? [...document.querySelectorAll('button')].some((b) => b.offsetParent && b.textContent.trim().startsWith(s.slice(5))) : !!document.querySelector(s)), sel);
    if (la) await tapOn(page, sel);
    if (await page.waitForFunction(fn, arg, { timeout: 8000 }).then(() => true, () => false)) return check(true, libelle);
    console.log(`      essai ${essai} : ${libelle} pas encore là`);
  }
  await diag(libelle);
  return check(false, libelle);
}

/** Bouton retour, puis attente de l'état attendu. */
async function retourVers(page, libelle, fn, arg = null) {
  await back();
  if (await until(page, libelle, fn, 8000, arg)) return check(true, libelle);
  await diag(libelle);
  return check(false, libelle);
}

let error = null;
try {
  const t0 = Date.now();
  const page = await launch(APK);
  await until(page, 'le jeu démarre', menuTitre, 120000);
  check(true, `appli ouverte et écran titre affiché en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  // Charge les polices depuis les fichiers de l'appli (elles ne sont lues qu'à leur premier usage).
  await page.evaluate(() => Promise.all(['400 20px "Rozha One"', '500 20px "Cormorant Garamond"', '400 20px "Courier Prime"'].map((f) => document.fonts.load(f))).then(() => document.fonts.ready)).catch(() => {});
  check(
    await page.evaluate(() => ['Rozha One', 'Cormorant Garamond', 'Courier Prime'].every((n) => [...document.fonts].some((f) => f.family.replace(/"/g, '') === n && f.status === 'loaded'))),
    'polices embarquées chargées (hors ligne)',
  );
  check(await page.evaluate(() => window.Capacitor?.isNativePlatform() && document.documentElement.classList.contains('natif')), 'pont natif Capacitor actif');
  check((await sh('logcat -d -s Capacitor/Console:*')).includes(`KEVNOIR natif prêt v${VERSION}`), `bouton retour branché (journal : « natif prêt v${VERSION} »)`);
  check(await page.evaluate(() => !navigator.serviceWorker?.controller), "pas de service worker dans l'appli (fichiers déjà embarqués)");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'portrait : aucun débordement horizontal');
  await sleep(1500);
  await shot('1-titre');

  // Nouvelle affaire : le choix du grade ; le retour revient au menu (l'appli ne se ferme pas).
  await toucherVers(page, 'text=Nouvelle affaire', 'nouvelle affaire au toucher : choix du grade', grades);
  await retourVers(page, 'retour sur le choix du grade : menu du titre', menuTitre);

  // Un grade au doigt : le briefing ; le retour ramène au titre, l'affaire est gardée.
  await toucherVers(page, 'text=Nouvelle affaire', 'choix du grade de nouveau', grades);
  await toucherVers(page, '[data-difficulty]', 'grade choisi au toucher : briefing', ecran, 'briefing');
  await sleep(1200);
  await shot('2-briefing');
  await retourVers(page, 'retour sur le briefing : titre', menuTitre);

  // « Reprendre l'enquête » au doigt : la ville.
  await toucherVers(page, 'text=Reprendre', "« Reprendre l'enquête » au toucher : la ville", onglet, 'ville');
  await sleep(800);
  await shot('3-ville');
  const fps = await measureFps(page);
  check(fps >= MIN_FPS, `cadence en ville (pluie animée) : ${fps.toFixed(0)} images/s (minimum ${MIN_FPS} sur l'émulateur)`);

  // Un onglet du bas au doigt ; le retour ramène à la ville.
  await toucherVers(page, '[data-nav=suspects]', 'onglet des suspects au toucher', onglet, 'suspects');
  await retourVers(page, 'retour sur les suspects : la ville', onglet, 'ville');

  // Un lieu visité au doigt : la scène (le temps de l'affaire avance).
  const minute = await page.evaluate(() => window.__KEVNOIR__.store.get().game.minute);
  await toucherVers(page, '[data-loc]', 'un lieu visité au toucher : la scène', onglet, 'scene');
  const apres = await page.evaluate(() => window.__KEVNOIR__.store.get().game.minute);
  check(apres > minute, `le trajet a pris du temps (${minute} → ${apres} min)`);
  await sleep(800);
  await shot('4-scene');

  // Arrière-plan (bouton accueil) : l'affaire est enregistrée telle quelle.
  await homeAndBack();
  await sleep(1500);
  const garde = await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('kevnoir.save') || 'null');
    const txt = JSON.stringify(s);
    return { ecran: window.__KEVNOIR__.store.get().screen, enregistree: !!s && txt.includes('"current"') && !txt.includes('"current":null'), journal: window.__KEVNOIR__.store.get().game?.log.length ?? 0 };
  });
  if (!check(garde.ecran === 'enquete' && garde.enregistree && garde.journal > 0, `après un passage en arrière-plan : affaire enregistrée et retrouvée (${JSON.stringify(garde)})`)) await diag('après accueil');

  // Retour depuis la scène : le titre (l'affaire reste à reprendre).
  await retourVers(page, "retour depuis la scène : titre (l'appli ne se ferme pas)", menuTitre);
  check(await page.evaluate(() => [...document.querySelectorAll('.title-menu button')].some((b) => b.textContent.includes('Reprendre'))), '« Reprendre l’enquête » proposé sur le titre');

  // Téléphone tourné à l'horizontale : l'appli suit, le menu du titre reste à l'écran.
  await rotate(page, 1);
  const tenue = await page.evaluate(() => {
    const b = document.querySelector('.title-menu button')?.getBoundingClientRect();
    return { w: innerWidth, h: innerHeight, paysage: innerWidth > innerHeight, overflow: document.documentElement.scrollWidth > innerWidth + 1, bouton: !!b && b.width > 0 && b.left >= -1 && b.right <= innerWidth + 1 };
  });
  check(tenue.paysage && !tenue.overflow && tenue.bouton, `paysage : menu du titre à l'écran (${JSON.stringify(tenue)})`);
  await shot('5-paysage');
  await rotate(page, 0);

  // Retour depuis le titre : l'appli se ferme.
  await sleep(800);
  await back();
  await sleep(2500);
  if (!check(!(await inForeground()), "retour depuis le titre : l'appli se ferme")) await diag('retour au titre');
} catch (err) {
  error = err;
}
await finish(error);
