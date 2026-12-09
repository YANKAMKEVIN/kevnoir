import { expect, test } from '@playwright/test';

/**
 * Préférences de l'appareil et sauvegardes venues d'ailleurs :
 * - « Animations : selon l'appareil » suit le réglage « réduire les animations » du système, même en cours de route,
 *   et le choix explicite du joueur (réduites / complètes) passe avant ;
 * - une sauvegarde écrite par une version plus récente du jeu n'est jamais écrasée.
 */

const reducedClass = (page: import('@playwright/test').Page) =>
  page.evaluate(() => document.documentElement.classList.contains('reduced-motion'));

test('les animations suivent la préférence du système, sauf choix explicite', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('.logo-word')).toHaveText('Gazette Noire');

  // Partie neuve, appareil en « réduire les animations » : pas de pluie animée, dossier affiché d'un coup.
  await expect.poll(() => reducedClass(page)).toBe(true);
  await expect(page.locator('canvas.rain')).toHaveCount(0);

  // Le système change d'avis pendant que le jeu est ouvert : le jeu suit sans rechargement.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect.poll(() => reducedClass(page)).toBe(false);
  await expect(page.locator('canvas.rain')).toHaveCount(1);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(() => reducedClass(page)).toBe(true);

  // Les réglages disent ce que l'appareil demande.
  await page.getByRole('button', { name: 'Réglages' }).click();
  const setting = page.locator('label.setting', { hasText: 'Animations' });
  const select = setting.locator('select');
  await expect(select).toHaveValue('auto');
  await expect(setting).toContainText('appareil : réduites');

  // « Complètes » l'emporte sur le système…
  await select.selectOption('completes');
  await expect.poll(() => reducedClass(page)).toBe(false);
  await expect(setting).not.toContainText('appareil :');
  // … et « Réduites » aussi, dans l'autre sens.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await select.selectOption('reduites');
  await expect.poll(() => reducedClass(page)).toBe(true);

  // Le choix survit au rechargement.
  await page.evaluate(() => (window as unknown as { __KEVNOIR__: { store: { flush(): void } } }).__KEVNOIR__.store.flush());
  await page.reload();
  await expect.poll(() => reducedClass(page)).toBe(true);
  await page.getByRole('button', { name: 'Réglages' }).click();
  await expect(page.locator('label.setting', { hasText: 'Animations' }).locator('select')).toHaveValue('reduites');

  // Retour à « Selon l'appareil » : l'appareil ne demande rien, les animations reviennent.
  await page.locator('label.setting', { hasText: 'Animations' }).locator('select').selectOption('auto');
  await expect.poll(() => reducedClass(page)).toBe(false);
  await expect(page.locator('label.setting', { hasText: 'Animations' })).toContainText('appareil : complètes');
  await page.getByRole('button', { name: '← Retour' }).click();

  // Dossier ouvert avec le système en « réduire » : affiché d'un seul coup, sans « Tout lire ».
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('button', { name: /Nouvelle affaire/ }).click();
  await page.locator('[data-difficulty="inspecteur"]').click();
  await expect(page.locator('.dossier')).toBeVisible();
  await expect(page.locator('[data-testid="commencer"]')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Tout lire' })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('une sauvegarde d’une version plus récente du jeu n’est jamais écrasée', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const future = JSON.stringify({ v: 99, savedAt: '2027-01-01T00:00:00.000Z', checksum: 'x', data: { progression: 'précieuse' } });
  await page.addInitScript((text) => {
    if (!sessionStorage.getItem('pose')) {
      localStorage.setItem('kevnoir.save', text);
      sessionStorage.setItem('pose', '1');
    }
  }, future);
  await page.goto('/');
  await expect(page.locator('.logo-word')).toHaveText('Gazette Noire');
  await expect(page.getByText('Version plus récente', { exact: true })).toBeVisible();

  // On peut quand même jouer : une affaire commence, mais rien n'est écrit par-dessus.
  await page.getByRole('button', { name: /Nouvelle affaire/ }).click();
  await page.locator('[data-difficulty="inspecteur"]').click();
  await expect(page.locator('.dossier')).toBeVisible();
  await page.evaluate(() => (window as unknown as { __KEVNOIR__: { store: { flush(): void } } }).__KEVNOIR__.store.flush());
  expect(await page.evaluate(() => localStorage.getItem('kevnoir.save'))).toBe(future);
  await expect(page.getByText('Sauvegarde protégée', { exact: true })).toBeVisible();

  // Rechargement : la sauvegarde plus récente est toujours là, intacte.
  await page.reload();
  await expect(page.getByText('Version plus récente', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('kevnoir.save'))).toBe(future);
  expect(errors).toEqual([]);
});
