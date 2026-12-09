import { expect, test, type Page } from '@playwright/test';
import { nextBotAction } from '../src/engine/bot';
import type { GameAction, GameState } from '../src/engine/game';

/**
 * Au doigt, chaque commande visible offre une cible d'au moins 44 × 44 px (recommandation WCAG 2.5.5),
 * sur chaque écran de l'enquête. Les petites pastilles du tableau gardent leur dessin mais leur zone
 * de toucher est élargie : on vérifie qu'un appui à 14 px de leur centre les atteint encore.
 * Fichier joué sur le téléphone seulement (le projet « ordinateur » l'ignore, voir playwright.config.ts).
 */
const MIN = 44;
type Kev = { store: { get(): { game: unknown }; dispatch(a: GameAction): unknown; flush(): void } };

const state = (page: Page): Promise<GameState> =>
  page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __KEVNOIR__: Kev }).__KEVNOIR__.store.get().game)));

/** Commandes visibles dans l'écran dont la zone de toucher fait moins de 44 px. */
async function smallTargets(page: Page): Promise<string[]> {
  return page.evaluate((min) => {
    const bad: string[] = [];
    const sel = 'button, a[href], select, input:not([type="checkbox"]):not([type="range"]), [role="button"], label.setting';
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(sel))) {
      if (el.closest('.board')) continue; // cartes du tableau : vérifiées à part
      const b = el.getBoundingClientRect();
      if (b.width === 0 || b.height === 0 || b.bottom <= 0 || b.top >= innerHeight || b.right <= 0 || b.left >= innerWidth) continue;
      if (getComputedStyle(el).visibility === 'hidden') continue;
      if (b.width < min - 0.5 || b.height < min - 0.5) {
        bad.push(`${Math.round(b.width)}×${Math.round(b.height)} « ${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30)} » (${el.className})`);
      }
    }
    return bad;
  }, MIN);
}

async function expectTargets(page: Page, where: string) {
  expect(await smallTargets(page), `cibles trop petites : ${where}`).toEqual([]);
}

test('au doigt, toutes les commandes font au moins 44 px', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('.logo-word')).toHaveText('Gazette Noire');
  await expectTargets(page, 'titre');
  await page.getByRole('button', { name: 'Réglages' }).click();
  await expectTargets(page, 'réglages');
  await page.getByRole('button', { name: '← Retour' }).click();
  await page.getByRole('button', { name: /Nouvelle affaire/ }).click();
  await expectTargets(page, 'grades');
  await page.getByRole('button', { name: '← Retour' }).click();
  await page.getByRole('button', { name: /Rouvrir un dossier/ }).click();
  await expectTargets(page, 'code du dossier');
  await page.getByLabel('Code du dossier').fill('K7Q-2MX');
  await page.getByRole('button', { name: /Ouvrir le dossier/ }).click();
  await page.locator('[data-difficulty="commissaire"]').click();
  await expect(page.locator('[data-testid="commencer"]')).toBeVisible();
  await expectTargets(page, 'dossier');
  await page.locator('[data-testid="commencer"]').click();
  await expectTargets(page, 'ville');
  const g = await state(page);
  await page.locator(`[data-loc="${g.cf.crimeScene}"]`).click();
  await expect(page.locator('.scene-canvas')).toBeVisible();
  await expectTargets(page, 'scène');
  await page.locator('[data-nav="suspects"]').click();
  await expectTargets(page, 'suspects');
  await page.locator(`[data-person="${g.cf.suspects[0]!.id}"]`).click();
  await expect(page.locator('.interro')).toBeVisible();
  await expectTargets(page, 'interrogatoire');

  // L'enquête avance (le bot ne lit jamais la solution) pour remplir carnet et tableau.
  for (let i = 0; i < 300; i++) {
    const a = nextBotAction(await state(page));
    if (!a || a.t === 'accuse') break;
    await page.evaluate((x) => { (window as unknown as { __KEVNOIR__: Kev }).__KEVNOIR__.store.dispatch(x); }, a);
  }
  for (const tab of ['carnet', 'accuser', 'tableau'] as const) {
    await page.locator(`[data-nav="${tab}"]`).click();
    await expect(page.locator(`[data-nav="${tab}"]`)).toHaveClass(/is-active/);
    await expectTargets(page, tab);
  }

  // Tableau : le « i » d'une carte se touche encore à 14 px de son centre (zone de 44 px). Seule une autre
  // carte posée par-dessus peut l'intercepter ; le corps de sa propre carte, jamais.
  await expect(page.locator('.pin-info').first()).toBeVisible();
  const misses = await page.evaluate(() => {
    const bad: string[] = [];
    let checked = 0;
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('.pin-info'))) {
      const b = el.getBoundingClientRect();
      const x = b.left + b.width / 2, y = b.top + b.height / 2;
      if (x < 20 || y < 20 || x > innerWidth - 20 || y > innerHeight - 20) continue;
      if (!el.contains(document.elementFromPoint(x, y))) continue; // « i » caché par une autre carte
      checked++;
      const card = el.closest('.pin-card');
      for (const [dx, dy] of [[14, 0], [-14, 0], [0, 14], [0, -14]] as const) {
        const hit = document.elementFromPoint(x + dx, y + dy);
        if (hit && hit !== el && !el.contains(hit) && hit.closest('.pin-card') === card) bad.push(`${el.getAttribute('aria-label')} ${dx},${dy}`);
      }
    }
    return { bad, checked };
  });
  expect(misses.checked, 'au moins une carte du tableau vérifiée').toBeGreaterThan(0);
  expect(misses.bad, 'zone de toucher du « i » élargie').toEqual([]);
});
