import { expect, test, type Page } from '@playwright/test';
import { seedToCode } from '../src/core/rng';
import type { GameState } from '../src/engine/game';

/**
 * Accessibilité clavier : une enquête se mène sans souris ni doigt (Tab, Entrée, Échap, flèches).
 * Après chaque changement d'écran ou d'onglet, le focus reste dans le nouveau contenu ; les fenêtres
 * gardent le focus, se ferment avec Échap et le rendent à un endroit utile.
 */
const SEED = 9001;

async function state(page: Page): Promise<GameState> {
  return page.evaluate(() => {
    const k = (window as unknown as { __KEVNOIR__: { store: { get(): { game: unknown } } } }).__KEVNOIR__;
    return JSON.parse(JSON.stringify(k.store.get().game));
  });
}

/** L'élément actif correspond-il au sélecteur CSS (et contient-il le texte, s'il est donné) ? */
const focusedMatches = (page: Page, sel: string, text = '') =>
  page.evaluate(([s, t]) => {
    const a = document.activeElement;
    return !!a && a.matches(s!) && (a.textContent ?? '').includes(t!);
  }, [sel, text]);

/** Appuie sur Tab jusqu'à atteindre un élément qui correspond au sélecteur. */
async function tabTo(page: Page, sel: string, text = '', max = 80) {
  for (let i = 0; i < max; i++) {
    if (await focusedMatches(page, sel, text)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error(`Tab n'atteint pas ${sel} ${text}`);
}

async function expectFocus(page: Page, sel: string, text = '') {
  await expect.poll(() => focusedMatches(page, sel, text), { message: `focus attendu sur ${sel} ${text}` }).toBe(true);
}

test('enquête au clavier : menus, fouille, confrontation, tableau et accusation', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('.logo-word')).toHaveText('Gazette Noire');

  // Rouvrir un dossier par son code, puis choisir le grade : le focus suit chaque panneau.
  await tabTo(page, '.rubrique', 'Rouvrir un dossier');
  await page.keyboard.press('Enter');
  await tabTo(page, '.code-input');
  await page.keyboard.type(seedToCode(SEED));
  await page.keyboard.press('Enter');
  await expect(page.locator('.panel-title')).toHaveText(`Dossier ${seedToCode(SEED)}`);
  await tabTo(page, '[data-difficulty="commissaire"]');
  await page.keyboard.press('Enter');
  await expect(page.locator('.dossier')).toBeVisible();
  // « Ouvrir l'enquête » est là dès l'ouverture du dossier et reçoit le focus : Entrée suffit.
  await expectFocus(page, '[data-testid="commencer"]');
  await page.keyboard.press('Enter');
  await expect(page.locator('.postcards')).toBeVisible();
  // Le focus n'est pas retombé sur <body> : il est sur le contenu de l'enquête.
  await expectFocus(page, 'main.stage');

  // Ville → scène du crime → fouille : la révélation prend le focus, Échap la ferme.
  const g = await state(page);
  await tabTo(page, `[data-loc="${g.cf.crimeScene}"]`);
  await page.keyboard.press('Enter');
  await expect(page.locator('.scene-canvas')).toBeVisible();
  await tabTo(page, '.hotspot:not([disabled])');
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expectFocus(page, '[data-testid="fermer-revelation"]');
  // Tab ne sort pas de la fenêtre.
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  // Le recoin fouillé est désactivé : le focus passe au prochain recoin à fouiller.
  await expectFocus(page, '.hotspot:not([disabled])');
  expect((await state(page)).searched.length).toBe(1);

  // Suspects → interrogatoire → confrontation annulée avec Échap : le focus revient sur « Confronter ».
  await tabTo(page, '[data-nav="suspects"]');
  await page.keyboard.press('Enter');
  await expectFocus(page, 'main.stage');
  const first = g.cf.suspects[0]!.id;
  await tabTo(page, `[data-person="${first}"]`);
  await page.keyboard.press('Enter');
  await expect(page.locator('.interro')).toBeVisible();
  await tabTo(page, '.chip-confront');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Choisir un élément à opposer' })).toBeVisible();
  await expectFocus(page, '.evidence');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expectFocus(page, '.chip-confront');

  // Tableau : Entrée tend un fil, Échap le lâche, les flèches déplacent la carte, deux Entrée relient.
  await tabTo(page, '[data-nav="tableau"]');
  await page.keyboard.press('Enter');
  await expect(page.locator('.pin-card').first()).toBeVisible();
  await tabTo(page, '.pin-card');
  const cardId = await page.evaluate(() => document.activeElement?.getAttribute('data-card') ?? '');
  const x0 = (await state(page)).board.cards.find((c) => c.id === cardId)!.x;
  await page.keyboard.press('Enter');
  await expect(page.locator('.pin-card.is-selected')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(page.locator('.pin-card.is-selected')).toHaveCount(0);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await state(page)).board.cards.find((c) => c.id === cardId)!.x).toBeCloseTo(x0 + 0.04, 5);
  await expectFocus(page, `[data-card="${cardId}"]`);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab'); // bouton « i » de la carte
  await tabTo(page, `.pin-card:not([data-card="${cardId}"])`);
  await page.keyboard.press('Enter');
  await expect(page.locator('.thread-tag')).toHaveCount(1);

  // Accusation : la confirmation met le focus sur « Réfléchir encore » (le choix sans risque).
  await tabTo(page, '[data-nav="accuser"]');
  await page.keyboard.press('Enter');
  await tabTo(page, `[data-accuse-person="${first}"]`);
  await page.keyboard.press('Enter');
  await tabTo(page, '[data-accuse-weapon]');
  await page.keyboard.press('Enter');
  await tabTo(page, '[data-accuse-motive]');
  await page.keyboard.press('Enter');
  await tabTo(page, '[data-testid="accuser"]');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Confirmer l’accusation' })).toBeVisible();
  await expectFocus(page, '.link-btn', 'Réfléchir encore');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expectFocus(page, '[data-testid="accuser"]');
  expect((await state(page)).status).toBe('enquete');
  expect(errors).toEqual([]);
});

