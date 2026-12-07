/**
 * Софтфон в браузере: клавиатура-набиратель, карточка звонка, статус линии, индикатор уровня микрофона.
 * Сами звонки (WebRTC, SIP, телефония Битрикс24) — ваш код: компоненты показывают состояние и сообщают о действиях.
 *
 *   createDialpad(host, { onDial, onKey, mode })      — поле номера и кнопки 1–9 * 0 #, ввод с клавиатуры, вставка с нормализацией
 *   createCallCard(host, { state, name, number, … })  — «Ответить / Отклонить» или таймер, «Без звука / Удержание / Клавиши / Перевести», «Завершить»
 *   createLineStatus(host, { status, onChange })      — точка online / away / offline / disconnected, подпись, выбор «На линии / Перерыв»
 *   createMicMeter(host, { level })                   — уровень микрофона; connect(stream) считает его сам
 *   normalizePhone(text, { internalMaxLength }), formatPhone(number)
 * Карточку и клавиатуру удобно показывать над кнопкой: popover(anchor, { content: card.element }).
 */
import { icon, type IconName } from '../icons';
import { avatarHtml } from './avatar';
import { h, html } from './dom';
import { t } from './i18n';
import { showFloat, type FloatHandle } from './float';
import { storageGet, storageSet } from './storage';

/* ── Номера ──────────────────────────────────────────────── */

/**
 * Привести номер к виду для набора: оставляет цифры, «+», «*», «#»; российские «8…» и «7…» (до 11 цифр) и «9…» (10 цифр) — в «+7…».
 * «8 (999) 123-45-67» → «+79991234567». Короткие номера и номера других стран не меняются.
 */
