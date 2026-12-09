import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { seedToCode } from '../src/core/rng';
import { nextBotAction } from '../src/engine/bot';
import type { GameAction, GameState } from '../src/engine/game';

/**
 * Parcours complet automatisé À TRAVERS L'INTERFACE : le bot lit l'état de la partie,
 * décide sans connaître la solution (même logique que le bot moteur), puis clique
 * comme un joueur. Il prend des captures à chaque étape clé.
 */
const SEED = 4242;
const SHOTS = process.env.CAPTURES ?? '';

async function shot(page: Page, name: string) {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  await page.waitForTimeout(450);
  await page.screenshot({ path: `${SHOTS}/${test.info().project.name}_${name}.png` });
}

async function state(page: Page): Promise<GameState> {
  return page.evaluate(() => {
    const k = (window as unknown as { __KEVNOIR__: { store: { get(): { game: unknown } } } }).__KEVNOIR__;
    return JSON.parse(JSON.stringify(k.store.get().game));
  });
}

async function nav(page: Page, tab: string) {
  await page.locator(`[data-nav="${tab}"]`).click();
}

async function perform(page: Page, a: GameAction, g: GameState) {
  switch (a.t) {
    case 'travel':
      await nav(page, 'ville');
      await page.locator(`[data-loc="${a.loc}"]`).click();
      await expect(page.locator('.scene-canvas')).toBeVisible();
      break;
    case 'search':
      await page.locator(`[data-slot="${a.slot}"]`).click();
      await page.locator('[data-testid="fermer-revelation"]').click();
      break;
    case 'interrogate':
      await nav(page, 'suspects');
      await page.locator(`[data-person="${a.person}"]`).click();
      await expect(page.locator('.interro')).toBeVisible();
      break;
    case 'confront': {
      const owner = g.cf.suspects.find((s) => s.statements.some((st) => st.id === a.statement))!;
      await nav(page, 'suspects');
      await page.locator(`[data-person="${owner.id}"]`).click();
      await page.locator(`[data-statement="${a.statement}"] .chip-confront`).click();
      await page.locator(`[data-evidence="${a.evidence}"]`).click();
      await expect(page.locator(`[data-statement="${a.statement}"] .confession`)).toBeVisible();
      break;
    }
    case 'accuse':
      await nav(page, 'accuser');
      await page.locator(`[data-accuse-person="${a.accusation.culprit}"]`).click();
      await page.locator(`[data-accuse-weapon="${a.accusation.weapon}"]`).click();
      await page.locator(`[data-accuse-motive="${a.accusation.motive}"]`).click();
      await shot(page, '08_accusation');
      await page.locator('[data-testid="accuser"]').click();
      await page.locator('[data-testid="confirmer-accusation"]').click();
      break;
    default:
      throw new Error(`action inattendue ${a.t}`);
  }
}

test('enquête complète de bout en bout, jusqu’au verdict', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('.logo-word')).toHaveText('Gazette Noire');
  await shot(page, '01_titre');

  // Ouvrir un dossier précis par son code (partie reproductible).
  await page.getByRole('button', { name: /Rouvrir un dossier/ }).click();
  await page.getByLabel('Code du dossier').fill(seedToCode(SEED));
  await page.getByRole('button', { name: /Ouvrir le dossier/ }).click();
  // Le grade se choisit après le code (il change le temps et les pistes du dossier).
  await expect(page.locator('.panel-title')).toHaveText(`Dossier ${seedToCode(SEED)}`);
  await page.locator('[data-difficulty="commissaire"]').click();
  await expect(page.locator('.dossier')).toBeVisible();
  await page.getByRole('button', { name: 'Tout lire' }).click();
  await shot(page, '02_dossier');
  await page.locator('[data-testid="commencer"]').click();
  await expect(page.locator('.postcards')).toBeVisible();
  await shot(page, '03_ville');

  let steps = 0;
  const seen = new Set<string>();
  for (;;) {
    const g = await state(page);
    if (g.status === 'verdict') break;
    const a = nextBotAction(g);
    if (!a) throw new Error('le bot est bloqué');
    // Avant d'accuser : relier quelques indices au tableau, à la main.
    if (a.t === 'accuse' && !seen.has('tableau')) {
      seen.add('tableau');
      await nav(page, 'tableau');
      const cards = page.locator('.pin-card');
      await expect(cards.first()).toBeVisible();
      const persons = page.locator('.pin-card.kind-person');
      const clues = page.locator('.pin-card.kind-clue');
      const n = Math.min(3, await clues.count());
      for (let i = 0; i < n; i++) {
        await clues.nth(i).click({ position: { x: 60, y: 60 } });
        await persons.nth(i % (await persons.count())).click({ position: { x: 60, y: 70 } });
      }
      await expect(page.locator('.thread-tag').first()).toBeVisible();
      await shot(page, '07_tableau');
      continue;
    }
    await perform(page, a, g);
    steps++;
    if (a.t === 'search' && !seen.has('scene')) { seen.add('scene'); await shot(page, '04_scene'); }
    if (a.t === 'interrogate' && !seen.has('interro')) { seen.add('interro'); await shot(page, '05_interrogatoire'); }
    if (a.t === 'confront' && !seen.has('confront')) { seen.add('confront'); await shot(page, '06_contradiction'); }
    expect(steps).toBeLessThan(200);
  }

  await expect(page.locator('.gazette')).toBeVisible();
  await expect(page.locator('.gazette-headline')).toContainText(/ARRÊTÉ/);
  await shot(page, '09_verdict');
  expect(errors).toEqual([]);

  // La partie est enregistrée dans les archives.
  await page.getByRole('button', { name: 'Menu principal' }).click();
  await page.getByRole('button', { name: 'Archives' }).click();
  await expect(page.locator('.history tbody tr')).toHaveCount(1);
});

test('reprise d’une enquête après rechargement de la page', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Nouvelle affaire/ }).click();
  await page.locator('[data-difficulty="inspecteur"]').click();
  await page.getByRole('button', { name: 'Tout lire' }).click();
  await page.locator('[data-testid="commencer"]').click();
  const g = await state(page);
  await page.locator(`[data-loc="${g.cf.crimeScene}"]`).click();
  const before = (await state(page)).minute;
  await page.reload();
  await page.getByRole('button', { name: /Reprendre l’enquête/ }).click();
  await expect(page.locator('.scene-canvas')).toBeVisible();
  expect((await state(page)).minute).toBe(before);
});
