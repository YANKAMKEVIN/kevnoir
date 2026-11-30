import { defineConfig, devices } from '@playwright/test';

// Port configurable (PORT=5xxx) pour ne pas entrer en collision avec d'autres serveurs locaux.
const PORT = Number(process.env.PORT ?? 4173);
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
    { name: 'ordinateur', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
});
