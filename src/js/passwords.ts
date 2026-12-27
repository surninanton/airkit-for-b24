/* ── Менеджер паролей: поле пароля, секретное значение, редактор доступа, список папок ──
 * initPasswordField(input, { generate, strength })      — «глаз», «сгенерировать», индикатор стойкости под полем
 * createSecretValue(host, { onReveal, onCopy, autoHide })— маска •••••• + «Показать» и «Копировать»; значение отдаёт приложение
 * createAccessEditor(host, { subjects, levels, value })  — строки «субъект → уровень», без дублей, «унаследовано от папки»
 * createFolderList(host, { items, active, onSelect })    — вертикальный список папок слева от грида, ☰ у пункта, «+ Папка»,
 *                                                          на ≤768px — выпадающий список
 */
import { icon, type IconName } from '../icons';
import { destroyable, h, html, type Destroyable } from './dom';
import { enhanceSelect, selectField, type ComboboxHandle } from './combobox';
import { openMenuUnder, type ContextMenuItem } from './context-menu';
import { copyText } from './logs';
import { t } from './i18n';

/* ── Стойкость пароля ─────────────────────────────────────── */

export interface PasswordStrength {
  /** 0 — пусто, 1 — слабый, 2 — средний, 3 — надёжный */
  score: 0 | 1 | 2 | 3;
  label: string;
  /** оценка в битах энтропии (грубо: log2(алфавит) × длина с поправкой на повторы) */
  bits: number;
}

/** Эвристика без библиотек: алфавит по классам символов, длина, повторы и простые последовательности. */
export function passwordStrength(value: string): PasswordStrength {
  if (!value) return { score: 0, label: '', bits: 0 };
  let pool = 0;
  if (/[a-z]/.test(value)) pool += 26;
  if (/[A-Z]/.test(value)) pool += 26;
  if (/\d/.test(value)) pool += 10;
  if (/[^A-Za-z0-9]/.test(value)) pool += 33;
  if (/[а-яё]/i.test(value)) pool += 33;
  const unique = new Set(value).size;
  // повторы и серии (aaaa, 1234, qwerty) почти не добавляют стойкости
  const seq = /(.)\1{2,}|0123|1234|2345|3456|4567|5678|6789|abcd|qwer|asdf|zxcv|password|пароль/i.test(value) ? 0.7 : 1;
  const effLen = Math.min(value.length, unique + (value.length - unique) * 0.4);
  const bits = Math.log2(Math.max(pool, 1)) * effLen * seq;
  const score: PasswordStrength['score'] = bits < 36 || value.length < 8 ? 1 : bits < 60 ? 2 : 3;
  return { score, bits: Math.round(bits), label: score === 1 ? t('Слабый') : score === 2 ? t('Средний') : t('Надёжный') };
}

export interface GenerateOptions {
  /** длина (16) */
  length?: number;
  /** спецсимволы (true) */
  symbols?: boolean;
  digits?: boolean;
  upper?: boolean;
  lower?: boolean;
  /** без похожих символов (0O1lI|) — true */
  unambiguous?: boolean;
}

/** Случайный пароль через crypto.getRandomValues; в нём есть хотя бы по одному символу каждого включённого класса. */
export function generatePassword(o: GenerateOptions = {}): string {
  const { length = 16, symbols = true, digits = true, upper = true, lower = true, unambiguous = true } = o;
  const strip = (s: string) => (unambiguous ? s.replace(/[0O1lI|]/g, '') : s);
  const sets = [
    lower ? strip('abcdefghijklmnopqrstuvwxyz') : '',
    upper ? strip('ABCDEFGHIJKLMNOPQRSTUVWXYZ') : '',
    digits ? strip('0123456789') : '',
    symbols ? '!@#$%^&*()-_=+[]{};:,.?' : '',
  ].filter(Boolean);
  const all = sets.join('') || 'abcdefghijklmnopqrstuvwxyz';
  const n = Math.max(4, length);
  const rnd = new Uint32Array(n);
  crypto.getRandomValues(rnd);
  const out = Array.from(rnd, (r) => all[r % all.length]);
  // по одному символу из каждого набора — на случайные позиции
  const pos = new Uint32Array(sets.length);
  crypto.getRandomValues(pos);
  const used = new Set<number>();
  sets.forEach((s, i) => {
    let p = pos[i] % n;
    while (used.has(p)) p = (p + 1) % n;
    used.add(p);
    out[p] = s[rnd[(i + 1) % n] % s.length];
  });
  return out.join('');
}

/* ── Поле пароля ──────────────────────────────────────────── */