export interface NormalizePhoneOptions {
  /** номера из не более чем N цифр (без «+») — внутренние (7xx, 8xx, 1001): остаются как есть, не превращаются в «+7…» */
  internalMaxLength?: number;
}
export function normalizePhone(text: string, options: NormalizePhoneOptions = {}): string {
  const raw = String(text ?? '').replace(/[^\d+*#]/g, '');
  if (!raw) return '';
  if (/[*#]/.test(raw)) return raw;                                   // сервисные коды: *100#
  const plus = raw.startsWith('+');
  const digits = raw.replace(/\D/g, '');
  // «8…» и «7…» без плюса — российский номер: заменяем на «+7» уже по ходу набора (до 11 цифр)
  if (!plus && options.internalMaxLength && digits.length <= options.internalMaxLength) return digits;
  if (!plus && digits.length >= 2 && digits.length <= 11 && (digits[0] === '8' || digits[0] === '7')) return `+7${digits.slice(1)}`;
  if (!plus && digits.length === 10 && digits[0] === '9') return `+7${digits}`;
  if (plus && digits.startsWith('8') && digits.length === 11) return `+7${digits.slice(1)}`;
  return (plus ? '+' : '') + digits;
}

/** «+79991234567» → «+7 (999) 123-45-67»; остальное — как есть. */
export function formatPhone(number: string, options: NormalizePhoneOptions = {}): string {
  const n = normalizePhone(number, options);
  const m = /^\+7(\d{0,3})(\d{0,3})(\d{0,2})(\d{0,2})$/.exec(n);
  if (!m || n.length < 3) return n;
  const [, a, b, c, d] = m;
  return `+7${a ? ` (${a}${a.length === 3 ? ')' : ''}` : ''}${b ? ` ${b}` : ''}${c ? `-${c}` : ''}${d ? `-${d}` : ''}`;
}

/* ── Клавиатура ──────────────────────────────────────────── */

const KEYS: Array<[string, string]> = [['1', ''], ['2', 'ABC'], ['3', 'DEF'], ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'], ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'], ['*', ''], ['0', '+'], ['#', '']];

export interface DialpadOptions {
  /** номер в поле */
  value?: string;
  /** dial — набор номера и кнопка вызова; dtmf — тоны во время звонка: каждое нажатие уходит в onKey */
  mode?: 'dial' | 'dtmf';
  /** «Позвонить»: number — нормализованный («+79991234567»), formatted — как в поле */
  onDial?: (number: string, formatted: string) => void;
  /** нажата клавиша (в режиме dtmf — тон, в dial — ввод символа) */
  onKey?: (key: string) => void;
  onChange?: (number: string) => void;
  /** слушать клавиатуру компьютера на всём документе, пока клавиатура на странице (для popover); по умолчанию — только когда фокус внутри */
  captureKeyboard?: boolean;
  /** нормализовать вставленный и введённый номер (по умолчанию да) */
  normalize?: boolean;
  /** внутренние номера из не более чем N цифр (7xx, 8xx, 1001) не превращать в «+7…»: internalMaxLength: 4 */
  internalMaxLength?: number;
  /** подпись кнопки вызова */
  dialLabel?: string;
  /** кнопка вызова: round — круглая зелёная трубка по центру под клавиатурой (по умолчанию), wide — широкая с подписью */
  callButton?: 'round' | 'wide';
  disabled?: boolean;
}
export interface DialpadHandle {
  element: HTMLElement;
  getValue(): string;
  setValue(number: string): void;
  clear(): void;
  setMode(mode: 'dial' | 'dtmf'): void;
  setDisabled(disabled: boolean): void;
  focus(): void;
  destroy(): void;
}

export function createDialpad(host: HTMLElement, options: DialpadOptions = {}): DialpadHandle {
  let mode: 'dial' | 'dtmf' = options.mode ?? 'dial';
  let value = '';
  const norm = options.normalize !== false;
  const np: NormalizePhoneOptions = { internalMaxLength: options.internalMaxLength };
  const root = h('div', { class: 'b24-dialpad', role: 'group', 'aria-label': t('Набор номера') });
  const input = h('input', { type: 'tel', class: 'b24-dialpad__input', inputmode: 'tel', autocomplete: 'off', placeholder: t('Номер телефона'), 'aria-label': t('Номер телефона'), spellcheck: 'false' }) as HTMLInputElement;
  const back = h('button', { type: 'button', class: 'b24-dialpad__back', 'aria-label': t('Стереть'), title: t('Стереть') }, html(icon('arrowLeft', { size: 18 })));
  const display = h('div', { class: 'b24-dialpad__display' }, input, back);
  const grid = h('div', { class: 'b24-dialpad__grid' });
  const wide = options.callButton === 'wide';
  const dialText = options.dialLabel ?? t('Позвонить');
  const call = wide
    ? h('button', { type: 'button', class: 'b24-btn b24-btn--success b24-dialpad__call is-wide' }, html(icon('phone', { size: 18 })), h('span', {}, dialText))
    : h('button', { type: 'button', class: 'b24-dialpad__call is-round', 'aria-label': dialText, title: dialText }, html(icon('phone', { size: 26 })));
  const tones = h('div', { class: 'b24-dialpad__tones', 'aria-live': 'polite' });
  const keyEls = new Map<string, HTMLButtonElement>();
  for (const [k, letters] of KEYS) {
    const b = h('button', { type: 'button', class: 'b24-dialpad__key', 'data-key': k, 'aria-label': letters && k !== '0' ? `${k}, ${letters}` : k === '0' ? '0, +' : k }, h('span', { class: 'b24-dialpad__digit' }, k), h('span', { class: 'b24-dialpad__letters' }, letters)) as HTMLButtonElement;
    keyEls.set(k, b);
    grid.append(b);
  }
  root.append(display, grid, tones, call);
  host.append(root);

  const paintValue = () => {
    input.value = norm ? formatPhone(value, np) : value;
    back.hidden = mode === 'dtmf' || !value;
    call.disabled = !value || !!options.disabled;
    input.readOnly = mode === 'dtmf';
  };
  const setMode = (m: 'dial' | 'dtmf') => {
    mode = m;
    root.classList.toggle('is-dtmf', m === 'dtmf');
    call.hidden = m === 'dtmf';
    tones.hidden = m !== 'dtmf';
    display.hidden = false;
    if (m === 'dtmf') { tones.textContent = ''; input.placeholder = ''; } else input.placeholder = t('Номер телефона');
    paintValue();
  };
  const emitChange = () => options.onChange?.(norm ? normalizePhone(value, np) : value);
  const flash = (k: string) => {
    const b = keyEls.get(k);
    if (!b) return;
    b.classList.add('is-pressed');
    setTimeout(() => b.classList.remove('is-pressed'), 120);
  };
  const press = (k: string) => {
    options.onKey?.(k);
    flash(k);
    if (mode === 'dtmf') { tones.textContent += k; return; }
    value += k;
    value = norm ? normalizePhone(value, np) || value : value;
    paintValue();
    emitChange();
  };
  const dial = () => {
    if (mode !== 'dial' || !value || options.disabled) return;
    const number = norm ? normalizePhone(value, np) : value;
    options.onDial?.(number, formatPhone(number, np));
  };

  // кнопки: 0 с удержанием — «+»
  let longTimer = 0;
  let longDone = false;
  grid.addEventListener('pointerdown', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('.b24-dialpad__key');
    if (!b || options.disabled) return;
    longDone = false;
    if (b.dataset.key === '0' && mode === 'dial' && !value) {
      longTimer = window.setTimeout(() => { longDone = true; press('+'); }, 500);
    }
  });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) grid.addEventListener(ev, () => clearTimeout(longTimer));
  grid.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('.b24-dialpad__key');
    if (!b || options.disabled) return;
    if (longDone) { longDone = false; return; }
    press(b.dataset.key!);
    if (window.matchMedia('(pointer: fine)').matches) input.focus({ preventScroll: true });
  });
  back.addEventListener('click', () => { value = value.slice(0, -1); paintValue(); emitChange(); input.focus({ preventScroll: true }); });
  back.addEventListener('contextmenu', (e) => { e.preventDefault(); handle.clear(); });
  call.addEventListener('click', dial);

  // ввод в поле: оставляем допустимые символы, нормализуем на лету
  input.addEventListener('input', () => {
    value = input.value.replace(/[^\d+*#]/g, '');
    value = norm ? normalizePhone(value, np) : value;
    paintValue();
    input.setSelectionRange(input.value.length, input.value.length);
    emitChange();
  });
  input.addEventListener('paste', (e) => {
    const text = e.clipboardData?.getData('text') ?? '';
    if (!text) return;
    e.preventDefault();
    value = norm ? normalizePhone(text, np) : text.replace(/[^\d+*#]/g, '');
    paintValue();
    emitChange();
  });

  // клавиатура компьютера: цифры, *, #, Backspace, Enter
  const onKeydown = (e: KeyboardEvent) => {
    if (options.disabled || e.ctrlKey || e.metaKey || e.altKey) return;
    const inField = e.target === input;
    if (e.key === 'Enter') { if (mode === 'dial' && (inField || root.contains(e.target as Node) || options.captureKeyboard)) { e.preventDefault(); dial(); } return; }
    if (mode === 'dtmf' || !inField) {
      if (/^[0-9*#]$/.test(e.key)) {
        if (!inField && !root.contains(e.target as Node) && !options.captureKeyboard) return;
        if ((e.target as HTMLElement | null)?.matches?.('input, textarea, select, [contenteditable]') && e.target !== input) return;
        e.preventDefault();
        press(e.key);
      } else if (e.key === 'Backspace' && mode === 'dial' && (root.contains(e.target as Node) || options.captureKeyboard) && !inField) {
        e.preventDefault();
        value = value.slice(0, -1); paintValue(); emitChange();
      }
      return;
    }
    // в поле: события клавиш для DTMF не нужны; запрещаем буквы
    if (e.key.length === 1 && !/[0-9*#+()\-\s]/.test(e.key)) e.preventDefault();
    else if (/^[0-9*#]$/.test(e.key)) options.onKey?.(e.key);
  };
  const keyTarget: Document | HTMLElement = options.captureKeyboard ? document : root;
  keyTarget.addEventListener('keydown', onKeydown as EventListener);

  setMode(mode);
  if (options.value) { value = norm ? normalizePhone(options.value, np) : options.value; paintValue(); }
  if (options.disabled) root.classList.add('is-disabled');

  const handle: DialpadHandle = {
    element: root,
    getValue: () => (norm ? normalizePhone(value, np) : value),
    setValue(n) { value = norm ? normalizePhone(n, np) : n; paintValue(); emitChange(); },
    clear() { value = ''; tones.textContent = ''; paintValue(); emitChange(); },
    setMode,
    setDisabled(d) {
      options.disabled = d;
      root.classList.toggle('is-disabled', d);
      keyEls.forEach((b) => { b.disabled = d; });
      input.disabled = d;
      paintValue();
    },
    focus: () => input.focus(),
    destroy() { keyTarget.removeEventListener('keydown', onKeydown as EventListener); clearTimeout(longTimer); root.remove(); },
  };
  return handle;
}

/* ── Карточка звонка ─────────────────────────────────────── */

export type CallState = 'incoming' | 'dialing' | 'active' | 'held' | 'ended';
export interface CallCardAction { id: string; label: string; icon: IconName; /** переключатель (нажат / отжат) */ toggle?: boolean; pressed?: boolean; disabled?: boolean }
export interface CallCardOptions {
  state?: CallState;
  name?: string;
  number?: string;
  avatar?: string;
  /** подпись под именем, например «Линия: Доставка» */
  meta?: string;
  /** цвет акцента: полоса сверху карточки и цвет таймера (например, цвет бренда линии) */
  accent?: string;
  /** метка бренда / линии в углу карточки: значок или логотип и подпись; своё содержимое — slots.brand */
  brand?: { label?: string; icon?: IconName; src?: string; color?: string };
  /** когда ответили: таймер считает от этого момента (по умолчанию — от перехода в active) */
  startedAt?: number | Date;
  /** кнопки активного звонка; по умолчанию «Без звука», «Удержание», «Клавиши», «Перевести» */
  actions?: CallCardAction[];
  /**
   * «Не модальный» режим: карточка плавает поверх страницы без затемнения и блокировки; страница остаётся живой.
   * true — справа вверху под шапкой, или { position: 'top-right' | 'top-left' | 'bottom-right' }. Карточка вставляется в host
   * (по умолчанию document.body). Кнопка «Свернуть» превращает её в полоску внизу экрана: имя, таймер, «Развернуть», «Завершить».
   */
  floating?: boolean | { position?: 'top-right' | 'top-left' | 'bottom-right' };
  /**
   * Перетаскивание плавающей карточки за шапку (имя, номер, метка бренда — не за кнопки и поля): мышь, палец, Alt + стрелки
   * (Shift — крупнее), двойной щелчок по шапке — на место по умолчанию. Карточка не выходит за окно, при изменении окна и высоты
   * возвращается в видимую область. По умолчанию включено для floating; на ≤768px карточка на всю ширину и не двигается. Тянуть можно за всю верхнюю строку (метка бренда, пустое место, таймер — не за кнопки) и за свёрнутую полоску (её позиция — отдельно, storageKey + ':min').
   */
  draggable?: boolean;
  /** где запомнить позицию (B24UI.setStorage / localStorage); по умолчанию 'b24-callcard:pos' (свёрнутая полоска — ':min'), false — не запоминать */
  storageKey?: string | false;
  /** позиция изменилась (в px от левого верхнего угла окна); null — вернули на место по умолчанию */
  onMove?: (pos: { x: number; y: number } | null) => void;
  /** блок клиента (аватар, имя, номер) — кнопка: клик, Enter и Space вызывают onContactClick, справа шеврон «›», aria-label «Карточка клиента: {name}». Без обработчика блок обычный */
  onContactClick?: () => void;
  /**
   * Где показывать таймер: 'body' — крупно под клиентом (по умолчанию); 'header' — в верхней строке справа перед «–», цветом акцента;
   * 'contact' — во второй строке блока клиента после номера («+7 (909) 055-55-75 · 0:47»); там же статус: «Звонит…», «Завершён 2:03».
   */
  timerPlacement?: 'body' | 'header' | 'contact';
  /** свёрнута сразу (для floating) */
  minimized?: boolean;
  onMinimize?: (minimized: boolean) => void;
  /** «Закрыть» после завершения звонка (в состоянии ended и в полоске); без обработчика кнопки нет */
  onClose?: () => void;
  closeLabel?: string;
  onAnswer?: () => void;
  onDecline?: () => void;
  onHangup?: () => void;
  /** нажата кнопка действия; для toggle — pressed уже новое состояние */
  onAction?: (id: string, pressed: boolean) => void;
}
export interface CallCardHandle {
  element: HTMLElement;
  /** контейнеры: customer — карточка клиента под именем (заказы, «Новый заказ»); extra — под кнопками (клавиатура, индикатор микрофона) */
  slots: { brand: HTMLElement; customer: HTMLElement; extra: HTMLElement };
  setAccent(color: string | null): void;
  setBrand(brand: CallCardOptions['brand'] | null): void;
  /** свернуть в полоску внизу экрана / развернуть (floating) */
  minimize(): void;
  restore(): void;
  isMinimized(): boolean;
  /** позиция после перетаскивания; null — по умолчанию */
  getPosition(): { x: number; y: number } | null;
  /** задать позицию (в пределах окна); null — вернуть на место по умолчанию */
  setPosition(pos: { x: number; y: number } | null): void;
  /** extra.text — свой текст итога вместо стандартного («Ответил коллега», «Звонок прервался»); extra.startedAt — начало разговора */
  setState(state: CallState, extra?: { text?: string; startedAt?: number | Date }): void;
  getState(): CallState;
  /** свой текст под именем (null — вернуть стандартный) */
  setStatusText(text: string | null): void;
  /** когда начался разговор: таймер перейдёт на это время (при ringing → talking) */
  setStartedAt(startedAt: number | Date | null): void;
  setInfo(patch: { name?: string; number?: string; avatar?: string; meta?: string }): void;
  setPressed(id: string, pressed: boolean): void;
  setActions(actions: CallCardAction[]): void;
  /** длительность разговора, секунды */
  getDuration(): number;
  destroy(): void;
}

const DEFAULT_ACTIONS = (): CallCardAction[] => [
  { id: 'mute', label: t('Без звука'), icon: 'micOff', toggle: true },
  { id: 'hold', label: t('Удержание'), icon: 'pause', toggle: true },
  { id: 'keys', label: t('Клавиши'), icon: 'grid', toggle: true },
  { id: 'transfer', label: t('Перевести'), icon: 'phoneForward' },
];
/** Круглая кнопка действия звонка (зелёная «Ответить», красные «Отклонить» и «Завершить») с подписью под ней. */
function roundCta(cls: string, ico: IconName, label: string, onClick: () => void): HTMLElement {
  const green = cls.includes('answer');
  const b = h('button', { type: 'button', class: `b24-callcard__round ${green ? 'is-answer' : 'is-end'} ${cls}`, 'aria-label': label, title: label }, html(icon(ico, { size: 24 })));
  b.addEventListener('click', onClick);
  return h('span', { class: 'b24-callcard__cta' }, b, h('span', { class: 'b24-callcard__cta-label' }, label));
}
export const formatCallTime = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

export function createCallCard(host: HTMLElement, options: CallCardOptions = {}): CallCardHandle {
  let state: CallState = options.state ?? 'incoming';
  const info = { name: options.name ?? '', number: options.number ?? '', avatar: options.avatar, meta: options.meta };
  let actions = (options.actions ?? DEFAULT_ACTIONS()).map((a) => ({ ...a }));
  let startedAt: number | null = options.startedAt != null ? +new Date(options.startedAt) : null;
  let timer = 0;
  const floating = !!options.floating;
  const pos = typeof options.floating === 'object' ? options.floating.position ?? 'top-right' : 'top-right';
  const root = h('div', { class: 'b24-callcard', role: 'group' });
  const who = h('div', { class: 'b24-callcard__who' });
  if (options.onContactClick) {
    who.classList.add('is-button');
    who.setAttribute('role', 'button');
    who.tabIndex = 0;
    who.addEventListener('click', () => options.onContactClick!());
    who.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); options.onContactClick!(); } });
  }
  const status = h('div', { class: 'b24-callcard__status', 'aria-live': 'off' });
  const customer = h('div', { class: 'b24-callcard__customer' });
  const brandSlot = h('div', { class: 'b24-callcard__brand' });
  const buttons = h('div', { class: 'b24-callcard__actions' });
  const foot = h('div', { class: 'b24-callcard__foot' });
  const extra = h('div', { class: 'b24-callcard__extra' });
  // полоска внизу экрана: имя, таймер, «Развернуть», «Завершить»
  const miniName = h('span', { class: 'b24-callcard__mini-name' });
  const miniTime = h('span', { class: 'b24-callcard__mini-time' });
  const miniRestore = h('button', { type: 'button', class: 'b24-callcard__mini-btn', 'aria-label': t('Развернуть'), title: t('Развернуть') }, html(icon('chevronUp', { size: 18 })));
  const miniAnswer = h('button', { type: 'button', class: 'b24-callcard__mini-btn b24-callcard__mini-answer', 'aria-label': t('Ответить'), title: t('Ответить'), hidden: '' }, html(icon('phone', { size: 16 })));
  const miniEnd = h('button', { type: 'button', class: 'b24-callcard__mini-btn b24-callcard__mini-end', 'aria-label': t('Завершить'), title: t('Завершить') }, html(icon('phone', { size: 16 })));
  const mini = h('div', { class: 'b24-callcard__mini' }, miniName, miniTime, miniRestore, miniAnswer, miniEnd);
  let customText: string | null = null;
  const minBtn = h('button', { type: 'button', class: 'b24-callcard__min', 'aria-label': t('Свернуть'), title: t('Свернуть') }, html(icon('minus', { size: 16 })));
  const placement = options.timerPlacement ?? 'body';
  const headTimer = h('span', { class: 'b24-callcard__head-timer', hidden: '' });
  const head = h('div', { class: 'b24-callcard__head' }, brandSlot, h('span', { class: 'b24-callcard__head-fill' }), headTimer, minBtn);
  root.append(head, who, status, customer, buttons, foot, extra, mini);
  if (floating) { root.classList.add('b24-callcard--floating', `is-${pos}`); root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'false'); }
  else minBtn.hidden = true;
  (floating && host === document.body ? document.body : host).append(root);
  let minimized = false;
  let moved: { x: number; y: number } | null = null;

  const duration = () => (startedAt ? Math.max(0, Math.round((Date.now() - startedAt) / 1000)) : 0);
  let contactTimer: HTMLElement | null = null;
  const paintHead = () => {
    head.hidden = brandSlot.hidden && minBtn.hidden && headTimer.hidden;
  };
  const paintStatus = () => {
    const live = state === 'active' || state === 'held';
    const time = formatCallTime(duration());
    if (customText != null) {
      status.textContent = placement === 'contact' ? '' : customText;
      status.classList.remove('is-timer');
      status.hidden = placement === 'contact';
      miniTime.textContent = customText;
      headTimer.hidden = true;
      if (contactTimer) contactTimer.textContent = customText;
      paintHead();
      return;
    }
    const text = { incoming: t('Входящий звонок…'), dialing: t('Соединение…'), held: t('На удержании'), ended: t('Звонок завершён'), active: time }[state];
    const full = state === 'held' && startedAt ? `${text} · ${time}` : state === 'ended' && startedAt ? `${text} · ${time}` : text;
    miniTime.textContent = live ? time : full;
    if (placement === 'header') {
      // таймер — в верхней строке; под клиентом остаются только состояния без времени
      headTimer.textContent = time;
      headTimer.hidden = !live;
      status.hidden = state === 'active';
      status.textContent = state === 'held' ? t('На удержании') : state === 'active' ? '' : full;
      status.classList.remove('is-timer');
    } else if (placement === 'contact') {
      headTimer.hidden = true;
      status.hidden = true;
      status.classList.remove('is-timer');
      if (contactTimer) contactTimer.textContent = { incoming: t('Звонит…'), dialing: t('Соединение…'), held: startedAt ? `${t('На удержании')} · ${time}` : t('На удержании'), ended: startedAt ? `${t('Завершён')} ${time}` : t('Завершён'), active: time }[state];
    } else {
      headTimer.hidden = true;
      status.hidden = false;
      status.textContent = full;
      status.classList.toggle('is-timer', state === 'active');
    }
    paintHead();
  };
  const paintWho = () => {
    contactTimer = null;
    let line: HTMLElement | string = '';
    if (placement === 'contact') {
      // вторая строка: «+7 (909) 055-55-75 · 0:47» / «Звонит…» / «Завершён 2:03»
      contactTimer = h('span', { class: 'b24-callcard__ctimer' });
      line = h('div', { class: 'b24-callcard__number' }, ...(info.name && info.number ? [formatPhone(info.number), h('span', { class: 'b24-callcard__sep', 'aria-hidden': 'true' }, ' · ')] : []), contactTimer);
    } else if (info.name && info.number) line = h('div', { class: 'b24-callcard__number' }, formatPhone(info.number));
    who.replaceChildren(
      html(avatarHtml(info.name || info.number || '?', info.avatar, 'lg')).firstElementChild!,
      h('div', { class: 'b24-callcard__text' },
        h('div', { class: 'b24-callcard__name' }, info.name || formatPhone(info.number)),
        line,
        info.meta ? h('div', { class: 'b24-callcard__meta' }, info.meta) : ''),
    );
    if (options.onContactClick) {
      who.append(h('span', { class: 'b24-callcard__chev', 'aria-hidden': 'true' }, html(icon('chevronRight', { size: 18 }))));
      who.setAttribute('aria-label', t('Карточка клиента: {name}', { name: info.name || formatPhone(info.number) }));
    }
    root.setAttribute('aria-label', `${info.name || info.number}`);
    miniName.textContent = info.name || formatPhone(info.number);
    paintStatus();
  };
  // кнопки пересоздаются только когда изменилось их содержимое: пересоздание между нажатием и отпусканием глотает клик
  let paintedActions = false;
  let paintedFoot = '';
  const paintButtons = (force = false) => {
    buttons.hidden = state === 'incoming' || state === 'ended';
    if (force || !paintedActions) {
      paintedActions = true;
      buttons.replaceChildren(...actions.map((a) => {
      const b = h('button', { type: 'button', class: `b24-callcard__action${a.pressed ? ' is-pressed' : ''}`, 'data-action': a.id, 'aria-pressed': a.toggle ? String(!!a.pressed) : undefined, disabled: a.disabled || undefined },
        h('span', { class: 'b24-callcard__action-icon' }, html(icon(a.icon, { size: 20 }))), h('span', { class: 'b24-callcard__action-label' }, a.label));
      b.addEventListener('click', () => {
        if (a.toggle) { a.pressed = !a.pressed; b.classList.toggle('is-pressed', !!a.pressed); b.setAttribute('aria-pressed', String(!!a.pressed)); }
        if (a.id === 'hold' && a.toggle) handle.setState(a.pressed ? 'held' : 'active');
        options.onAction?.(a.id, !!a.pressed);
      });
      return b;
      }));
    }
    const footKey = `${state === 'held' ? 'active' : state}`;
    if (footKey === paintedFoot) return;
    paintedFoot = footKey;
    foot.replaceChildren();
    if (state === 'incoming') {
      foot.append(
        roundCta('b24-callcard__answer', 'phone', t('Ответить'), () => options.onAnswer?.()),
        roundCta('b24-callcard__decline', 'phone', t('Отклонить'), () => options.onDecline?.()),
      );
    } else if (state === 'ended') {
      if (options.onClose) {
        const close = h('button', { type: 'button', class: 'b24-btn b24-btn--secondary b24-callcard__close' }, options.closeLabel ?? t('Закрыть'));
        close.addEventListener('click', () => options.onClose?.());
        foot.append(close);
      }
    } else {
      foot.append(roundCta('b24-callcard__hangup', 'phone', t('Завершить'), () => options.onHangup?.()));
    }
  };
  const tick = () => { if (state === 'active' || state === 'held') paintStatus(); };
  const sync = () => {
    root.className = `b24-callcard${floating ? ` b24-callcard--floating is-${pos}` : ''}${minimized ? ' is-minimized' : ''}${(minimized ? movedMin : moved) ? ' is-moved' : ''}${accentOn ? ' has-accent' : ''} is-${state}`;
    minBtn.hidden = !floating || state === 'ended';
    paintHead();
    // в полоске: входящий — «Ответить» и «Отклонить», завершён — «Закрыть», иначе «Завершить»
    miniAnswer.hidden = state !== 'incoming';
    const endLabel = state === 'incoming' ? t('Отклонить') : state === 'ended' ? options.closeLabel ?? t('Закрыть') : t('Завершить');
    miniEnd.setAttribute('aria-label', endLabel);
    miniEnd.title = endLabel;
    miniEnd.hidden = state === 'ended' && !options.onClose;
    miniEnd.classList.toggle('is-close', state === 'ended');
    miniEnd.innerHTML = icon(state === 'ended' ? 'close' : 'phone', { size: 16 });
    paintStatus();
    paintButtons();
    clearInterval(timer);
    if (state === 'active' || state === 'held') timer = window.setInterval(tick, 1000);
  };

  const paintBrand = (b: CallCardOptions['brand'] | null | undefined) => {
    brandSlot.replaceChildren();
    if (!b) { brandSlot.hidden = true; paintHead(); return; }
    brandSlot.hidden = false;
    paintHead();
    if (b.color) brandSlot.style.setProperty('--_brand', b.color); else brandSlot.style.removeProperty('--_brand');
    if (b.src) brandSlot.append(h('img', { src: b.src, alt: '', class: 'b24-callcard__brand-logo' }));
    else if (b.icon) brandSlot.append(html(icon(b.icon, { size: 14 })));
    if (b.label) brandSlot.append(h('span', {}, b.label));
  };
  let accentOn = false;
  const paintAccent = (c: string | null | undefined) => {
    if (c) root.style.setProperty('--_accent', c); else root.style.removeProperty('--_accent');
    accentOn = !!c;
    root.classList.toggle('has-accent', accentOn);
  };
  paintBrand(options.brand);
  paintAccent(options.accent);
  const setMinimized = (min: boolean) => {
    if (!floating || min === minimized) return;
    minimized = min;
    root.classList.toggle('is-minimized', min);
    afterMode();
    options.onMinimize?.(min);
  };
  minBtn.addEventListener('click', () => setMinimized(true));
  miniRestore.addEventListener('click', () => setMinimized(false));
  mini.addEventListener('click', (e) => { if (!(e.target as HTMLElement).closest('button')) setMinimized(false); });
  miniEnd.addEventListener('click', () => { if (state === 'incoming') options.onDecline?.(); else if (state === 'ended') options.onClose?.(); else options.onHangup?.(); });
  miniAnswer.addEventListener('click', () => options.onAnswer?.());

  // перетаскивание плавающей карточки (за всю верхнюю строку) и свёрнутой полоски (позиции хранятся отдельно)
  const draggable = floating && options.draggable !== false;
  const posKey = options.storageKey === false ? null : options.storageKey ?? 'b24-callcard:pos';
  let movedMin: { x: number; y: number } | null = null;
  let offDrag = () => {};
  let applyPos: (p: { x: number; y: number } | null) => void = () => {};
  let afterMode = () => {};
  let restoreTimer = 0;
  let suppressClickUntil = 0;
  if (draggable) {
    const narrow = () => matchMedia('(max-width: 768px)').matches;
    const cur = () => (minimized ? movedMin : moved);
    const keyOf = () => (posKey ? (minimized ? `${posKey}:min` : posKey) : null);
    const clamp = (p: { x: number; y: number }) => {
      const r = root.getBoundingClientRect();
      const w = r.width || (minimized ? 420 : 320);
      const hh = r.height || (minimized ? 48 : 200);
      return { x: Math.round(Math.min(Math.max(8, p.x), Math.max(8, innerWidth - w - 8))), y: Math.round(Math.min(Math.max(8, p.y), Math.max(8, innerHeight - hh - 8))) };
    };
    const paint = () => {
      const p = cur();
      root.classList.toggle('is-moved', !!p);
      if (p) { root.style.setProperty('--_x', `${p.x}px`); root.style.setProperty('--_y', `${p.y}px`); }
      else { root.style.removeProperty('--_x'); root.style.removeProperty('--_y'); }
    };
    const save = () => { const k = keyOf(); if (k) { const p = cur(); storageSet(k, p ? JSON.stringify(p) : null); } };
    const place = (p: { x: number; y: number } | null, persist: boolean) => {
      const v = p ? clamp(p) : null;
      if (minimized) movedMin = v; else moved = v;
      paint();
      if (persist) { save(); options.onMove?.(v ? { ...v } : null); }
    };
    applyPos = (p) => place(p, true);
    // начало — текущее место карточки на экране
    const current = () => { const r = root.getBoundingClientRect(); return { x: r.left, y: r.top }; };
    // ручки: вся верхняя строка (бренд, пустое место, таймер), блок клиента без onContactClick, статус и свёрнутая полоска
    const handles: HTMLElement[] = [head, brandSlot, status, mini];
    if (!options.onContactClick) handles.push(who);
    handles.forEach((el) => el.classList.add('b24-callcard__grip'));
    head.tabIndex = 0;
    head.setAttribute('aria-keyshortcuts', 'Alt+ArrowLeft Alt+ArrowRight Alt+ArrowUp Alt+ArrowDown');
    head.title = t('Перетащите, чтобы переместить; Alt + стрелки; двойной щелчок — на место');
    let drag: { dx: number; dy: number; id: number; x0: number; y0: number; moved: boolean } | null = null;
    const onDown = (e: PointerEvent) => {
      const el = e.currentTarget as HTMLElement;
      if (narrow() || (minimized !== (el === mini)) || (e.pointerType === 'mouse' && e.button !== 0)) return;
      if ((e.target as HTMLElement).closest('button, a, input, textarea, select, [contenteditable]')) return;
      const c = current();
      drag = { dx: e.clientX - c.x, dy: e.clientY - c.y, id: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false };
      el.setPointerCapture?.(e.pointerId);
      root.classList.add('is-dragging');
      e.preventDefault();
    };
    const onMovePtr = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 4) return;
      drag.moved = true;
      place({ x: e.clientX - drag.dx, y: e.clientY - drag.dy }, false);
    };
    const onUp = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const was = drag.moved;
      drag = null;
      root.classList.remove('is-dragging');
      // после перетаскивания полоски click не должен её разворачивать
      if (was) { suppressClickUntil = Date.now() + 350; save(); const p = cur(); options.onMove?.(p ? { ...p } : null); }
    };
    for (const el of handles) {
      el.addEventListener('pointerdown', onDown);
      el.addEventListener('pointermove', onMovePtr);
      el.addEventListener('pointerup', onUp);
      el.addEventListener('pointercancel', onUp);
      el.addEventListener('dblclick', (e) => {
        if ((e.target as HTMLElement).closest('button, a, input')) return;
        if (el === mini) clearTimeout(restoreTimer);
        if ((el === mini) === minimized) place(null, true);
      });
    }
    // клик по полоске разворачивает; с двойным щелчком (сброс позиции) — после короткой паузы
    mini.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('button')) return;
      e.stopImmediatePropagation();
      if (Date.now() < suppressClickUntil) return;
      clearTimeout(restoreTimer);
      restoreTimer = window.setTimeout(() => setMinimized(false), 260);
    }, true);
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || narrow()) return;
      const step = e.shiftKey ? 64 : 16;
      const d = e.key === 'ArrowLeft' ? [-step, 0] : e.key === 'ArrowRight' ? [step, 0] : e.key === 'ArrowUp' ? [0, -step] : e.key === 'ArrowDown' ? [0, step] : null;
      if (!d) return;
      e.preventDefault();
      const c = cur() ?? current();
      place({ x: c.x + d[0], y: c.y + d[1] }, true);
    };
    root.addEventListener('keydown', onKey);
    // окно или высота карточки изменились — вернуть в видимую область
    const reclamp = () => { const p = cur(); if (p) { const c = clamp(p); if (c.x !== p.x || c.y !== p.y) place(c, true); } };
    window.addEventListener('resize', reclamp);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(reclamp) : null;
    ro?.observe(root);
    afterMode = () => { paint(); requestAnimationFrame(reclamp); };
    offDrag = () => { window.removeEventListener('resize', reclamp); ro?.disconnect(); clearTimeout(restoreTimer); };
    // запомненные позиции: карточка и полоска отдельно
    const load = (k: string | null) => {
      if (!k) return null;
      try { const p = JSON.parse(storageGet(k) ?? 'null'); return p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: Math.round(p.x), y: Math.round(p.y) } : null; } catch { return null; }
    };
    moved = load(posKey);
    movedMin = load(posKey ? `${posKey}:min` : null);
    if (moved) { place(moved, false); }
  }
  paintWho();
  if ((state === 'active' || state === 'held') && !startedAt) startedAt = Date.now();
  sync();
  if (options.minimized) setMinimized(true);

  // тосты top-right уходят левее плавающей карточки там, где она реально стоит (угол, перетащенная, с панелью IM): --b24-toast-shift на <html>
  let offShift = () => {};
  if (floating) {
    const html = document.documentElement;
    const shift = () => {
      const r = root.getBoundingClientRect();
      const on = root.isConnected && !minimized && innerWidth > 768 && r.width > 0 && r.right > innerWidth / 2 && r.top < innerHeight / 2;
      if (on) html.style.setProperty('--b24-toast-shift', `${Math.max(20, Math.round(innerWidth - r.left + 12))}px`); else html.style.removeProperty('--b24-toast-shift');
    };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(shift) : null;
    ro?.observe(root);
    const mo = new MutationObserver(shift);
    mo.observe(root, { attributes: true, attributeFilter: ['class', 'style'] });
    window.addEventListener('resize', shift);
    requestAnimationFrame(shift);
    offShift = () => { ro?.disconnect(); mo.disconnect(); window.removeEventListener('resize', shift); html.style.removeProperty('--b24-toast-shift'); };
  }

  const handle: CallCardHandle = {
    element: root,
    slots: { brand: brandSlot, customer, extra },
    setAccent: paintAccent,
    setBrand: (b) => { brandSlot.style.removeProperty('--_brand'); paintBrand(b); },
    minimize: () => setMinimized(true),
    restore: () => setMinimized(false),
    isMinimized: () => minimized,
    getPosition: () => { const p = minimized ? movedMin : moved; return p ? { ...p } : null; },
    setPosition(p) { applyPos(p); },
    setState(next, extra) {
      if (extra?.startedAt != null) startedAt = +new Date(extra.startedAt);
      if (next === state && extra?.text === undefined && extra?.startedAt == null) return;
      if (next === 'active' && !startedAt) startedAt = Date.now();
      customText = extra?.text ?? null;                  // свой текст живёт до следующей смены состояния
      state = next;
      sync();
    },
    setStatusText(text) { customText = text; paintStatus(); },
    setStartedAt(v) { startedAt = v == null ? null : +new Date(v); paintStatus(); },
    getState: () => state,
    setInfo(patch) { Object.assign(info, patch); paintWho(); },
    setPressed(id, pressed) {
      const a = actions.find((x) => x.id === id);
      if (!a) return;
      a.pressed = pressed;
      const b = buttons.querySelector<HTMLElement>(`[data-action="${id}"]`);
      b?.classList.toggle('is-pressed', pressed);
      b?.setAttribute('aria-pressed', String(pressed));
      if (id === 'hold') handle.setState(pressed ? 'held' : 'active');
    },
    setActions(next) { actions = next.map((a) => ({ ...a })); paintButtons(true); },
    getDuration: duration,
    destroy() { clearInterval(timer); offDrag(); offShift(); root.remove(); },
  };
  return handle;
}

