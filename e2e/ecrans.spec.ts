import { expect, test, type Page } from '@playwright/test';
import { seedToCode } from '../src/core/rng';
import type { GameState } from '../src/engine/game';

/**
 * Compléments au parcours principal : tous les écrans restants, la mise en page
 * sans débordement horizontal (mobile compris), le tableau de liège au doigt,
 * et la résistance à une sauvegarde corrompue.
 */
const SEED = 9001;

async function state(page: Page): Promise<GameState> {
  return page.evaluate(() => {
    const k = (window as unknown as { __KEVNOIR__: { store: { get(): { game: unknown } } } }).__KEVNOIR__;
    return JSON.parse(JSON.stringify(k.store.get().game));
  });
}

async function noHorizontalOverflow(page: Page, where: string) {
  const { scroll, width } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, width: window.innerWidth }));
  expect(scroll, `débordement horizontal : ${where}`).toBeLessThanOrEqual(width);
}

async function openCase(page: Page, opts: { reducedMotion?: boolean } = {}) {
  await page.goto('/');
  await page.getByRole('button', { name: /Rouvrir un dossier/ }).click();
  await page.getByLabel('Code du dossier').fill(seedToCode(SEED));
  await page.getByRole('button', { name: /Ouvrir le dossier/ }).click();
  await expect(page.locator('.dossier')).toBeVisible();
  const readAll = page.getByRole('button', { name: 'Tout lire' });
  if (opts.reducedMotion) {
    // Animations réduites : le dossier s'affiche d'un coup, le bouton « Tout lire » n'existe jamais.
    await expect(readAll).toHaveCount(0);
  } else {
    await readAll.click();
  }
  await page.locator('[data-testid="commencer"]').click();
  await expect(page.locator('.postcards')).toBeVisible();
}

test('tous les écrans s’affichent sans erreur ni débordement', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('.logo-word')).toHaveText('Kevnoir');
  await noHorizontalOverflow(page, 'titre');

  // Réglages : un réglage modifié survit au rechargement.
  await page.getByRole('button', { name: 'Réglages' }).click();
  await expect(page.locator('.paper-panel h2')).toHaveText('Réglages');
  await noHorizontalOverflow(page, 'réglages');
  const reduced = page.locator('label.setting', { hasText: 'Animations réduites' }).locator('input');
  await reduced.check();
  await page.getByRole('button', { name: '← Retour' }).click();
  await page.evaluate(() => (window as unknown as { __KEVNOIR__: { store: { flush(): void } } }).__KEVNOIR__.store.flush());
  await page.reload();
  await page.getByRole('button', { name: 'Réglages' }).click();
  await expect(page.locator('label.setting', { hasText: 'Animations réduites' }).locator('input')).toBeChecked();
  await page.getByRole('button', { name: '← Retour' }).click();

  // Archives vides.
  await page.getByRole('button', { name: 'Archives' }).click();
  await noHorizontalOverflow(page, 'archives');
  await page.getByRole('button', { name: /Retour/ }).first().click();

  // Enquête : chaque onglet du dock (les animations réduites restent actives).
  await openCase(page, { reducedMotion: true });
  await noHorizontalOverflow(page, 'ville');
  const g = await state(page);
  await page.locator(`[data-loc="${g.cf.crimeScene}"]`).click();
  await expect(page.locator('.scene-canvas')).toBeVisible();
  await noHorizontalOverflow(page, 'scène');
  for (const tab of ['suspects', 'tableau', 'carnet', 'accuser'] as const) {
    await page.locator(`[data-nav="${tab}"]`).click();
    await expect(page.locator(`[data-nav="${tab}"]`)).toHaveClass(/is-active/);
    await noHorizontalOverflow(page, tab);
  }
  await page.locator('[data-nav="suspects"]').click();
  await page.locator(`[data-person="${g.cf.suspects[0]!.id}"]`).click();
  await expect(page.locator('.interro')).toBeVisible();
  await noHorizontalOverflow(page, 'interrogatoire');

  // Le carnet compte la pièce trouvée d'office (rapport du légiste) et le suspect entendu.
  await page.locator('[data-nav="carnet"]').click();
  await expect(page.locator('.notebook .view-head p')).toContainText('1/4 suspects entendus');
  expect(errors).toEqual([]);
});

test('tableau de liège : relier et déplacer les cartes au doigt (ou à la souris)', async ({ page, hasTouch, browserName }) => {
  await openCase(page);
  const g = await state(page);
  // Deux cartes au tableau : le rapport du légiste et un suspect interrogé.
  await page.locator('[data-nav="suspects"]').click();
  await page.locator(`[data-person="${g.cf.suspects[1]!.id}"]`).click();
  await page.locator('[data-nav="tableau"]').click();
  const autopsy = page.locator('[data-card="clue:autopsie"]');
  const person = page.locator(`[data-card="person:${g.cf.suspects[1]!.id}"]`);
  await expect(person).toBeVisible();

  // Tendre un fil : toucher une carte puis l'autre.
  if (hasTouch) {
    await autopsy.tap({ position: { x: 60, y: 60 } });
    await person.tap({ position: { x: 60, y: 70 } });
  } else {
    await autopsy.click({ position: { x: 60, y: 60 } });
    await person.click({ position: { x: 60, y: 70 } });
  }
  await expect(page.locator('.thread-tag')).toHaveCount(1);
  expect((await state(page)).board.threads).toHaveLength(1);

  // Glisser la carte du légiste de 120 px vers la droite et 80 px vers le bas.
  const before = (await state(page)).board.cards.find((c) => c.id === 'clue:autopsie')!;
  const box = (await autopsy.boundingBox())!;
  const sx = box.x + 60;
  const sy = box.y + 60;
  if (hasTouch && browserName === 'chromium') {
    // Vrais événements tactiles (et donc pointerType « touch ») via le protocole Chrome.
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number, y: number) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    await touch('touchStart', sx, sy);
    for (let i = 1; i <= 10; i++) await touch('touchMove', sx + i * 12, sy + i * 8);
    await touch('touchEnd', sx + 120, sy + 80);
  } else {
    await page.mouse.move(sx, sy);
    await page.mouse.down();
    await page.mouse.move(sx + 120, sy + 80, { steps: 10 });
    await page.mouse.up();
  }
  await expect.poll(async () => (await state(page)).board.cards.find((c) => c.id === 'clue:autopsie')!.x).toBeGreaterThan(before.x);
  const after = (await state(page)).board.cards.find((c) => c.id === 'clue:autopsie')!;
  expect(after.y).toBeGreaterThan(before.y);
  // Un glisser n'est pas un toucher : aucun fil supplémentaire, aucune carte sélectionnée.
  expect((await state(page)).board.threads).toHaveLength(1);
  await expect(page.locator('.pin-card.is-selected')).toHaveCount(0);
});

test('une sauvegarde corrompue ne casse pas le jeu', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('corrompu')) {
      localStorage.setItem('kevnoir.save', '{"v":3,"data":{"settings":');
      sessionStorage.setItem('corrompu', '1');
    }
  });
  await page.goto('/');
  await expect(page.locator('.logo-word')).toHaveText('Kevnoir');
  await expect(page.getByText('Sauvegarde illisible')).toBeVisible();
  await page.getByRole('button', { name: /Nouvelle affaire/ }).click();
  await page.locator('[data-difficulty="inspecteur"]').click();
  await expect(page.locator('.dossier')).toBeVisible();
  expect(errors).toEqual([]);
});
