import { test, expect } from '@playwright/test';
import { open } from './helpers';

/* 2FA: таймер, otpauth, поле QR, одноразовые коды, секрет с группировкой и expiresIn */

test('таймер: кольцо и полоса, setLeft, pause/resume, onCycle на границе периода', async ({ page }) => {
  const { errors } = await open(page, '/passwords.html');
  const ring = page.locator('#totp-code .b24-secret-value__addon .b24-countdown--ring'); // кольцо — addon секрета
  await expect(ring).toHaveClass(/b24-countdown--sm/);
  await expect(ring.locator('.b24-countdown__label')).toHaveCount(0);
  await expect(page.locator('#totp-bar .b24-countdown--bar .b24-countdown__label')).toHaveText(/Коды сменятся через \d+ с/);
  const r = await page.evaluate(async () => {
    const B = (window as any).B24UI;
    const host = document.createElement('div'); document.body.append(host);
    let cycles = 0; const ticks: number[] = [];
    const c = B.createCountdown(host, { period: 30, left: 1.3, onCycle: () => cycles++, onTick: (n: number) => ticks.push(n) });
    const first = c.getLeft();
    await new Promise((r) => setTimeout(r, 1500));
    const afterCycle = { cycles, left: c.getLeft(), num: host.querySelector('.b24-countdown__num')!.textContent };
    c.setLeft(20);
    c.pause();
    const paused = c.getLeft();
    await new Promise((r) => setTimeout(r, 300));
    const stillPaused = c.getLeft();
    c.resume();
    await new Promise((r) => setTimeout(r, 300));
    const resumed = c.getLeft();
    const offset = Number(host.querySelector('.b24-countdown__value')!.getAttribute('stroke-dashoffset'));
    c.destroy();
    return { first, afterCycle, paused, stillPaused, resumed, ticks: ticks.slice(0, 2), offset };
  });
  expect(r.first).toBeGreaterThan(1.2); expect(r.first).toBeLessThanOrEqual(1.31);
  expect(r.afterCycle.cycles).toBe(1);
  expect(r.afterCycle.left).toBeGreaterThan(29); // ушли на новый круг
  expect(r.paused).toBeCloseTo(20, 2);
  expect(r.stillPaused).toBe(r.paused); // на паузе не меняется
  expect(r.resumed).toBeLessThan(20); expect(r.resumed).toBeGreaterThan(19.5);
  expect(r.ticks).toEqual([2, 1]);
  expect(r.offset).toBeGreaterThan(0); // кольцо частично «съедено»
  expect(errors()).toEqual([]);
});

test('parseOtpAuth, groupDigits; секрет: группировка цифр, копирование без пробела, expiresIn по внешнему времени', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const { errors } = await open(page, '/passwords.html');
  const r = await page.evaluate(() => {
    const B = (window as any).B24UI;
    return {
      a: B.parseOtpAuth('otpauth://totp/Example%20Corp:user@example.com?secret=jbsw y3dp ehpk3pxp&issuer=Example%20Corp&digits=6&period=30&algorithm=sha1'),
      b: B.parseOtpAuth('otpauth://hotp/Acme?secret=ABC&counter=5'),
      c: B.parseOtpAuth('https://example.com'), d: B.parseOtpAuth('otpauth://totp/x?issuer=y'),
      g: [B.groupDigits('123456'), B.groupDigits('12345678'), B.groupDigits('1234567'), B.groupDigits('abc')],
    };
  });
  expect(r.a).toEqual({ type: 'totp', label: 'Example Corp:user@example.com', issuer: 'Example Corp', account: 'user@example.com', secret: 'JBSWY3DPEHPK3PXP', algorithm: 'SHA1', digits: 6, period: 30 });
  expect(r.b).toEqual({ type: 'hotp', label: 'Acme', account: 'Acme', secret: 'ABC', counter: 5 }); // без «Issuer:» и ?issuer — только аккаунт
  expect(r.c).toBeNull(); expect(r.d).toBeNull();
  expect(r.g).toEqual(['123 456', '1234 5678', '1234 567', 'abc']);
  // код TOTP в демо: маска «••• •••», показ группами, копия без пробела, срок — до границы периода
  const sv = page.locator('#totp-code .b24-secret-value');
  await expect(sv.locator('.b24-secret-value__text')).toHaveText('••• •••');
  await sv.locator('.b24-secret-value__reveal').click();
  await expect(sv.locator('.b24-secret-value__text')).toHaveText(/^\d{3} \d{3}$/);
  const shown = (await sv.locator('.b24-secret-value__text').textContent())!;
  const left = await page.evaluate(() => (window as any).__totp.ring.getLeft());
  await expect(sv.locator('.b24-secret-value__status')).toHaveText(new RegExp(`Скроется через (${Math.ceil(left)}|${Math.ceil(left) - 1}|${Math.ceil(left) + 1}) с`));
  await sv.locator('.b24-secret-value__copy').click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(shown.replace(' ', ''));
  // expiresIn / setExpiresIn без таймера — по performance.now()
  const exp = await page.evaluate(async () => {
    const B = (window as any).B24UI;
    const host = document.createElement('div'); document.body.append(host);
    const s = B.createSecretValue(host, { onReveal: () => '777', expiresIn: 60 });
    await s.reveal();
    const first = host.querySelector('.b24-secret-value__status')!.textContent;
    s.setExpiresIn(1.2);
    const second = host.querySelector('.b24-secret-value__status')!.textContent;
    await new Promise((r) => setTimeout(r, 2300));
    return { first, second, revealed: s.isRevealed() };
  });
  expect(exp.first).toBe('Скроется через 60 с');
  expect(exp.second).toBe('Скроется через 2 с');
  expect(exp.revealed).toBe(false);
  expect(errors()).toEqual([]);
});

