/* ── Двухфакторная аутентификация: таймер периода, поле «Считать QR», список одноразовых кодов ──
 * createCountdown(host, { period, left, variant: 'ring' | 'bar' })  — кольцо или полоса до смены кода; left задаёт сервер,
 *                                                                     дальше тикает по performance.now(); onCycle на границе периода
 * initQrInput(host, { onResult })                                   — «Загрузить картинку» + вставка скриншота; BarcodeDetector,
 *                                                                     иначе свой decoder или ручной ввод otpauth:// / секрета
 * parseOtpAuth(url)                                                 — разбор otpauth://totp/… → { type, label, issuer, secret, … }
 * createCodeList(host, { items, onReveal, onMark, onTake })         — одноразовые коды: «осталось N из M», использованные
 *                                                                     зачёркнуты с «кем/когда/как», история отменённых наборов
 */
import { icon } from '../icons';
import { destroyable, h, html, type Destroyable } from './dom';
import { intlLocale, t } from './i18n';

/* ── Таймер периода ───────────────────────────────────────── */

export interface CountdownOptions {
  /** период, с (30) */
  period?: number;
  /** сколько осталось до границы периода, с (по умолчанию — по часам: period - now % period) */
  left?: number;
  size?: 'sm' | 'md';
  variant?: 'ring' | 'bar';
  /** подпись рядом: «Коды сменятся через {n} с»; false — без подписи */
  label?: string | false;
  /** последние N секунд — предупреждение (красное кольцо), по умолчанию 5; 0 — выключить */
  warnAt?: number;
  /** граница периода (новый цикл); вызывается и из setLeft, если новый left перескочил границу (стал больше прежнего) */
  onCycle?: () => void;
  /** не считать перескок в setLeft за новый цикл (по умолчанию считается) */
  cycleOnSetLeft?: boolean;
  /** каждая секунда */
  onTick?: (left: number) => void;
}

export interface CountdownHandle extends Destroyable {
  element: HTMLElement;
  /** осталось, с (дробное) */
  getLeft(): number;
  /** синхронизировать с сервером */
  setLeft(left: number): void;
  pause(): void;
  resume(): void;
  paused(): boolean;
}

/**
 * Кольцо (как в Apple Passwords) или полоса, убывающие до границы периода TOTP. Тикает по performance.now(), не по setInterval,
 * поэтому не уплывает; событие b24:countdown-cycle на каждой границе.
 */
