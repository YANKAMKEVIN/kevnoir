import { defineConfig, devices } from '@playwright/test';

// Machine partagée : port tiré au hasard entre 5200 et 5999 (ou PORT=5xxx). Il est écrit dans l'environnement
// pour que les processus de test, qui relisent cette configuration, visent le même serveur.
process.env.PORT ??= String(5200 + Math.floor(Math.random() * 800));
const PORT = Number(process.env.PORT);
const BASE = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: './e2e',
  timeout: 240_000,
  expect: {
    timeout: 10_000,
    // Captures comparées (e2e/captures.spec.ts) : tolérance faible, pour les écarts d'anticrénelage
    // entre machines, pas pour un changement visible.
    toHaveScreenshot: { maxDiffPixelRatio: 0.01, threshold: 0.2, animations: 'disabled', caret: 'hide', scale: 'css' },
  },
  snapshotPathTemplate: '{testDir}/captures/{projectName}/{arg}{ext}',
  fullyParallel: false,
  workers: process.env.CI ? 1 : 2,
  // Pas de nouvelle tentative : un test instable est un bug à corriger, pas à masquer.
  retries: 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: BASE,
    trace: 'off',
    screenshot: 'only-on-failure',
    // Rendu des polices identique d'une machine à l'autre (captures comparées).
    launchOptions: { args: ['--font-render-hinting=none'] },
  },
  webServer: {
    command: `npx vite preview --port ${PORT} --strictPort`,
    url: BASE,
    // Machine partagée : ne jamais réutiliser un serveur existant (ce pourrait être un autre jeu sur le même port).
    reuseExistingServer: false,
    timeout: 60_000,
  },
  projects: [
    // Les cibles de 44 px ne concernent que le doigt : doigt.spec.ts ne tourne que sur le téléphone.
    { name: 'ordinateur', testIgnore: /(doigt|grille)\.spec\.ts/, use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
});