test('поле QR: ручной ввод, вставка текста, свой decoder, подсказка без распознавателя, событие b24:qr-result', async ({ page }) => {
  const { errors } = await open(page, '/passwords.html');
  const qr = page.locator('#qr-input .b24-qr-input');
  await qr.locator('input.b24-input').fill('otpauth://totp/Pizza:kassa@example.com?secret=ORSXG5A&issuer=Pizza');
  await qr.locator('input.b24-input').press('Enter');
  await expect(page.locator('#qr-out')).toHaveText('manual: totp · Pizza · kassa@example.com · секрет ORSX…');
  await expect(qr.locator('.b24-qr-input__status')).toHaveText('Распознано: Pizza · kassa@example.com');
  // вставка текста на поле (фокус на контейнере)
  await qr.focus();
  await page.evaluate(() => {
    const dt = new DataTransfer(); dt.setData('text/plain', 'otpauth://totp/Other?secret=MFRGG');
    document.querySelector('#qr-input .b24-qr-input')!.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true }));
  });
  await expect(page.locator('#qr-out')).toHaveText(/^paste: totp · — · Other/);
  // свой decoder и событие; без BarcodeDetector и decoder — подсказка
  const r = await page.evaluate(async () => {
    const B = (window as any).B24UI;
    const host = document.createElement('div'); document.body.append(host);
    const events: any[] = [];
    host.addEventListener('b24:qr-result', (e: any) => events.push(e.detail));
    const q = B.initQrInput(host, { onResult: () => {}, decoder: () => 'otpauth://totp/D?secret=GEZDG' });
    const c = document.createElement('canvas'); c.width = 4; c.height = 4;
    const blob: Blob = await new Promise((r) => c.toBlob((b) => r(b!)));
    const file = new File([blob], 'qr.png', { type: 'image/png' });
    const input = host.querySelector('input[type=file]') as HTMLInputElement;
    const dt = new DataTransfer(); dt.items.add(file); input.files = dt.files; input.dispatchEvent(new Event('change'));
    await new Promise((r) => setTimeout(r, 300));
    const saved = (window as any).BarcodeDetector; (window as any).BarcodeDetector = undefined;
    const host2 = document.createElement('div'); document.body.append(host2);
    const q2 = B.initQrInput(host2, { onResult: () => {} });
    const noDecoder = { can: q2.canDecode(), hint: host2.querySelector('.b24-qr-input__hint')!.textContent, cls: host2.querySelector('.b24-qr-input')!.className };
    (window as any).BarcodeDetector = saved;
    return { can: q.canDecode(), events: events.map((e) => [e.source, e.otp?.issuer ?? e.otp?.label, e.text]), status: host.querySelector('.b24-qr-input__status')!.textContent, noDecoder };
  });
  expect(r.can).toBe(true);
  expect(r.events).toEqual([['file', 'D', 'otpauth://totp/D?secret=GEZDG']]);
  expect(r.status).toBe('Распознано: D');
  expect(r.noDecoder.can).toBe(false);
  expect(r.noDecoder.hint).toBe('Браузер не распознаёт QR — вставьте ссылку otpauth:// или секрет вручную');
  expect(r.noDecoder.cls).toContain('is-nodecoder');
  expect(errors()).toEqual([]);
});