/* ── Статус линии ────────────────────────────────────────── */

export type LineStatus = 'online' | 'away' | 'offline' | 'disconnected';
export interface LineStatusOptions {
  status?: LineStatus;
  /** своя подпись; по умолчанию «На линии» / «Перерыв» / «Не на линии» / «Нет связи» */
  label?: string;
  /** задан — подпись превращается в выбор «На линии / Перерыв»; вызывается при выборе */
  onChange?: (status: 'online' | 'away') => void;
  /** подписи вариантов выбора */
  labels?: Partial<Record<LineStatus, string>>;
}
export interface LineStatusHandle {
  element: HTMLElement;
  setStatus(status: LineStatus, label?: string): void;
  getStatus(): LineStatus;
  destroy(): void;
}
const statusLabel = (s: LineStatus, labels?: Partial<Record<LineStatus, string>>) => labels?.[s] ?? { online: t('На линии'), away: t('Перерыв'), offline: t('Не на линии'), disconnected: t('Нет связи') }[s];

/** Индикатор: точка и подпись. С onChange — кнопка с выбором «На линии / Перерыв» (при disconnected и offline выбор недоступен). */
export function createLineStatus(host: HTMLElement, options: LineStatusOptions = {}): LineStatusHandle {
  let status: LineStatus = options.status ?? 'offline';
  let custom = options.label;
  const selectable = !!options.onChange;
  const root = h(selectable ? 'button' : 'span', { class: 'b24-linestatus', ...(selectable ? { type: 'button', 'aria-haspopup': 'menu' } : { role: 'status' }) });
  const dot = h('span', { class: 'b24-linestatus__dot', 'aria-hidden': 'true' });
  const text = h('span', { class: 'b24-linestatus__text' });
  root.append(dot, text);
  if (selectable) root.append(html(icon('chevronDown', { size: 14 })));
  host.append(root);
  let menu: FloatHandle | null = null;

  const paint = () => {
    root.className = `b24-linestatus is-${status}`;
    text.textContent = custom ?? statusLabel(status, options.labels);
    if (selectable) (root as HTMLButtonElement).disabled = status === 'disconnected' || status === 'offline';
  };
  if (selectable) {
    root.addEventListener('click', () => {
      if (menu) { menu.close(); return; }
      const box = h('div', { class: 'b24-chat-menu', role: 'menu' });
      menu = showFloat(root, box, { sheet: false, onClose: () => { menu = null; } });
      for (const s of ['online', 'away'] as const) {
        const it = h('button', { type: 'button', role: 'menuitemradio', 'aria-checked': String(status === s), class: `b24-chat-menu__item b24-linestatus__option is-${s}` }, h('span', { class: 'b24-linestatus__dot' }), h('span', {}, statusLabel(s, options.labels)));
        it.addEventListener('click', () => { menu?.close(); if (s !== status) { status = s; custom = undefined; paint(); options.onChange!(s); } });
        box.append(it);
      }
      menu.reposition();
      (box.querySelector('[aria-checked="true"]') as HTMLElement | null)?.focus();
    });
  }
  paint();
  return {
    element: root,
    setStatus(s, label) { status = s; custom = label; paint(); },
    getStatus: () => status,
    destroy() { menu?.close(); root.remove(); },
  };
}

