import { expect, test, type Page } from '@playwright/test';
import { nextBotAction } from '../src/engine/bot';
import type { GameAction, GameState } from '../src/engine/game';

/**
 * Grille tirée du top 10 mobile, mesurée sur le téléphone (le projet « ordinateur » ignore ce fichier) :
 * accueil à un seul gros bouton sous le pouce, deux écrans avant de jouer, main fantôme sur la scène du
 * crime puis sur le recoin qui cache un indice, premier indice en moins de 10 s, contrastes, une de la
 * Gazette qui arrive en file et finit sur ce qui attend le joueur.
 */
type Kev = { store: { get(): { game: unknown; save: { tutorialDone: boolean } }; dispatch(a: GameAction): unknown } };
const kev = (page: Page) => page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __KEVNOIR__: Kev }).__KEVNOIR__.store.get())) as { game: GameState; save: { tutorialDone: boolean } });

const lum = (c: number[]) => {
  const f = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(c[0]!) + 0.7152 * f(c[1]!) + 0.0722 * f(c[2]!);
};
/** Contraste WCAG d'une couleur CSS (rgb ou rgba) posée sur un fond opaque. */
function contrast(css: string, bg: number[]): number {
  const [r, g, b, a = 1] = css.match(/[\d.]+/g)!.map(Number) as [number, number, number, number?];
  const c = [r, g, b].map((v, k) => v * a + bg[k]! * (1 - a));
  const [hi, lo] = [lum(c), lum(bg)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}
const PAPER = [220, 213, 194]; // --paper-2 : le papier journal le plus sombre
const KRAFT = [197, 154, 85]; // le dossier kraft
const ONGLET = [180, 140, 76]; // --kraft-2 : les onglets de la chemise

async function readable(page: Page, selectors: string[], bg: number[]) {
  for (const sel of selectors) {
    const css = await page.locator(sel).first().evaluate((el) => getComputedStyle(el).color);
    expect(contrast(css, bg), `contraste de « ${sel} »`).toBeGreaterThanOrEqual(4.5);
  }
}

test('grille : un gros bouton à l’accueil, deux écrans avant de jouer, premier indice guidé en moins de 10 s', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const t0 = Date.now();
  await page.goto('/');
  const h = page.viewportSize()!.height;

  // Accueil : la une du journal, avec un seul bandeau jaune, à 72-79 % de la hauteur, au moins 240 × 52.
  const hero = page.getByTestId('principal');
  await expect(hero).toHaveText(/Première enquête/);
  await expect(page.locator('.title-menu .is-primary')).toHaveCount(1);
  // L'entrée du menu est animée : on mesure une fois le bouton posé.
  await expect.poll(async () => ((await hero.boundingBox())!.y + (await hero.boundingBox())!.height / 2) / h).toBeGreaterThanOrEqual(0.72);
  const b = (await hero.boundingBox())!;
  expect((b.y + b.height / 2) / h).toBeLessThanOrEqual(0.79);
  expect(b.width).toBeGreaterThanOrEqual(240);
  expect(b.height).toBeGreaterThanOrEqual(52);
  await readable(page, ['.logo-tag', '.title-more .rubrique', '.title-more .rubrique small', '.title-row .link-btn', '.title-foot', '.folio', '.depeche-ligne'], PAPER);
  // La une : manchette en Rozha One (police embarquée), date du jour, fil des dépêches qui défile au repos.
  await expect(page.locator('.logo-word')).toHaveCSS('font-family', /Rozha One/);
  expect(await page.evaluate(() => document.fonts.check('400 40px "Rozha One"'))).toBe(true);
  await expect(page.locator('.folio')).toContainText(/N° \d{4}/);
  await expect(page.locator('.folio')).toContainText(/Vellune, (lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) /);
  await expect(page.getByTestId('depeche').locator('.depeche-bande')).toHaveCSS('animation-name', 'defile');
  // Rien ne déborde de la une.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const foot = (await page.locator('.title-foot').boundingBox())!;
  expect(foot.y + foot.height).toBeLessThanOrEqual(h + 0.5);

  // Deux écrans avant de jouer : le titre, puis le dossier dont le bouton est à l'écran tout de suite.
  await hero.tap();
  const open = page.getByTestId('commencer');
  await expect(open).toBeVisible();
  await expect.poll(async () => { const r = (await open.boundingBox())!; return r.y + r.height; }).toBeLessThanOrEqual(h);
  const ob = (await open.boundingBox())!;
  expect(ob.width).toBeGreaterThanOrEqual(240);
  expect(ob.height).toBeGreaterThanOrEqual(52);
  expect((await kev(page)).game.difficulty).toBe('inspecteur');
  await readable(page, ['.victim-role', '.dossier-actions .link-btn', '.dossier-tab'], KRAFT);
  await open.tap();

  // Ville : la main désigne la scène du crime, à l'écran sans défiler ; les autres cartes s'effacent.
  const { game } = await kev(page);
  const card = page.locator(`[data-loc="${game.cf.crimeScene}"]`);
  await expect(card).toHaveClass(/is-guide/);
  await expect(page.locator('.postcard.is-dim').first()).toHaveCSS('filter', 'brightness(0.5) saturate(0.7)');
  const hand = page.getByTestId('main-guide');
  await expect.poll(async () => { const r = (await hand.boundingBox())!; return r.y > 0 && r.y + r.height < h; }).toBe(true);
  const hb = (await hand.boundingBox())!;
  // La main ne vole aucun toucher : taper dessus ouvre la scène.
  await page.touchscreen.tap(hb.x + hb.width / 2, hb.y + hb.height / 2);
  await expect(page.locator('.scene-canvas')).toBeVisible();

  // Scène : la main désigne un recoin qui cache un indice, dans le cadre ; un toucher sur elle le fouille.
  const spot = page.locator('.hotspot.is-guide');
  await expect(spot).toHaveCount(1);
  // Le décor s'élargit quand son image arrive : le cadre suit le recoin guidé.
  const w = page.viewportSize()!.width;
  await expect.poll(async () => { const r = (await spot.boundingBox())!; return r.x >= 0 && r.x + r.width <= w; }).toBe(true);
  const sb = (await spot.boundingBox())!;
  expect(Math.min(sb.width, sb.height)).toBeGreaterThanOrEqual(44);
  const h2 = (await page.getByTestId('main-guide').boundingBox())!;
  await page.touchscreen.tap(h2.x + h2.width / 2, h2.y + h2.height / 2);
  await expect(page.locator('.reveal-kicker')).toHaveText(/Indice trouvé/);
  expect(Date.now() - t0, 'premier indice trouvé en moins de 10 s').toBeLessThan(10_000);
  await page.getByTestId('fermer-revelation').tap();
  await expect(page.getByTestId('main-guide')).toHaveCount(0);
  await expect(page.locator('.hotspot.is-dim')).toHaveCount(0);
  expect((await kev(page)).save.tutorialDone).toBe(true);
  await readable(page, ['.scene-caption h2', '.hud-kicker', '.hud-title strong', '.clock-text strong'], PAPER);
  await readable(page, ['.dock-btn:not(.is-active):not(.is-accuse)'], ONGLET);
  // Bandeau de l'enquête : le filet rouge du bouclage a commencé à gagner (une fouille a coûté du temps).
  const t = Number(await page.getByTestId('bouclage').evaluate((e) => (e as HTMLElement).style.getPropertyValue('--t')));
  expect(t).toBeGreaterThan(0);
  expect(t).toBeLessThan(1);
  expect(errors).toEqual([]);
});