export function createCountdown(host: HTMLElement, options: CountdownOptions = {}): CountdownHandle {
  const period = Math.max(1, options.period ?? 30);
  const variant = options.variant ?? 'ring';
  const warnAt = options.warnAt ?? 5;
  const labelTpl = typeof options.label === 'string' ? options.label : 'Коды сменятся через {n} с';
  const root = h('span', { class: `b24-countdown b24-countdown--${variant} b24-countdown--${options.size ?? 'md'}`, role: 'timer', 'aria-live': 'off', 'data-b24-ready': true });
  const R = 15.5;
  const C = 2 * Math.PI * R;
  let bar: HTMLElement;
  if (variant === 'ring') {
    root.append(html(`<svg class="b24-countdown__svg" viewBox="0 0 36 36" aria-hidden="true"><circle class="b24-countdown__track" cx="18" cy="18" r="${R}"/><circle class="b24-countdown__value" cx="18" cy="18" r="${R}" stroke-dasharray="${C}" stroke-dashoffset="0"/></svg>`));
    bar = root.querySelector('.b24-countdown__value')!;
  } else {
    bar = h('span', { class: 'b24-countdown__fill' });
    root.append(h('span', { class: 'b24-countdown__track', 'aria-hidden': 'true' }, bar));
  }
  const num = h('span', { class: 'b24-countdown__num' });
  root.append(num);
  const label = options.label === false ? null : h('span', { class: 'b24-countdown__label' });
  if (label) root.append(label);
  host.append(root);

  // left в момент anchor (performance.now())
  let anchorLeft = options.left ?? period - ((Date.now() / 1000) % period);
  let anchor = performance.now();
  let paused = false;
  let raf = 0;
  let lastWhole = -1;
  const left = () => {
    const l = paused ? anchorLeft : anchorLeft - (performance.now() - anchor) / 1000;
    return ((l % period) + period) % period || (l <= 0 ? 0 : period);
  };
  const paint = () => {
    const l = left();
    const frac = l / period;
    if (variant === 'ring') bar.setAttribute('stroke-dashoffset', String(C * (1 - frac)));
    else bar.style.width = `${frac * 100}%`;
    const whole = Math.ceil(l);
    root.classList.toggle('is-warning', warnAt > 0 && l <= warnAt);
    if (whole !== lastWhole) {
      num.textContent = String(whole);
      if (label) label.textContent = t(labelTpl, { n: whole });
      root.setAttribute('aria-label', t(labelTpl, { n: whole }));
      options.onTick?.(whole);
      const crossed = lastWhole >= 0 && whole > lastWhole; // перешли границу периода
      lastWhole = whole;
      if (crossed) cycle();
    }
  };
  // событие раньше колбэка: подписчики (секрет с countdown) успевают спрятать старый код до того, как приложение покажет новый
  const cycle = () => { root.dispatchEvent(new CustomEvent('b24:countdown-cycle', { bubbles: true })); options.onCycle?.(); };
  const loop = () => { paint(); if (!paused) raf = requestAnimationFrame(loop); };
  // когда вкладка скрыта, rAF стоит — после возвращения кадр сам догонит по performance.now(); границы, пройденные в фоне, дают один onCycle
  const onVis = () => { if (document.visibilityState === 'visible' && !paused) { cancelAnimationFrame(raf); loop(); } };
  document.addEventListener('visibilitychange', onVis);
  loop();

  return Object.assign(destroyable(() => { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', onVis); root.remove(); }), {
    element: root,
    getLeft: left,
    setLeft(l: number) {
      const prev = left();
      // ровно на границе (0 или period) — это начало нового периода, без двойного цикла
      anchorLeft = l <= 0 || l >= period ? period : l;
      anchor = performance.now();
      const jumped = anchorLeft > prev + 0.5;
      lastWhole = Math.ceil(left());
      paint();
      if (jumped && options.cycleOnSetLeft !== false) cycle();
    },
    pause() { if (paused) return; anchorLeft = left(); paused = true; cancelAnimationFrame(raf); paint(); },
    resume() { if (!paused) return; anchor = performance.now(); paused = false; loop(); },
    paused: () => paused,
  });
}

/* ── otpauth:// ───────────────────────────────────────────── */

export interface OtpAuth {
  type: 'totp' | 'hotp';
  /** «Пример: user@example.com» без issuer-префикса */
  label: string;
  issuer?: string;
  account?: string;
  secret: string;
  algorithm?: string;
  digits?: number;
  period?: number;
  counter?: number;
}

/** Разбор otpauth://totp/Issuer:account?secret=…&issuer=…&digits=6&period=30; null — не otpauth. Секрет не проверяется. */
export function parseOtpAuth(text: string): OtpAuth | null {
  const m = /^otpauth:\/\/(totp|hotp)\/([^?]*)\??(.*)$/i.exec(text.trim());
  if (!m) return null;
  const params = new URLSearchParams(m[3]);
  const secret = (params.get('secret') ?? '').replace(/[\s-]/g, '').toUpperCase();
  if (!secret) return null;
  const raw = decodeURIComponent(m[2]).replace(/^\/+/, '');
  const i = raw.indexOf(':');
  const issuerFromLabel = i >= 0 ? raw.slice(0, i).trim() : undefined;
  const account = (i >= 0 ? raw.slice(i + 1) : raw).trim();
  const issuer = params.get('issuer') ?? issuerFromLabel;
  const out: OtpAuth = { type: m[1].toLowerCase() as 'totp' | 'hotp', label: raw, secret };
  if (issuer) out.issuer = issuer;
  if (account) out.account = account;
  if (params.get('algorithm')) out.algorithm = params.get('algorithm')!.toUpperCase();
  if (params.get('digits')) out.digits = Number(params.get('digits'));
  if (params.get('period')) out.period = Number(params.get('period'));
  if (params.get('counter')) out.counter = Number(params.get('counter'));
  return out;
}

/* ── Поле «Считать QR» ────────────────────────────────────── */

type Detector = { detect(src: ImageBitmapSource): Promise<Array<{ rawValue: string }>> };
type DetectorCtor = { new (o?: { formats?: string[] }): Detector; getSupportedFormats?(): Promise<string[]> };

export interface QrInputOptions {
  /** распознали: текст QR (otpauth://…) или ручной ввод */
  onResult: (text: string, meta: { source: 'file' | 'paste' | 'manual'; otp: OtpAuth | null }) => void;
  onError?: (message: string) => void;
  /** типы файлов кнопки (image/*) */
  accept?: string;
  /** вставка картинки из буфера Ctrl/⌘+V: на самом поле — всегда; true — и на всей странице, если фокус не в поле ввода */
  paste?: boolean;
  /** ручной ввод ссылки otpauth:// или секрета (true) */
  manual?: boolean;
  /** свой декодер, если BarcodeDetector недоступен (например, jsQR): вернуть текст или null */
  decoder?: (image: HTMLCanvasElement) => Promise<string | null> | string | null;
  buttonLabel?: string;
  hint?: string;
  /** принимать только otpauth:// (иначе — ошибка «В картинке нет ссылки otpauth://») */
  otpOnly?: boolean;
}

export interface QrInputHandle extends Destroyable {
  element: HTMLElement;
  /** распознать картинку программно (файл, blob, canvas) */
  decode(image: Blob | HTMLCanvasElement | ImageBitmap): Promise<string | null>;
  /** есть ли чем распознавать (BarcodeDetector или decoder) */
  canDecode(): boolean;
  setError(message: string | null): void;
}

/**
 * «Загрузить картинку» + вставка скриншота из буфера + ручной ввод. Распознаёт BarcodeDetector (Chrome, Edge, Android, macOS);
 * без него — options.decoder или подсказка «Браузер не распознаёт QR — вставьте ссылку otpauth:// или секрет вручную».
 * Событие b24:qr-result { text, otp, source }.
 */
export function initQrInput(host: HTMLElement, options: QrInputOptions): QrInputHandle {
  const Ctor = (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector;
  const detector: Detector | null = Ctor ? (() => { try { return new Ctor({ formats: ['qr_code'] }); } catch { return null; } })() : null;
  const canDecode = () => !!detector || !!options.decoder;
  const root = h('div', { class: 'b24-qr-input', tabindex: '0', 'data-b24-ready': true });
  const file = h('input', { type: 'file', accept: options.accept ?? 'image/*', hidden: true, 'aria-hidden': 'true', tabindex: '-1' }) as HTMLInputElement;
  const btn = h('button', { type: 'button', class: 'b24-btn b24-btn--secondary b24-btn--sm b24-qr-input__btn' }, html(icon('image', { size: 16 })), h('span', {}, options.buttonLabel ?? t('Загрузить картинку с QR')));
  const drop = h('div', { class: 'b24-qr-input__drop' }, btn, h('span', { class: 'b24-qr-input__hint' }, options.hint ?? (canDecode() ? t('или вставьте скриншот: Ctrl/⌘+V') : t('Браузер не распознаёт QR — вставьте ссылку otpauth:// или секрет вручную'))));
  const status = h('div', { class: 'b24-qr-input__status', role: 'status', 'aria-live': 'polite' });
  root.append(file, drop, status);
  let manualInput: HTMLInputElement | null = null;
  if (options.manual !== false) {
    manualInput = h('input', { class: 'b24-input b24-input--sm', placeholder: t('otpauth://… или секрет'), autocomplete: 'off', spellcheck: 'false', 'aria-label': t('Ссылка otpauth:// или секрет') }) as HTMLInputElement;
    const apply = h('button', { type: 'button', class: 'b24-btn b24-btn--secondary b24-btn--sm' }, t('Применить'));
    const submit = () => { const v = manualInput!.value.trim(); if (v) deliver(v, 'manual'); };
    apply.addEventListener('click', submit);
    manualInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
    root.append(h('div', { class: 'b24-qr-input__manual' }, manualInput, apply));
  }
  if (!canDecode()) root.classList.add('is-nodecoder');
  host.append(root);

  const setError = (msg: string | null) => { root.classList.toggle('is-error', !!msg); status.textContent = msg ?? ''; if (msg) options.onError?.(msg); };
  const deliver = (text: string, source: 'file' | 'paste' | 'manual') => {
    const otp = parseOtpAuth(text);
    if (options.otpOnly && !otp && source !== 'manual') { setError(t('В картинке нет ссылки otpauth://')); return; }
    setError(null);
    root.classList.add('is-done');
    status.textContent = otp ? t('Распознано: {label}', { label: otp.issuer ? `${otp.issuer}${otp.account ? ` · ${otp.account}` : ''}` : otp.label }) : t('Распознано');
    options.onResult(text, { source, otp });
    root.dispatchEvent(new CustomEvent('b24:qr-result', { detail: { text, otp, source }, bubbles: true }));
  };
  const toCanvas = async (src: Blob | ImageBitmap | HTMLCanvasElement): Promise<HTMLCanvasElement> => {
    if (src instanceof HTMLCanvasElement) return src;
    const bmp = src instanceof Blob ? await createImageBitmap(src) : src;
    const c = document.createElement('canvas');
    c.width = bmp.width; c.height = bmp.height;
    c.getContext('2d')!.drawImage(bmp, 0, 0);
    return c;
  };
  const decode = async (image: Blob | HTMLCanvasElement | ImageBitmap): Promise<string | null> => {
    if (detector) {
      try {
        const src = image instanceof Blob ? await createImageBitmap(image) : image;
        const found = await detector.detect(src);
        if (found[0]?.rawValue) return found[0].rawValue;
      } catch { /* дальше — свой декодер */ }
    }
    if (options.decoder) return options.decoder(await toCanvas(image));
    return null;
  };
  const handleImage = async (blob: Blob, source: 'file' | 'paste') => {
    if (!canDecode()) { setError(t('Браузер не распознаёт QR — вставьте ссылку otpauth:// или секрет вручную')); manualInput?.focus(); return; }
    root.classList.add('is-busy');
    status.textContent = t('Распознаём…');
    try {
      const text = await decode(blob);
      if (text) deliver(text, source); else setError(t('QR-код на картинке не найден'));
    } catch { setError(t('Не удалось распознать картинку')); } finally { root.classList.remove('is-busy'); }
  };
  btn.addEventListener('click', () => file.click());
  file.addEventListener('change', () => { const f = file.files?.[0]; if (f) void handleImage(f, 'file'); file.value = ''; });
  const imageOf = (dt: DataTransfer | null) => Array.from(dt?.files ?? []).find((f) => f.type.startsWith('image/')) ?? Array.from(dt?.items ?? []).find((i) => i.type.startsWith('image/'))?.getAsFile() ?? null;
  const onPaste = (e: ClipboardEvent) => {
    const target = e.target as HTMLElement | null;
    const inField = !!target?.closest('input, textarea, [contenteditable]');
    const inside = !!target && root.contains(target);
    if (!inside && (!options.paste || inField)) return;
    const img = imageOf(e.clipboardData);
    if (img) { e.preventDefault(); void handleImage(img, 'paste'); return; }
    if (inside && !inField) { const txt = e.clipboardData?.getData('text')?.trim(); if (txt) { e.preventDefault(); deliver(txt, 'paste'); } }
  };
  document.addEventListener('paste', onPaste);
  const onDrag = (e: DragEvent) => { e.preventDefault(); root.classList.toggle('is-dragover', e.type !== 'dragleave' && e.type !== 'drop'); if (e.type === 'drop') { const img = imageOf(e.dataTransfer); if (img) void handleImage(img, 'file'); } };
  ['dragover', 'dragleave', 'drop'].forEach((ev) => root.addEventListener(ev, onDrag as EventListener));

  return Object.assign(destroyable(() => { document.removeEventListener('paste', onPaste); root.remove(); }), { element: root, decode, canDecode, setError });
}

/* ── Одноразовые коды ─────────────────────────────────────── */

export interface OneTimeCode {
  id: string;
  /** «№3» */
  label?: string;
  state: 'free' | 'used' | 'revoked';
  /** сам код, если известен (иначе маска и onReveal) */
  code?: string;
  /** показывать маской, пока не нажали «Показать» (true, если code не задан) */
  masked?: boolean;
  usedBy?: string;
  /** Date или строка для отображения */
  usedAt?: Date | string;
  /** «вход с телефона», «через поддержку» */
  usedHow?: string;
}

export interface CodeSet {
  id: string;
  /** «Набор от 12.03.2026» */
  label: string;
  revokedAt?: Date | string;
  revokedBy?: string;
  items: OneTimeCode[];
}

export interface CodeListOptions {
  items: OneTimeCode[];
  /** осталось / всего (по умолчанию считаются по items) */
  left?: number;
  total?: number;
  /** предупреждение «осталось мало», когда свободных ≤ threshold (2) */
  threshold?: number;
  /** показать код по запросу (приложение пишет журнал) */
  onReveal?: (id: string, item: OneTimeCode) => Promise<string> | string;
  /** «Показать» и у использованных кодов (onReveal получит item со state 'used') */
  revealUsed?: boolean;
  /** «Показать» у свободных кодов через onReveal (true); false — у свободных только если у item есть code (значения свободных в браузер не отдаются) */
  revealFree?: boolean;
  /** «Взять»: приложение показывает код и помечает использованным само (reveal/update); в режиме takeMode 'next' — id null */
  onTake?: (id: string | null, item: OneTimeCode | null) => void | Promise<void>;
  /** 'row' — «Взять» у каждого свободного кода (по умолчанию); 'next' — одна кнопка «Взять код» в шапке */
  takeMode?: 'row' | 'next';
  takeLabel?: string;
  /** подпись кнопки onMark у свободного кода («Отметить»; title — «Отметить использованным») */
  markLabel?: string;
  /** цвет кнопки «Взять код»: primary (по умолчанию) или success */
  takeVariant?: 'primary' | 'success';
  /** где кнопка «Взять код»: в подвале списка после истории, рядом с вашими кнопками (по умолчанию) или в шапке у бейджа */
  takePlacement?: 'footer' | 'header';
  /** свои кнопки в подвал («Добавить коды») — встанут в один ряд с «Взять код» */
  footer?: Array<HTMLElement | string>;
  /** «Отметить использованным» */
  onMark?: (id: string, item: OneTimeCode) => void | Promise<void>;
  /** отменённые наборы — свёрнутая история */
  history?: CodeSet[];
  title?: string;
  /** группировать цифры кода пробелом (true) */
  group?: boolean;
  emptyText?: string;
}

export interface CodeListHandle extends Destroyable {
  element: HTMLElement;
  setItems(items: OneTimeCode[], counts?: { left?: number; total?: number }): void;
  update(id: string, patch: Partial<OneTimeCode>): void;
  setHistory(history: CodeSet[]): void;
  /** показать код (например, после onTake) */
  reveal(id: string, code: string): void;
  /** контейнеры: footer — ряд кнопок внизу (туда можно добавить свои) */
  slots: { footer: HTMLElement };
}

const fmtWhen = (d: Date | string | undefined) => (d == null ? '' : d instanceof Date ? d.toLocaleString(intlLocale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : d);
/** 12345678 → «1234 5678», 123456 → «123 456» */
export const groupDigits = (code: string) => {
  const s = code.replace(/\s/g, '');
  if (!/^\d{6,}$/.test(s)) return code;
  const n = s.length % 4 === 0 ? 4 : s.length % 3 === 0 ? 3 : 4;
  return s.replace(new RegExp(`(.{${n}})(?=.)`, 'g'), '$1 ');
};

/**
 * Список одноразовых кодов: «Осталось N из M» (warning при ≤ threshold), свободные — маска и «Показать» / «Взять» /
 * «Отметить использованным», использованные — зачёркнуты с «кем · когда · как», отменённые наборы — в свёрнутой истории.
 */
export function createCodeList(host: HTMLElement, options: CodeListOptions): CodeListHandle {
  let items = options.items.map((i) => ({ ...i }));
  let history = (options.history ?? []).map((s) => ({ ...s, items: s.items.map((i) => ({ ...i })) }));
  let counts = { left: options.left, total: options.total };
  const revealed = new Map<string, string>();
  const threshold = options.threshold ?? 2;
  const root = h('div', { class: 'b24-codes', 'data-b24-ready': true });
  const head = h('div', { class: 'b24-codes__head' });
  const list = h('ol', { class: 'b24-codes__list' });
  const hist = h('div', { class: 'b24-codes__history' });
  const foot = h('div', { class: 'b24-codes__foot' });
  const own = h('span', { class: 'b24-codes__foot-own' }, ...(options.footer ?? []));
  foot.append(own);
  root.append(head, list, hist, foot);
  host.append(root);
  const show = (c: string) => (options.group === false ? c : groupDigits(c));

  const codeEl = (it: OneTimeCode, interactive: boolean): HTMLElement => {
    const known = revealed.get(it.id) ?? (it.masked === false || (it.code && it.masked == null) ? it.code : undefined);
    const text = h('span', { class: `b24-codes__code${known ? '' : ' is-masked'}` }, known ? show(known) : show('•'.repeat((it.code ?? '12345678').length)));
    const usedReveal = it.state === 'used' && !!options.revealUsed && !!(it.code || options.onReveal);
    if (!interactive || (it.state !== 'free' && !usedReveal)) return text;
    const wrap = h('span', { class: 'b24-codes__value' }, text);
    const canReveal = it.code || (options.onReveal && (it.state !== 'free' || options.revealFree !== false));
    if (!known && canReveal) {
      const b = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--sm b24-btn--icon', 'aria-label': t('Показать'), title: t('Показать') }, html(icon('eye', { size: 16 })));
      b.addEventListener('click', async () => {
        b.disabled = true;
        try { const c = it.code ?? await options.onReveal!(it.id, it); revealed.set(it.id, c); render(); } catch (err) { b.disabled = false; text.textContent = typeof err === 'string' ? err : (err as Error)?.message || t('Не удалось получить значение'); text.classList.add('is-error'); }
      });
      wrap.append(b);
    }
    if (it.state !== 'free') return wrap;
    if (options.onTake && (options.takeMode ?? 'row') === 'row') {
      const b = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--sm b24-codes__take', title: t('Показать код, скопировать и отметить использованным') }, t('Взять'));
      b.addEventListener('click', async () => { b.disabled = true; try { await options.onTake!(it.id, it); } finally { b.disabled = false; } });
      wrap.append(b);
    }
    if (options.onMark) {
      // не иконкой: рядом с «глазом» одинаковые иконки путали; текстовая, как «Взять»
      // подпись-действие, а не статус: «Использован» в строке читалось как «код уже израсходован»
      const b = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--sm b24-codes__mark', title: t('Отметить использованным') }, options.markLabel ?? t('Отметить'));
      b.addEventListener('click', async () => { b.disabled = true; try { await options.onMark!(it.id, it); } finally { b.disabled = false; } });
      wrap.append(b);
    }
    return wrap;
  };
  const row = (it: OneTimeCode, interactive: boolean) => {
    const meta = it.state === 'used' ? [it.usedBy, fmtWhen(it.usedAt), it.usedHow].filter(Boolean).join(' · ') : it.state === 'revoked' ? t('Отменён') : '';
    return h('li', { class: `b24-codes__item is-${it.state}`, 'data-id': it.id },
      h('span', { class: 'b24-codes__label' }, it.label ?? ''),
      codeEl(it, interactive),
      meta ? h('span', { class: 'b24-codes__meta' }, meta) : '');
  };
  const render = () => {
    const free = items.filter((i) => i.state === 'free').length;
    const left = counts.left ?? free;
    const total = counts.total ?? items.length;
    const low = left <= threshold;
    root.classList.toggle('is-low', low);
    root.classList.toggle('is-empty', left === 0);
    head.replaceChildren(
      h('span', { class: 'b24-codes__title' }, options.title ?? t('Одноразовые коды')),
      h('span', { class: `b24-badge b24-badge--sm ${left === 0 ? 'b24-badge--danger' : low ? 'b24-badge--warning' : 'b24-badge--gray'}` }, t('Осталось {n} из {m}', { n: left, m: total })),
      low ? h('span', { class: 'b24-codes__warn' }, html(icon('warning', { size: 14 })), left === 0 ? t('Коды закончились — создайте новый набор') : t('Кодов мало — создайте новый набор заранее')) : '');
    // «Взять код»: основное действие списка — синяя кнопка кита (takeVariant: 'success' — зелёная); внизу рядом со своими кнопками или в шапке
    foot.querySelector('.b24-codes__take-next')?.remove();
    if (options.onTake && options.takeMode === 'next') {
      const b = h('button', { type: 'button', class: `b24-btn b24-btn--${options.takeVariant ?? 'primary'} b24-btn--sm b24-codes__take-next`, disabled: left === 0 }, options.takeLabel ?? t('Взять код')) as HTMLButtonElement;
      b.addEventListener('click', async () => { b.disabled = true; try { await options.onTake!(null, null); } finally { b.disabled = false; render(); } });
      if (options.takePlacement === 'header') head.append(b); else foot.prepend(b);
    }
    foot.hidden = !foot.childElementCount || (!foot.querySelector('.b24-codes__take-next') && !own.childElementCount);
    list.replaceChildren(...(items.length ? items.map((it) => row(it, true)) : [h('li', { class: 'b24-codes__none' }, options.emptyText ?? t('Кодов нет'))]));
    hist.replaceChildren(...(history.length ? [h('details', { class: 'b24-accordion__item b24-codes__sets' },
      h('summary', { class: 'b24-accordion__head' }, h('span', { class: 'b24-accordion__title' }, t('Отменённые наборы')), h('span', { class: 'b24-counter b24-counter--gray' }, String(history.length))),
      h('div', { class: 'b24-accordion__body' }, ...history.map((s) => h('div', { class: 'b24-codes__set' },
        h('div', { class: 'b24-codes__set-head' }, h('span', {}, s.label), h('span', { class: 'b24-codes__meta' }, [s.revokedBy, fmtWhen(s.revokedAt)].filter(Boolean).join(' · '))),
        h('ol', { class: 'b24-codes__list b24-codes__list--revoked' }, ...s.items.map((it) => row({ ...it, state: it.state === 'used' ? 'used' : 'revoked' }, false)))))))] : []));
  };
  render();

  return Object.assign(destroyable(() => root.remove()), {
    element: root,
    setItems(v: OneTimeCode[], c?: { left?: number; total?: number }) { items = v.map((i) => ({ ...i })); if (c) counts = { ...counts, ...c }; render(); },
    update(id: string, patch: Partial<OneTimeCode>) { const it = items.find((i) => i.id === id); if (!it) return; Object.assign(it, patch); if (patch.state && patch.state !== 'free') revealed.delete(id); render(); },
    setHistory(v: CodeSet[]) { history = v.map((s) => ({ ...s, items: s.items.map((i) => ({ ...i })) })); render(); },
    reveal(id: string, code: string) { revealed.set(id, code); render(); },
    slots: { footer: own },
  });
}
