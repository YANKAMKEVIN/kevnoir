import { expect, test, type Page } from '@playwright/test';
import { nextBotAction } from '../src/engine/bot';
import type { GameAction, GameState } from '../src/engine/game';

/**
 * Captures de référence COMPARÉES : chaque écran est photographié et comparé pixel par pixel à
 * l'image enregistrée dans e2e/captures/<projet>/ (ordinateur 1024 × 640 et Pixel 7).
 * Un changement visuel non voulu fait échouer la CI ; un changement voulu se valide avec
 *   npm run build && npx playwright test captures --update-snapshots
 * puis relecture des images modifiées avant de les committer.
 *
 * Stabilisation : polices embarquées (Fontsource et src/fonts), Chromium lancé avec --font-render-hinting=none,
 * date figée (l'affaire du jour en dépend), animations réduites dans le jeu ET coupées par Playwright,
 * pluie (canvas) et bulles d'information masquées, souris hors de la page, attente des polices,
 * des images visibles et de deux images d'affichage.
 */
const SEED = 4242;
const NOW = new Date(2026, 10, 28, 22, 0);

type Kev = { store: { get(): { game: unknown }; startCase(o: object): void; dispatch(a: GameAction): unknown; updateSave(f: (s: never) => unknown): void; tab(t: string, p?: string): void; go(s: string): void } };

async function state(page: Page): Promise<GameState> {
  return page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __KEVNOIR__: Kev }).__KEVNOIR__.store.get().game)));
}

async function act(page: Page, a: GameAction) {
  await page.evaluate((x) => { (window as unknown as { __KEVNOIR__: Kev }).__KEVNOIR__.store.dispatch(x); }, a);
}

async function settle(page: Page) {
  await page.mouse.move(-20, -20);
  await page.evaluate(async () => {
    await document.fonts.ready;
    const visible = (img: HTMLImageElement) => {
      const r = img.getBoundingClientRect();
      return r.width > 0 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
    };
    await Promise.all(Array.from(document.images).filter(visible).map((img) => (img.complete ? img.decode().catch(() => undefined) : new Promise((r) => { img.onload = img.onerror = r; }))));
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });
}

async function snap(page: Page, name: string) {
  await settle(page);
  await expect(page).toHaveScreenshot(`${name}.png`, { mask: [page.locator('canvas')] });
}

test.beforeEach(async ({ page, isMobile }) => {
  // Ordinateur en 1024 × 640 : même mise en page que 1440 × 900, images deux fois plus légères dans le dépôt.
  if (!isMobile) await page.setViewportSize({ width: 1024, height: 640 });
  await page.clock.setFixedTime(NOW);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  // Réglage « Animations : réduites » du jeu : pas de pluie ni de texte tapé lettre à lettre.
  await page.evaluate(() => {
    const k = (window as unknown as { __KEVNOIR__: Kev }).__KEVNOIR__;
    k.store.updateSave(((s: { settings: object }) => ({ ...s, settings: { ...s.settings, motion: 'reduites' } })) as never);
  });
  await page.addStyleTag({ content: '.toasts { visibility: hidden !important; }' });
  await expect(page.locator('.logo-word')).toHaveText('Gazette Noire');
});

test('captures de référence des écrans', async ({ page }) => {
  await snap(page, '01_titre');

  await page.getByRole('button', { name: 'Réglages' }).click();
  await snap(page, '02_reglages');
  await page.getByRole('button', { name: '← Retour' }).click();

  await page.evaluate((seed) => { (window as unknown as { __KEVNOIR__: Kev }).__KEVNOIR__.store.startCase({ seed, difficulty: 'commissaire' }); }, SEED);
  await expect(page.locator('[data-testid="commencer"]')).toBeVisible();
  await snap(page, '03_dossier');

  await page.locator('[data-testid="commencer"]').click();
  await expect(page.locator('.postcards')).toBeVisible();
  await snap(page, '04_ville');

  const g = await state(page);
  await page.locator(`[data-loc="${g.cf.crimeScene}"]`).click();
  await expect(page.locator('.scene-canvas')).toBeVisible();
  await snap(page, '05_scene');

  await page.locator('[data-nav="suspects"]').click();
  await expect(page.locator('.suspect-photo').first()).toBeVisible();
  await snap(page, '06_suspects');
  await page.locator(`[data-person="${g.cf.suspects[0]!.id}"]`).click();
  await expect(page.locator('.interro')).toBeVisible();
  await snap(page, '07_interrogatoire');

  // Le bot (qui ne lit jamais la solution) mène l'enquête jusqu'à l'accusation, sans accuser.
  for (let i = 0; i < 300; i++) {
    const a = nextBotAction(await state(page));
    if (!a || a.t === 'accuse') break;
    await act(page, a);
  }
  await page.locator('[data-nav="tableau"]').click();
  await expect(page.locator('.pin-card').first()).toBeVisible();
  await snap(page, '08_tableau');

  await page.locator('[data-nav="carnet"]').click();
  await expect(page.locator('.notebook')).toBeVisible();
  await snap(page, '09_carnet');

  await page.locator('[data-nav="accuser"]').click();
  const accuse = nextBotAction(await state(page));
  if (accuse?.t !== 'accuse') throw new Error('le bot devait accuser');
  await page.locator(`[data-accuse-person="${accuse.accusation.culprit}"]`).click();
  await page.locator(`[data-accuse-weapon="${accuse.accusation.weapon}"]`).click();
  await page.locator(`[data-accuse-motive="${accuse.accusation.motive}"]`).click();
  await page.locator('[data-testid="accuser"]').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await snap(page, '10_confirmation');

  await page.locator('[data-testid="confirmer-accusation"]').click();
  await expect(page.locator('.gazette')).toBeVisible();
  await snap(page, '11_verdict');

  await page.getByRole('button', { name: 'Menu principal' }).click();
  await page.getByRole('button', { name: 'Archives' }).click();
  await expect(page.locator('.history tbody tr')).toHaveCount(1);
  await snap(page, '12_archives');
});
