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
  // Le grade se choisit après le code (il change le temps et les pistes du dossier).
  await expect(page.locator('.panel-title')).toHaveText(`Dossier ${seedToCode(SEED)}`);
  await page.locator('[data-difficulty="commissaire"]').click();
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
  await expect(page.locator('.logo-word')).toHaveText('Gazette Noire');
  await noHorizontalOverflow(page, 'titre');

  // Réglages : un réglage modifié survit au rechargement.
  await page.getByRole('button', { name: 'Réglages' }).click();
  await expect(page.locator('.paper-panel h2')).toHaveText('Réglages');
  await noHorizontalOverflow(page, 'réglages');
  const motion = page.locator('label.setting', { hasText: 'Animations' }).locator('select');
  await expect(motion).toHaveValue('auto');
  await motion.selectOption('reduites');
  await page.getByRole('button', { name: '← Retour' }).click();
  await page.evaluate(() => (window as unknown as { __KEVNOIR__: { store: { flush(): void } } }).__KEVNOIR__.store.flush());
  await page.reload();
  await page.getByRole('button', { name: 'Réglages' }).click();
  await expect(page.locator('label.setting', { hasText: 'Animations' }).locator('select')).toHaveValue('reduites');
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

test('tableau de liège : pincer pour zoomer (deux doigts), Ctrl + molette et boutons', async ({ page, hasTouch, browserName }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await openCase(page);
  const g = await state(page);
  await page.locator('[data-nav="suspects"]').click();
  await page.locator(`[data-person="${g.cf.suspects[1]!.id}"]`).click();
  await page.locator('[data-nav="tableau"]').click();
  const board = page.locator('.board');
  const scroller = page.locator('.board-scroll');
  const autopsy = page.locator('[data-card="clue:autopsie"]');
  await expect(autopsy).toBeVisible();
  const zoom = async () => Number(await board.getAttribute('data-zoom'));
  expect(await zoom()).toBe(1);
  const cardsBefore = (await state(page)).board.cards;

  if (hasTouch && browserName === 'chromium') {
    // Vrai pincement : deux points de contact simultanés via le protocole Chrome.
    const cdp = await page.context().newCDPSession(page);
    const pinch = async (cx: number, cy: number, from: number, to: number) => {
      const pts = (d: number) => [{ x: cx - d / 2, y: cy, id: 0 }, { x: cx + d / 2, y: cy, id: 1 }];
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts(from) });
      for (let i = 1; i <= 12; i++) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pts(from + ((to - from) * i) / 12) });
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    const box = (await scroller.boundingBox())!;
    // Écarter les doigts : le tableau grossit.
    await pinch(box.x + box.width / 2, box.y + box.height / 2, 80, 160);
    await expect.poll(zoom).toBeGreaterThan(1.5);
    // Un second pincement posé en partie SUR une carte : la carte ne bouge pas et aucun fil n'est tendu.
    const card = (await autopsy.boundingBox())!;
    await pinch(card.x + card.width / 2 + 40, card.y + 40, 160, 80);
    await expect.poll(zoom).toBeLessThan(1.2);
    // Rapprocher fortement : le zoom s'arrête à sa borne basse.
    await pinch(box.x + box.width / 2, box.y + box.height / 2, 250, 20);
    await expect.poll(zoom).toBe(0.4);
  } else {
    // Pavé tactile / Ctrl + molette au-dessus du tableau.
    const box = (await scroller.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.keyboard.down('Control');
    await page.mouse.wheel(0, -200);
    await page.keyboard.up('Control');
    await expect.poll(zoom).toBeGreaterThan(1.5);
  }
  const after = (await state(page)).board;
  expect(after.threads).toHaveLength(0);
  expect(after.cards).toEqual(cardsBefore);
  await expect(page.locator('.pin-card.is-selected')).toHaveCount(0);

  // Les boutons : taille réelle, puis +, puis −, au clavier comme au doigt.
  await page.getByRole('button', { name: 'Taille réelle' }).click();
  await expect.poll(zoom).toBe(1);
  await page.getByRole('button', { name: 'Zoomer', exact: true }).click();
  await expect.poll(zoom).toBe(1.25);
  await page.getByRole('button', { name: 'Dézoomer' }).focus();
  await page.keyboard.press('Enter');
  await expect.poll(zoom).toBe(1);
  await expect(page.getByRole('button', { name: 'Taille réelle' })).toHaveText('100 %');

  // Zoomé, une carte se glisse toujours de la distance parcourue par le doigt (pas plus, pas moins).
  await page.getByRole('button', { name: 'Zoomer', exact: true }).click();
  await page.getByRole('button', { name: 'Zoomer', exact: true }).click();
  await expect.poll(zoom).toBe(1.563);
  await autopsy.scrollIntoViewIfNeeded();
  const b0 = (await autopsy.boundingBox())!;
  const sx = b0.x + 60;
  const sy = b0.y + 60;
  await page.mouse.move(sx, sy);
  await page.mouse.down();
  await page.mouse.move(sx + 100, sy + 50, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => (await autopsy.boundingBox())!.x).toBeGreaterThan(b0.x + 90);
  const b1 = (await autopsy.boundingBox())!;
  expect(Math.abs(b1.x - b0.x - 100)).toBeLessThan(6);
  expect(Math.abs(b1.y - b0.y - 50)).toBeLessThan(6);
  await noHorizontalOverflow(page, 'tableau zoomé');
  expect(errors).toEqual([]);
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
  await expect(page.locator('.logo-word')).toHaveText('Gazette Noire');
  await expect(page.getByText('Sauvegarde illisible')).toBeVisible();
  await page.getByRole('button', { name: /Nouvelle affaire/ }).click();
  await page.locator('[data-difficulty="inspecteur"]').click();
  await expect(page.locator('.dossier')).toBeVisible();
  expect(errors).toEqual([]);
});