test('grille : la une arrive en file, nomme l’exploit et finit sur ce qui attend le joueur', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await page.getByTestId('principal').tap();
  await page.getByTestId('commencer').tap();
  // Le bot (qui ne lit jamais la solution) mène l'enquête ; l'accusation se fait au doigt.
  let accuse: GameAction | null = null;
  for (let i = 0; i < 300; i++) {
    const a = nextBotAction((await kev(page)).game);
    if (!a) break;
    if (a.t === 'accuse') { accuse = a; break; }
    await page.evaluate((x) => { (window as unknown as { __KEVNOIR__: Kev }).__KEVNOIR__.store.dispatch(x); }, a);
  }
  if (accuse?.t !== 'accuse') throw new Error('le bot devait accuser');
  await page.locator('[data-nav="accuser"]').tap();
  await page.locator(`[data-accuse-person="${accuse.accusation.culprit}"]`).tap();
  await page.locator(`[data-accuse-weapon="${accuse.accusation.weapon}"]`).tap();
  await page.locator(`[data-accuse-motive="${accuse.accusation.motive}"]`).tap();
  await page.getByTestId('accuser').tap();
  await page.getByTestId('confirmer-accusation').tap();
  await expect(page.locator('.gazette.is-win')).toBeVisible();

  await expect(page.getByTestId('surtitre')).not.toBeEmpty();
  await expect(page.getByTestId('exploit')).toContainText('Coupable, arme et mobile exacts');
  await expect(page.getByTestId('suite')).toContainText(/Encore \d+ points pour le rang|Rang S/);
  // Une ligne toutes les 300 ms, la suite en dernier.
  const ranks = await page.locator('.scorecard.file [style*="--i"]').evaluateAll((els) => els.map((e) => Number((e as HTMLElement).style.getPropertyValue('--i'))));
  expect(ranks).toEqual(ranks.map((_, i) => i));
  expect(ranks.length).toBeGreaterThanOrEqual(6);
  const last = page.locator('.scorecard.file [style*="--i"]').last();
  await expect(last).toHaveAttribute('data-testid', 'suite');
  expect(parseFloat(await last.evaluate((e) => getComputedStyle(e).animationDelay))).toBeCloseTo((ranks.length - 1) * 0.3, 2);
  await readable(page, ['.feat', '.reward', '.gazette-kicker', '.scorecard li', '.gazette-text p'], PAPER);
  // Rejouer tient en un toucher.
  await page.getByRole('button', { name: 'Nouvelle affaire' }).tap();
  await expect(page.getByTestId('commencer')).toBeVisible();
});