test('dossier partagé : le code se rouvre au grade choisi ; une affaire en cours est signalée', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Nouvelle affaire/ }).click();
  await page.locator('[data-difficulty="inspecteur"]').click();
  await expect(page.locator('.dossier')).toBeVisible();
  const enCours = (await state(page)).cf.code;
  await page.evaluate(() => (window as unknown as { __KEVNOIR__: { store: { go(s: string): void } } }).__KEVNOIR__.store.go('titre'));

  await page.getByRole('button', { name: /Rouvrir un dossier/ }).click();
  await page.getByLabel('Code du dossier').fill(seedToCode(SEED));
  await page.getByRole('button', { name: /Ouvrir le dossier/ }).click();
  await expect(page.locator('.panel-warn')).toHaveText(`L’affaire en cours (${enCours}) sera abandonnée.`);
  await page.locator('[data-difficulty="legende"]').click();
  await expect(page.locator('.dossier-tab')).toContainText('Légende');
  const g = await state(page);
  expect(g.cf.code).toBe(seedToCode(SEED));
  expect(g.difficulty).toBe('legende');

  // Retour depuis le choix du grade : le code n'est pas gardé pour une « Nouvelle affaire ».
  await page.evaluate(() => (window as unknown as { __KEVNOIR__: { store: { go(s: string): void } } }).__KEVNOIR__.store.go('titre'));
  await page.getByRole('button', { name: /Rouvrir un dossier/ }).click();
  await page.getByLabel('Code du dossier').fill(seedToCode(SEED));
  await page.getByRole('button', { name: /Ouvrir le dossier/ }).click();
  await page.getByRole('button', { name: '← Retour' }).click();
  await page.getByRole('button', { name: /Nouvelle affaire/ }).click();
  await expect(page.locator('.panel-title')).toHaveText('Votre grade');
  await page.locator('[data-difficulty="inspecteur"]').click();
  expect((await state(page)).cf.code).not.toBe(seedToCode(SEED));
});

test('Échap revient en arrière : sous-menus du titre, réglages, archives', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.logo-word')).toHaveText('Gazette Noire');
  const menu = page.getByRole('navigation', { name: 'Menu principal' });

  await page.getByRole('button', { name: /Nouvelle affaire/ }).click();
  await expect(page.getByRole('group', { name: 'Choisir la difficulté' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeVisible();

  await page.getByRole('button', { name: /Rouvrir un dossier/ }).click();
  await page.getByLabel('Code du dossier').fill('K7Q');
  await page.keyboard.press('Escape');
  await expect(menu).toBeVisible();

  // Réglages : Échap annule d'abord la confirmation d'effacement, puis revient au titre.
  await page.getByRole('button', { name: 'Réglages' }).click();
  await page.getByRole('button', { name: 'Effacer', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Confirmer' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Confirmer' })).toHaveCount(0);
  await expect(page.locator('.paper-panel h2')).toHaveText('Réglages');
  await page.keyboard.press('Escape');
  await expect(menu).toBeVisible();

  await page.getByRole('button', { name: 'Archives' }).click();
  await expect(page.locator('.paper-panel')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeVisible();
  // Au menu, Échap ne fait rien (pas d'écran vide, pas d'erreur).
  await page.keyboard.press('Escape');
  await expect(menu).toBeVisible();
});