export interface PasswordFieldOptions {
  /** кнопка «Сгенерировать»: true / параметры / своя функция */
  generate?: boolean | GenerateOptions | (() => string);
  /** индикатор стойкости под полем (true) */
  strength?: boolean;
  /** показывать пароль сразу после генерации (true) */
  revealOnGenerate?: boolean;
  onChange?: (value: string, strength: PasswordStrength) => void;
  onGenerate?: (value: string) => void;
}

export interface PasswordFieldHandle extends Destroyable {
  element: HTMLElement;
  input: HTMLInputElement;
  getValue(): string;
  /** без второго аргумента — тихо; { emit: true } — с onChange и событием input */
  setValue(value: string, emit?: boolean | { emit?: boolean }): void;
  setVisible(visible: boolean): void;
  generate(): string;
  getStrength(): PasswordStrength;
}

/**
 * Оборачивает <input> в .b24-password: «глаз», «сгенерировать» и полоска стойкости.
 *   <input class="b24-input" data-b24-password data-generate data-length="20" data-symbols="false" data-strength="false">
 * События: input (как обычно), b24:password-generate { value }.
 */
export function initPasswordField(input: HTMLInputElement, options: PasswordFieldOptions = {}): PasswordFieldHandle {
  const { strength = true, revealOnGenerate = true } = options;
  input.type = 'password';
  input.autocomplete ||= 'new-password';
  input.spellcheck = false;
  const field = h('div', { class: 'b24-password' });
  const box = h('div', { class: 'b24-secret b24-password__box' });
  input.replaceWith(field);
  box.append(input);
  field.append(box);

  const eye = h('button', { type: 'button', class: 'b24-secret__toggle b24-password__eye', 'aria-pressed': 'false', 'aria-label': t('Показать пароль'), title: t('Показать пароль') }, html(icon('eye')));
  const setVisible = (on: boolean) => {
    input.type = on ? 'text' : 'password';
    eye.setAttribute('aria-pressed', String(on));
    eye.setAttribute('aria-label', on ? t('Скрыть пароль') : t('Показать пароль'));
    eye.title = on ? t('Скрыть пароль') : t('Показать пароль');
  };
  eye.addEventListener('click', () => { setVisible(input.type === 'password'); input.focus(); });
  box.append(eye);

  let gen: HTMLButtonElement | null = null;
  if (options.generate) {
    gen = h('button', { type: 'button', class: 'b24-secret__toggle b24-password__gen', 'aria-label': t('Сгенерировать пароль'), title: t('Сгенерировать пароль') }, html(icon('refresh'))) as HTMLButtonElement;
    gen.addEventListener('click', () => { handle.generate(); input.focus(); });
    box.append(gen);
    box.classList.add('b24-password__box--gen');
  }

  const meter = strength ? h('div', { class: 'b24-password__meter', role: 'status', 'aria-live': 'polite' }, h('span', { class: 'b24-password__bars', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')), h('span', { class: 'b24-password__label' })) : null;
  if (meter) field.append(meter);

  let last = passwordStrength(input.value);
  const paint = () => {
    last = passwordStrength(input.value);
    field.dataset.strength = String(last.score);
    if (meter) {
      meter.querySelector('.b24-password__label')!.textContent = last.label;
      meter.hidden = last.score === 0;
    }
  };
  const onInput = () => { paint(); options.onChange?.(input.value, last); };
  input.addEventListener('input', onInput);
  paint();

  const handle: PasswordFieldHandle = Object.assign(destroyable(() => {
    input.removeEventListener('input', onInput);
    field.replaceWith(input);
    input.type = 'password';
  }), {
    element: field,
    input,
    getValue: () => input.value,
    setValue(value: string, emit?: boolean | { emit?: boolean }) {
      input.value = value;
      paint();
      if (emit === true || (typeof emit === 'object' && emit.emit)) { options.onChange?.(value, last); input.dispatchEvent(new Event('input', { bubbles: true })); }
    },
    setVisible,
    generate() {
      const g = options.generate;
      const value = typeof g === 'function' ? g() : generatePassword(typeof g === 'object' ? g : {});
      input.value = value;
      if (revealOnGenerate) setVisible(true);
      paint();
      options.onChange?.(value, last);
      options.onGenerate?.(value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new CustomEvent('b24:password-generate', { detail: { value }, bubbles: true }));
      return value;
    },
    getStrength: () => last,
  });
  return handle;
}

/* ── Кнопка «Копировать» ──────────────────────────────────── */

export interface CopyButtonOptions {
  /** подпись для title/aria («Копировать») */
  label?: string;
  copiedLabel?: string;
  /** текстовая подпись рядом с иконкой (по умолчанию только иконка) */
  text?: boolean;
  className?: string;
  onCopied?: (text: string) => void;
  onError?: (error: unknown) => void;
}

/**
 * Иконка-кнопка копирования для любого значения карточки (логин, адрес, номер): та же, что у секретов.
 * text — строка или функция (можно асинхронная: сходить на сервер). На 2 с — галочка и «Скопировано». Событие b24:copy { text }.
 */
export function copyButton(text: string | (() => Promise<string | null> | string | null), options: CopyButtonOptions = {}): HTMLButtonElement {
  const label = options.label ?? t('Копировать');
  const btn = h('button', { type: 'button', class: `b24-btn b24-btn--plain b24-btn--sm b24-copy-btn${options.text ? '' : ' b24-btn--icon'}${options.className ? ` ${options.className}` : ''}`, 'aria-label': label, title: label },
    html(icon('copy', { size: 16 })), ...(options.text ? [h('span', {}, label)] : [])) as HTMLButtonElement;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const reset = () => { btn.classList.remove('is-copied', 'is-error'); btn.title = label; btn.setAttribute('aria-label', label); btn.replaceChildren(html(icon('copy', { size: 16 })), ...(options.text ? [h('span', {}, label)] : [])); };
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    try {
      const v = typeof text === 'function' ? await text() : text;
      if (v == null || v === '' || !(await copyText(v))) throw new Error(t('Не удалось скопировать'));
      const done = options.copiedLabel ?? t('Скопировано');
      btn.classList.add('is-copied');
      btn.title = done; btn.setAttribute('aria-label', done);
      btn.replaceChildren(html(icon('check', { size: 16 })), ...(options.text ? [h('span', {}, done)] : []));
      options.onCopied?.(v);
      btn.dispatchEvent(new CustomEvent('b24:copy', { detail: { text: v }, bubbles: true }));
    } catch (err) { btn.classList.add('is-error'); btn.title = typeof err === 'string' ? err : (err as Error)?.message || t('Не удалось скопировать'); options.onError?.(err); }
    finally { btn.disabled = false; if (timer) clearTimeout(timer); timer = setTimeout(reset, 2000); }
  });
  return btn;
}

/* ── Секретное значение в карточке ────────────────────────── */

export interface SecretValueOptions {
  /** получить значение (приложение само ходит на сервер и пишет журнал); null или '' — значения нет: показывается emptyText, «Копировать» прячется */
  onReveal: () => Promise<string | null> | string | null;
  /** подпись, когда значения нет («Пусто») */
  emptyText?: string;
  /** получить значение для копирования; без него — onReveal */
  onCopy?: () => Promise<string | null> | string | null;
  /** автоскрытие через N секунд после показа (30); 0 — не скрывать */
  autoHide?: number;
  /** одноразовый код: действителен ещё N секунд по внешнему (серверному) времени — скрыть в этот момент, а не через autoHide от показа; обновлять — setExpiresIn. Считается по performance.now(), как createCountdown */
  expiresIn?: number;
  /** брать границу из таймера createCountdown: статус «скроется через N с» идёт по нему, на границе периода код прячется (событие b24:countdown-cycle приходит до onCycle таймера — там можно показать новый setValue) */
  countdown?: { getLeft(): number; element: HTMLElement } | null;
  /** 'digits' — цифры группами «123 456» / «1234 5678» (копируется без пробелов), маска той же длины */
  group?: 'digits';
  /** очистить буфер обмена через N секунд после копирования, если в нём всё ещё наше значение (0 — нет) */
  clearClipboard?: number;
  /** многострочное значение (заметка) */
  multiline?: boolean;
  /** длина маски (10) или своя маска */
  mask?: number | string;
  /** кнопка «Копировать» (true) */
  copy?: boolean;
  /** текстовые подписи у кнопок («Показать», «Копировать»); по умолчанию только иконки с title */
  labels?: boolean;
  /** свой узел в строке между статусом и иконками (например, кольцо createCountdown size 'sm') */
  addon?: HTMLElement | null;
  revealLabel?: string;
  hideLabel?: string;
  copyLabel?: string;
  /** подпись для журнала/a11y: «Пароль», «Код восстановления» */
  label?: string;
  onShow?: () => void;
  onHide?: () => void;
  onError?: (error: unknown) => void;
}

export interface SecretValueHandle extends Destroyable {
  element: HTMLElement;
  reveal(): Promise<void>;
  hide(): void;
  copy(): Promise<boolean>;
  isRevealed(): boolean;
  /** значение уже известно приложению (например, только что создано) — показать без onReveal */
  setValue(value: string | null): void;
  /** одноразовый код: действителен ещё N секунд (новый код — новый срок); null — вернуться к autoHide */
  setExpiresIn(seconds: number | null): void;
}

/**
 * «Секретное значение»: ••••••••  [Показать] [Копировать]  скроется через 25 с
 * Кит значение не хранит дольше показа: после hide() оно забывается. Скрывается само по autoHide,
 * при уходе со страницы (visibilitychange / pagehide) и по hide() — вызывайте при закрытии панели.
 */
export function createSecretValue(host: HTMLElement, options: SecretValueOptions): SecretValueHandle {
  const { autoHide = 30, clearClipboard = 0, multiline = false, copy = true } = options;
  const grouped = (s: string) => {
    if (options.group !== 'digits') return s;
    const n = s.length % 4 === 0 ? 4 : s.length % 3 === 0 ? 3 : 4;
    return s.length >= 6 ? s.replace(new RegExp(`(.{${n}})(?=.)`, 'g'), '$1 ') : s;
  };
  const maskText = typeof options.mask === 'string' ? options.mask : grouped('•'.repeat(options.mask ?? (options.group === 'digits' ? 6 : 10)));
  // по performance.now(), как createCountdown: сдвиг системных часов не разводит кольцо и скрытие
  let expiresAt: number | null = options.expiresIn != null ? performance.now() + options.expiresIn * 1000 : null;
  const cd = options.countdown ?? null;
  const labels = !!options.labels;
  const root = h('div', { class: `b24-secret-value${multiline ? ' b24-secret-value--multiline' : ''}${labels ? ' b24-secret-value--labels' : ''}`, 'data-b24-ready': true });
  const text = h('span', { class: 'b24-secret-value__text', 'aria-label': options.label }, maskText);
  const actions = h('span', { class: 'b24-secret-value__actions' });
  const iconBtn = (cls: string, ic: IconName, label: string) => h('button', { type: 'button', class: `b24-btn b24-btn--plain b24-btn--sm ${labels ? '' : 'b24-btn--icon '}${cls}`, 'aria-label': label, title: label }, html(icon(ic, { size: 16 })), ...(labels ? [h('span', {}, label)] : [])) as HTMLButtonElement;
  const setBtn = (b: HTMLButtonElement, ic: IconName, label: string) => { b.title = label; b.setAttribute('aria-label', label); b.replaceChildren(html(icon(ic, { size: 16 })), ...(labels ? [h('span', {}, label)] : [])); };
  const revealBtn = iconBtn('b24-secret-value__reveal', 'eye', options.revealLabel ?? t('Показать'));
  revealBtn.setAttribute('aria-pressed', 'false');
  const copyBtn = copy ? iconBtn('b24-secret-value__copy b24-copy-btn', 'copy', options.copyLabel ?? t('Копировать')) : null;
  const status = h('span', { class: 'b24-secret-value__status', role: 'status', 'aria-live': 'polite' });
  const error = h('span', { class: 'b24-secret-value__error', role: 'alert' });
  actions.append(revealBtn, ...(copyBtn ? [copyBtn] : []));
  // справа одной группой: статус («скроется через N с», «Скопировано») · addon (кольцо) · иконки; ошибка — отдельной строкой под всем
  const side = h('span', { class: 'b24-secret-value__side' }, status, ...(options.addon ? [h('span', { class: 'b24-secret-value__addon' }, options.addon)] : []), actions);
  root.append(text, side, error);
  host.append(root);

  let value: string | null = null;
  let revealed = false;
  let timer: ReturnType<typeof setInterval> | null = null;
  let until = 0;
  let copyTimer: ReturnType<typeof setTimeout> | null = null;
  let statusTimer: ReturnType<typeof setTimeout> | null = null;
  const say = (msg: string, ms = 0) => {
    if (statusTimer) { clearTimeout(statusTimer); statusTimer = null; }
    status.textContent = msg;
    if (ms) statusTimer = setTimeout(() => { if (status.textContent === msg) status.textContent = ''; }, ms);
  };
  const stopTimer = () => { if (timer) { clearInterval(timer); timer = null; } };
  /** until — момент скрытия: performance.now() для expiresIn/countdown, Date.now() для autoHide */
  let untilPerf = false;
  const tick = () => {
    const leftS = cd ? cd.getLeft() : (until - (untilPerf ? performance.now() : Date.now())) / 1000;
    const left = Math.max(0, Math.ceil(leftS));
    if (left <= 0 && !cd) { hide(); return; }
    say(t('Скроется через {n} с', { n: left }));
  };
  const startTimer = () => {
    stopTimer();
    if (cd) { tick(); timer = setInterval(tick, 250); } // чаще секунды, чтобы не отставать от кольца
    else if (expiresAt != null) { until = expiresAt; untilPerf = true; tick(); if (revealed) timer = setInterval(tick, 1000); }
    else if (autoHide > 0) { until = Date.now() + autoHide * 1000; untilPerf = false; tick(); timer = setInterval(tick, 1000); }
    else say('');
  };
  const paint = () => {
    root.classList.toggle('is-revealed', revealed);
    text.textContent = revealed && value != null ? grouped(value) : maskText;
    revealBtn.setAttribute('aria-pressed', String(revealed));
    setBtn(revealBtn, revealed ? 'eyeOff' : 'eye', revealed ? options.hideLabel ?? t('Скрыть') : options.revealLabel ?? t('Показать'));
  };
  const setEmptyState = () => {
    stopTimer();
    value = null;
    revealed = false;
    root.classList.remove('is-error');
    error.textContent = '';
    root.classList.add('is-empty');
    text.textContent = options.emptyText ?? t('Пусто');
    revealBtn.hidden = true;
    if (copyBtn) copyBtn.hidden = true;
    say('');
  };
  const show = (v: string | null) => {
    if (v == null || v === '') { setEmptyState(); return; }
    root.classList.remove('is-empty');
    revealBtn.hidden = false;
    if (copyBtn) copyBtn.hidden = false;
    value = v;
    revealed = true;
    root.classList.remove('is-error');
    error.textContent = '';
    paint();
    startTimer();
    options.onShow?.();
  };
  function hide() {
    const was = revealed;
    const counting = !!timer;
    stopTimer();
    revealed = false;
    value = null;
    paint();
    if (counting) say('');
    if (was) options.onHide?.();
  }
  const fail = (err: unknown) => {
    root.classList.add('is-error');
    error.textContent = typeof err === 'string' ? err : (err as Error)?.message || t('Не удалось получить значение');
    options.onError?.(err);
  };
  const reveal = async () => {
    if (revealed) { hide(); return; }
    root.classList.add('is-loading');
    revealBtn.disabled = true;
    try { show(await options.onReveal()); } catch (err) { fail(err); } finally { root.classList.remove('is-loading'); revealBtn.disabled = false; }
  };
  const doCopy = async () => {
    root.classList.add('is-loading');
    if (copyBtn) copyBtn.disabled = true;
    try {
      const v = revealed && value != null && !options.onCopy ? value : await (options.onCopy ?? options.onReveal)();
      if (v == null || v === '') { setEmptyState(); return false; }
      const ok = await copyText(v);
      if (!ok) throw new Error(t('Не удалось скопировать'));
      root.classList.remove('is-error');
      error.textContent = '';
      if (copyBtn) {
        copyBtn.classList.add('is-copied');
        setBtn(copyBtn, 'check', t('Скопировано'));
        setTimeout(() => { if (!dead) { copyBtn.classList.remove('is-copied'); setBtn(copyBtn, 'copy', options.copyLabel ?? t('Копировать')); } }, 2000);
      }
      if (clearClipboard > 0) {
        if (copyTimer) clearTimeout(copyTimer);
        copyTimer = setTimeout(() => {
          void navigator.clipboard?.readText?.().then((cur) => { if (cur === v) return navigator.clipboard.writeText(''); }).catch(() => { /* API не даёт читать буфер — не трогаем */ });
        }, clearClipboard * 1000);
      }
      return true;
    } catch (err) { fail(err); return false; } finally { root.classList.remove('is-loading'); if (copyBtn) copyBtn.disabled = false; }
  };
  revealBtn.addEventListener('click', () => void reveal());
  copyBtn?.addEventListener('click', () => void doCopy());
  const onVisibility = () => { if (document.visibilityState === 'hidden') hide(); };
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', hide);
  const onCycle = () => { if (revealed) hide(); };
  cd?.element.addEventListener('b24:countdown-cycle', onCycle);

  let dead = false;
  return Object.assign(destroyable(() => {
    dead = true;
    stopTimer();
    if (copyTimer) clearTimeout(copyTimer);
    if (statusTimer) clearTimeout(statusTimer);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', hide);
    cd?.element.removeEventListener('b24:countdown-cycle', onCycle);
    value = null;
    root.remove();
  }), {
    element: root,
    reveal,
    hide,
    copy: doCopy,
    isRevealed: () => revealed,
    setValue(v: string | null) { if (v == null) hide(); else show(v); },
    setExpiresIn(seconds: number | null) {
      expiresAt = seconds == null ? null : performance.now() + seconds * 1000;
      if (revealed) startTimer();
    },
  });
}

/* ── Редактор доступа «субъект → уровень» ─────────────────── */

export interface AccessSubject { value: string; label: string; /** «Отдел продаж», «Сотрудник» */ hint?: string; disabled?: boolean }
export interface AccessLevel { value: string; label: string; /** подсказка под строкой и в title */ hint?: string }
export interface AccessRow { subject: string; level: string }
export interface AccessInheritedRow extends AccessRow { /** откуда: «Папка „Бухгалтерия“» */ from?: string }

export interface AccessEditorOptions {
  subjects: AccessSubject[];
  levels: AccessLevel[];
  value?: AccessRow[];
  /** строки только для чтения с пометкой «унаследовано» (в value не входят) */
  inherited?: AccessInheritedRow[];
  /** имя полей формы: access[0][subject], access[0][level] */
  name?: string;
  /** уровень у новой строки (первый из levels) */
  defaultLevel?: string;
  addLabel?: string;
  /** поиск по субъектам (по умолчанию — если их больше 7) */
  searchable?: boolean;
  disabled?: boolean;
  /** максимум строк */
  max?: number;
  emptyText?: string;
  onChange?: (value: AccessRow[]) => void;
}

export interface AccessEditorHandle extends Destroyable {
  element: HTMLElement;
  getValue(): AccessRow[];
  /** без второго аргумента — тихо; { emit: true } — с onChange и b24:access-change */
  setValue(value: AccessRow[], emit?: boolean | { emit?: boolean }): void;
  setInherited(rows: AccessInheritedRow[]): void;
  setSubjects(subjects: AccessSubject[]): void;
  setDisabled(disabled: boolean): void;
}

/**
 * Список строк [субъект ▾ | уровень ▾ | ✕] и «+ Добавить». Субъект в двух строках не повторяется: занятые
 * пропадают из выбора других строк. Событие b24:access-change { value }.
 */
export function createAccessEditor(host: HTMLElement, options: AccessEditorOptions): AccessEditorHandle {
  let subjects = options.subjects.slice();
  let rows: AccessRow[] = (options.value ?? []).map((r) => ({ ...r }));
  let inherited: AccessInheritedRow[] = (options.inherited ?? []).slice();
  let disabled = !!options.disabled;
  const levels = options.levels;
  const root = h('div', { class: 'b24-access', role: 'group', 'data-b24-ready': true });
  const inhList = h('div', { class: 'b24-access__inherited' });
  const list = h('div', { class: 'b24-access__list' });
  const addBtn = h('button', { type: 'button', class: 'b24-btn b24-btn--link b24-btn--sm b24-access__add' }, html(icon('plus', { size: 16 })), h('span', {}, options.addLabel ?? t('Добавить'))) as HTMLButtonElement;
  const empty = h('div', { class: 'b24-access__empty' }, options.emptyText ?? t('Доступ пока никому не выдан'));
  const inputs = h('span', { hidden: true });
  root.append(inhList, list, empty, addBtn, inputs);
  host.append(root);
  const combos: ComboboxHandle[] = [];
  const levelOf = (v: string) => levels.find((l) => l.value === v);
  const subjectOf = (v: string) => subjects.find((s) => s.value === v);

  const emit = () => {
    options.onChange?.(rows.map((r) => ({ ...r })));
    root.dispatchEvent(new CustomEvent('b24:access-change', { detail: { value: rows.map((r) => ({ ...r })) }, bubbles: true }));
  };
  const freeSubjects = () => subjects.filter((s) => !s.disabled && !rows.some((r) => r.subject === s.value) && !inherited.some((r) => r.subject === s.value));

  const render = () => {
    combos.splice(0).forEach((c) => c.destroy());
    inhList.replaceChildren(...inherited.map((r) => {
      const s = subjectOf(r.subject);
      const l = levelOf(r.level);
      return h('div', { class: 'b24-access__row b24-access__row--inherited' },
        h('span', { class: 'b24-access__subject' }, s?.label ?? r.subject, s?.hint ? h('small', {}, s.hint) : ''),
        h('span', { class: 'b24-access__level', title: l?.hint }, l?.label ?? r.level),
        h('span', { class: 'b24-access__tag', title: r.from ? t('Унаследовано: {from}', { from: r.from }) : t('Унаследовано от папки') }, html(icon('lock', { size: 12 })), r.from ? t('Унаследовано: {from}', { from: r.from }) : t('Унаследовано от папки')));
    }));
    inhList.hidden = !inherited.length;
    list.replaceChildren(...rows.map((r, i) => {
      const subjSel = h('select', { class: 'b24-select', 'aria-label': t('Кому') }) as HTMLSelectElement;
      const own = subjectOf(r.subject);
      const choices = [...(own ? [own] : [{ value: r.subject, label: r.subject }]), ...freeSubjects()];
      for (const s of choices) subjSel.add(new Option(s.hint ? `${s.label} · ${s.hint}` : s.label, s.value, false, s.value === r.subject));
      subjSel.disabled = disabled;
      subjSel.addEventListener('change', () => { r.subject = subjSel.value; emit(); render(); });
      const lvlSel = h('select', { class: 'b24-select', 'aria-label': t('Уровень доступа') }) as HTMLSelectElement;
      for (const l of levels) lvlSel.add(new Option(l.label, l.value, false, l.value === r.level));
      lvlSel.disabled = disabled;
      const hint = h('div', { class: 'b24-access__hint' }, levelOf(r.level)?.hint ?? '');
      lvlSel.title = levelOf(r.level)?.hint ?? '';
      lvlSel.addEventListener('change', () => { r.level = lvlSel.value; hint.textContent = levelOf(r.level)?.hint ?? ''; lvlSel.title = hint.textContent ?? ''; emit(); syncInputs(); });
      const del = h('button', { type: 'button', class: 'b24-btn b24-btn--icon b24-btn--plain b24-btn--sm b24-access__remove', 'aria-label': t('Удалить'), title: t('Удалить'), disabled }, html(icon('close', { size: 16 })));
      del.addEventListener('click', () => { rows.splice(i, 1); emit(); render(); });
      const row = h('div', { class: 'b24-access__row' }, h('span', { class: 'b24-access__subject' }, subjSel), h('span', { class: 'b24-access__level' }, lvlSel, hint), del);
      const searchable = options.searchable ?? subjects.length > 7;
      combos.push(enhanceSelect(subjSel, { searchable: searchable || undefined, placeholder: t('Кому') }), enhanceSelect(lvlSel));
      return row;
    }));
    empty.hidden = rows.length > 0 || inherited.length > 0;
    addBtn.hidden = disabled || !freeSubjects().length || (options.max != null && rows.length >= options.max);
    syncInputs();
  };
  const syncInputs = () => {
    if (!options.name) return;
    inputs.replaceChildren(...rows.flatMap((r, i) => [
      h('input', { type: 'hidden', name: `${options.name}[${i}][subject]`, value: r.subject }),
      h('input', { type: 'hidden', name: `${options.name}[${i}][level]`, value: r.level }),
    ]));
  };
  addBtn.addEventListener('click', () => {
    const free = freeSubjects();
    if (!free.length) return;
    rows.push({ subject: free[0].value, level: options.defaultLevel ?? levels[0]?.value ?? '' });
    emit();
    render();
    (list.lastElementChild?.querySelector('select, .b24-combobox') as HTMLElement | null)?.focus();
  });
  render();

  return Object.assign(destroyable(() => { combos.splice(0).forEach((c) => c.destroy()); root.remove(); }), {
    element: root,
    getValue: () => rows.map((r) => ({ ...r })),
    setValue(value: AccessRow[], e?: boolean | { emit?: boolean }) { rows = value.map((r) => ({ ...r })); render(); if (e === true || (typeof e === 'object' && e.emit)) emit(); },
    setInherited(v: AccessInheritedRow[]) { inherited = v.slice(); render(); },
    setSubjects(v: AccessSubject[]) { subjects = v.slice(); render(); },
    setDisabled(v: boolean) { disabled = v; render(); },
  });
}

/* ── Список папок слева от грида ──────────────────────────── */

export interface FolderItem {
  id: string;
  label: string;
  icon?: IconName;
  count?: number | string | null;
  /** ссылка вместо кнопки (серверная навигация) */
  href?: string;
  /** вложенность для отступа */
  level?: number;
  /** без ☰ (системные папки) */
  locked?: boolean;
  /** заголовок группы перед пунктом */
  group?: string;
}

export interface FolderListOptions {
  items: FolderItem[];
  active?: string | null;
  /** ☰ у пункта: пункты меню (переименовать, удалить, доступ…) */
  actions?: ContextMenuItem[] | ((item: FolderItem) => ContextMenuItem[]);
  /** «+ Папка» внизу */
  onAdd?: () => void;
  addLabel?: string;
  /** подпись списка (aria) и выпадающего списка на узком экране */
  label?: string;
  onSelect?: (id: string, item: FolderItem) => void;
}

export interface FolderListHandle extends Destroyable {
  element: HTMLElement;
  setItems(items: FolderItem[]): void;
  getActive(): string | null;
  /** без второго аргумента — тихо; { emit: true } — с onSelect и b24:folder-select */
  setActive(id: string | null, emit?: boolean | { emit?: boolean }): void;
  setCount(id: string, count: number | string | null): void;
}

/**
 * Вертикальный список папок (как папки почты): иконка, счётчик, активный пункт, ☰ у пункта, «+ Папка».
 * На ≤768px список сворачивается в <select>. Событие b24:folder-select { id, item }.
 * Раскладка: .b24-folders-layout > (.b24-folders + контент) — две колонки, на узком экране одна.
 */
export function createFolderList(host: HTMLElement, options: FolderListOptions): FolderListHandle {
  let items = options.items.slice();
  let active = options.active ?? null;
  const root = h('nav', { class: 'b24-folders', 'aria-label': options.label ?? t('Папки'), 'data-b24-ready': true });
  const list = h('div', { class: 'b24-folders__list', role: 'list' });
  const select = h('select', { class: 'b24-select b24-folders__select', 'aria-label': options.label ?? t('Папки') }) as HTMLSelectElement;
  const addBtn = options.onAdd ? h('button', { type: 'button', class: 'b24-btn b24-btn--link b24-btn--sm b24-folders__add' }, html(icon('plus', { size: 16 })), h('span', {}, options.addLabel ?? t('Папка'))) : null;
  if (addBtn) addBtn.addEventListener('click', () => options.onAdd!());
  root.append(selectField(select), list, ...(addBtn ? [addBtn] : []));
  host.append(root);

  const emit = (id: string) => {
    const item = items.find((i) => i.id === id);
    if (!item) return;
    options.onSelect?.(id, item);
    root.dispatchEvent(new CustomEvent('b24:folder-select', { detail: { id, item }, bubbles: true }));
  };
  const choose = (id: string) => { if (id === active) return; active = id; paintActive(); emit(id); };
  const counter = (c: FolderItem['count']) => (c == null || c === '' ? '' : h('span', { class: 'b24-counter b24-counter--gray b24-folders__count' }, String(c)));
  const render = () => {
    list.textContent = '';
    let group: string | undefined;
    for (const it of items) {
      if (it.group && it.group !== group) { group = it.group; list.append(h('div', { class: 'b24-folders__group' }, it.group)); }
      const el = h(it.href ? 'a' : 'button', { class: 'b24-folders__item', 'data-id': it.id, role: 'listitem', ...(it.href ? { href: it.href } : { type: 'button' }), style: it.level ? `--b24-level:${it.level}` : undefined },
        html(icon(it.icon ?? 'folder', { size: 18 })), h('span', { class: 'b24-folders__label' }, it.label), counter(it.count));
      el.addEventListener('click', (ev) => {
        const e = ev as MouseEvent;
        if (it.href && (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1)) return;
        if (it.href && !options.onSelect) { active = it.id; paintActive(); return; }
        e.preventDefault();
        choose(it.id);
      });
      const row = h('div', { class: 'b24-folders__row' }, el);
      if (options.actions && !it.locked) {
        const menuBtn = h('button', { type: 'button', class: 'b24-folders__menu', 'aria-label': t('Действия с папкой {name}', { name: it.label }), 'aria-haspopup': 'menu' }, html(icon('moreVertical', { size: 16 })));
        menuBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const its = typeof options.actions === 'function' ? options.actions(it) : options.actions!;
          menuBtn.setAttribute('aria-expanded', 'true');
          openMenuUnder(menuBtn, its, { align: 'end', onClose: () => menuBtn.removeAttribute('aria-expanded') });
        });
        row.append(menuBtn);
      }
      list.append(row);
    }
    select.replaceChildren(...items.map((it) => new Option(it.count != null && it.count !== '' ? `${it.label} (${it.count})` : it.label, it.id, false, it.id === active)));
    paintActive();
  };
  const paintActive = () => {
    list.querySelectorAll<HTMLElement>('.b24-folders__item').forEach((el) => {
      const on = el.dataset.id === active;
      el.classList.toggle('is-active', on);
      if (on) el.setAttribute('aria-current', 'true'); else el.removeAttribute('aria-current');
    });
    if (select.value !== (active ?? '')) select.value = active ?? '';
  };
  // клавиатура: ↑/↓ по пунктам, Home/End — первый/последний; Enter/пробел — выбрать (кнопка), Esc в ☰ закрывает меню
  list.addEventListener('keydown', (e) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    const els = Array.from(list.querySelectorAll<HTMLElement>('.b24-folders__item'));
    const cur = els.indexOf((e.target as HTMLElement).closest<HTMLElement>('.b24-folders__item')!);
    if (cur < 0) return;
    e.preventDefault();
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? els.length - 1 : (cur + (e.key === 'ArrowDown' ? 1 : -1) + els.length) % els.length;
    els[next]?.focus();
  });
  select.addEventListener('change', () => {
    const it = items.find((i) => i.id === select.value);
    if (it?.href && !options.onSelect) { location.href = it.href; return; }
    choose(select.value);
  });
  render();

  return Object.assign(destroyable(() => root.remove()), {
    element: root,
    setItems(v: FolderItem[]) { items = v.slice(); render(); },
    getActive: () => active,
    setActive(id: string | null, e?: boolean | { emit?: boolean }) { active = id; paintActive(); if (id && (e === true || (typeof e === 'object' && e.emit))) emit(id); },
    setCount(id: string, count: FolderItem['count']) { const it = items.find((i) => i.id === id); if (!it) return; it.count = count; render(); },
  });
}
