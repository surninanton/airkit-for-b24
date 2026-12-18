import { test } from '@playwright/test';
import { defineStable } from './chat-templates-stable.shared';

// Chromium в Playwright прячет полосы (--hide-scrollbars): включаем обычные, как у пользователя с мышью
test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });
defineStable('постоянные полосы', true);
