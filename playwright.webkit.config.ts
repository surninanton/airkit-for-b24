import { defineConfig, devices } from '@playwright/test';

// Временная конфигурация: прогон мобильных тестов в WebKit (iPhone) — проверка iOS-специфики касаний
const PORT = 5199;
process.env.TZ ??= 'Europe/Moscow';

export default defineConfig({
  testDir: 'tests',
  reporter: [['list']],
  use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure', locale: 'ru-RU', timezoneId: 'Europe/Moscow' },
  webServer: {
    command: `npx vite demo --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/index.html`,
    reuseExistingServer: true,
    timeout: 60_000,
  },
  projects: [
    { name: 'mobile', use: { ...devices['iPhone 13'], viewport: { width: 390, height: 844 } } },
  ],
});