test('одноразовые коды: счётчик и предупреждение, маска и «Показать», «Взять» и «Использован», зачёркнутые с «кем · когда · как», история наборов', async ({ page }) => {
  const { errors } = await open(page, '/passwords.html');
  const list = page.locator('#code-list .b24-codes');
  await expect(list.locator('.b24-badge')).toHaveText('Осталось 3 из 5');
  await expect(list).toHaveClass(/is-low/); // threshold 3
  await expect(list.locator('.b24-codes__warn')).toContainText('Кодов мало');
  const used = page.locator('#code-list .b24-codes > .b24-codes__list .b24-codes__item.is-used'); // без истории
  await expect(used).toHaveCount(2);
  await expect(used.first().locator('.b24-codes__meta')).toContainText('Анна Выдумкина');
  await expect(used.first().locator('.b24-codes__meta')).toContainText('вход с телефона');
  await expect(list.locator('[data-id="c5"] .b24-codes__code')).toHaveText('4471 0928'); // masked: false
  await expect(list.locator('[data-id="c3"] .b24-codes__code')).toHaveClass(/is-masked/);
  await expect(list.locator('[data-id="c3"]').getByRole('button', { name: 'Показать' })).toHaveCount(0); // revealFree: false — свободные без code не показываются
  await expect(list.locator('.b24-codes__mark').first()).toHaveText('Отметить');
  await expect(list.locator('.b24-codes__mark').first()).toHaveAttribute('title', 'Отметить использованным');
  await list.locator('[data-id="c4"]').getByRole('button', { name: 'Отметить' }).click();
  await expect(list.locator('[data-id="c4"]')).toHaveClass(/is-used/);
  await expect(list.locator('[data-id="c4"] .b24-codes__meta')).toContainText('Вы');
  await expect(list.locator('.b24-badge')).toHaveText('Осталось 2 из 5');
  await list.locator('.b24-codes__take-next').click(); // takeMode 'next': первый свободный — c3
  await expect(list.locator('[data-id="c3"]')).toHaveClass(/is-used/);
  await expect(list.locator('.b24-badge')).toHaveText('Осталось 1 из 5');
  await expect(list.locator('[data-id="c3"] .b24-codes__meta')).toContainText('взят в карточке');
  // история свёрнута
  const sets = list.locator('details.b24-codes__sets');
  await expect(sets).not.toHaveAttribute('open', '');
  await expect(sets.locator('summary .b24-counter')).toHaveText('1');
  await sets.locator('summary').click();
  await expect(sets.locator('.b24-codes__item.is-revoked')).toHaveCount(2);
  await expect(sets.locator('.b24-codes__item.is-revoked .b24-codes__meta').first()).toHaveText('Отменён');
  await expect(sets.locator('.b24-codes__set-head')).toContainText('Иван Примеров');
  // все использованы — danger
  await page.evaluate(() => (window as any).__codes.setItems([{ id: 'x', label: '№1', state: 'used' }], { total: 1 }));
  await expect(list.locator('.b24-badge')).toHaveText('Осталось 0 из 1');
  await expect(list.locator('.b24-badge')).toHaveClass(/b24-badge--danger/);
  await expect(list.locator('.b24-codes__warn')).toContainText('закончились');
  expect(errors()).toEqual([]);
});

test('0.121: revealUsed и takeMode next; setLeft через границу — onCycle; секрет с countdown прячется на границе до onCycle', async ({ page }) => {
  const { errors } = await open(page, '/passwords.html');
  const list = page.locator('#code-list .b24-codes');
  // использованные — «Показать» есть (revealUsed), «Взять» в строках нет, в шапке одна кнопка
  const c1 = page.locator('#code-list .b24-codes > .b24-codes__list [data-id="c1"]');
  await expect(c1.getByRole('button', { name: 'Показать' })).toHaveCount(1);
  await expect(list.locator('.b24-codes__take')).toHaveCount(0);
  const takeNext = list.locator('.b24-codes__take-next');
  await expect(takeNext).toHaveText('Взять код');
  await takeNext.click();
  await expect(list.locator('[data-id="c3"]')).toHaveClass(/is-used/);
  await expect(list.locator('.b24-badge')).toHaveText('Осталось 2 из 5');
  await c1.getByRole('button', { name: 'Показать' }).click();
  await expect(list.locator('[data-id="c1"] .b24-codes__code')).toHaveText(/^\d{4} \d{4}$/);
  const r = await page.evaluate(async () => {
    const B = (window as any).B24UI;
    const host = document.createElement('div'); document.body.append(host);
    let cycles = 0;
    const c = B.createCountdown(host, { period: 30, left: 5, onCycle: () => cycles++ });
    c.setLeft(4.8); const a = cycles;          // уточнение — не цикл
    c.setLeft(29); const b = cycles;           // перескочили границу — цикл
    c.setLeft(0); const c0 = { cycles, left: c.getLeft() }; // ровно на границе — начало периода
    const c2 = B.createCountdown(document.createElement('div'), { period: 30, left: 5, cycleOnSetLeft: false, onCycle: () => cycles++ });
    c2.setLeft(29); const d = cycles;
    // секрет с countdown: прячется на границе, событие приходит до onCycle
    const sh = document.createElement('div'); document.body.append(sh);
    const order: string[] = [];
    const ring = B.createCountdown(document.createElement('div'), { period: 30, left: 10, onCycle: () => order.push('onCycle') });
    const s = B.createSecretValue(sh, { onReveal: () => '123456', group: 'digits', countdown: ring, onHide: () => order.push('hide') });
    await s.reveal();
    const status = sh.querySelector('.b24-secret-value__status')!.textContent;
    ring.setLeft(25); // перескок — цикл
    const hidden = !s.isRevealed();
    c.destroy(); c2.destroy(); ring.destroy(); s.destroy();
    return { a, b, c0, d, status, order, hidden };
  });
  expect(r.a).toBe(0); expect(r.b).toBe(1);
  expect(r.c0.cycles).toBe(2); expect(r.c0.left).toBeGreaterThan(29.5);
  expect(r.d).toBe(2);
  expect(r.status).toBe('Скроется через 10 с');
  expect(r.order).toEqual(['hide', 'onCycle']);
  expect(r.hidden).toBe(true);
  expect(errors()).toEqual([]);
});