/* ── Уровень микрофона ───────────────────────────────────── */

export interface MicMeterOptions {
  /** число делений (по умолчанию 10) */
  bars?: number;
  /** начальный уровень 0–1 */
  level?: number;
  label?: string;
  /** выключен: микрофон без звука (серые деления, перечёркнутый значок) */
  muted?: boolean;
}
export interface MicMeterHandle {
  element: HTMLElement;
  setLevel(level: number): void;
  setMuted(muted: boolean): void;
  /** подключить поток getUserMedia: уровень считается сам (RMS, сглаживание) */
  connect(stream: MediaStream): void;
  disconnect(): void;
  destroy(): void;
}

export function createMicMeter(host: HTMLElement, options: MicMeterOptions = {}): MicMeterHandle {
  const n = Math.max(3, options.bars ?? 10);
  const root = h('div', { class: 'b24-micmeter', role: 'meter', 'aria-label': options.label ?? t('Уровень микрофона'), 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '0' });
  const ico = h('span', { class: 'b24-micmeter__icon' }, html(icon('mic', { size: 16 })));
  const bars = h('span', { class: 'b24-micmeter__bars' }, ...Array.from({ length: n }, (_, i) => h('i', { style: `height:${30 + Math.round((i / (n - 1)) * 70)}%` })));
  root.append(ico, bars);
  host.append(root);
  let level = 0;
  const paint = () => {
    const lit = Math.round(level * n);
    Array.from(bars.children).forEach((b, i) => b.classList.toggle('is-on', i < lit));
    root.setAttribute('aria-valuenow', String(Math.round(level * 100)));
  };
  let ctx: AudioContext | null = null;
  let src: MediaStreamAudioSourceNode | null = null;
  let raf = 0;
  const handle: MicMeterHandle = {
    element: root,
    setLevel(l) { level = Math.max(0, Math.min(1, l)); paint(); },
    setMuted(m) { root.classList.toggle('is-muted', m); if (m) { level = 0; paint(); } },
    connect(stream) {
      handle.disconnect();
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      const an = ctx.createAnalyser();
      an.fftSize = 512;
      src = ctx.createMediaStreamSource(stream);
      src.connect(an);
      const buf = new Uint8Array(an.fftSize);
      const loop = () => {
        an.getByteTimeDomainData(buf);
        let sum = 0;
        for (const v of buf) { const x = (v - 128) / 128; sum += x * x; }
        const rms = Math.sqrt(sum / buf.length);
        // громкая речь ≈ 0.2–0.3 RMS: растягиваем и сглаживаем
        const target = root.classList.contains('is-muted') ? 0 : Math.min(1, rms * 3.5);
        level = level * 0.6 + target * 0.4;
        paint();
        raf = requestAnimationFrame(loop);
      };
      loop();
    },
    disconnect() {
      cancelAnimationFrame(raf);
      try { src?.disconnect(); void ctx?.close(); } catch { /* уже закрыт */ }
      src = null; ctx = null;
      level = 0; paint();
    },
    destroy() { handle.disconnect(); root.remove(); },
  };
  if (options.muted) root.classList.add('is-muted');
  handle.setLevel(options.level ?? 0);
  return handle;
}
