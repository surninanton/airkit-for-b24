import { bringToFront, viewportHeight, h, pushLayer } from './dom';
import { t } from './i18n';

/**
 * Выбор времени HH:MM: поле + попап с колонками часов и минут.
 *   <input class="b24-input" name="time" data-b24-timepicker data-step="15" data-min="08:00" data-max="20:00">
 * Значение в input — всегда строка HH:MM (или пусто); при изменении — событие change.
 */

export type TimeStep = 1 | 5 | 10 | 15 | 30;

export interface TimePickerOptions {
  /** шаг минут: 1, 5, 10, 15, 30 (по умолчанию 15) */
  step?: number;
  /** HH:MM */
  min?: string;
  max?: string;
  /** не выводить часы и минуты вне диапазона min–max вместо того, чтобы показывать их выключенными */
  hideDisabled?: boolean;
  /** false — разрешить минуты не кратные шагу (при ручном вводе) */
  strict?: boolean;
  placeholder?: string;
  /** закрывать попап после выбора минут (по умолчанию true) */
  closeOnSelect?: boolean;
  onChange?: (value: string) => void;
  /** выбор завершён (клик по минутам или Enter) — даже если значение не изменилось */
  onSelect?: (value: string) => void;
  /**
   * подпись и выключение отдельных времён: (HH:MM) → { hint: '2 места', disabled: true }
   * или карта { '12:30': { hint: 'нет мест', disabled: true } }. Подпись — мелко под минутами;
   * час выключается, если выключены все его минуты. Ручной ввод выключенного времени не принимается
   */
  slots?: TimeSlots;
}

export interface TimeSlot { hint?: string; disabled?: boolean }
export type TimeSlots = ((time: string) => TimeSlot | null | undefined | void) | Record<string, TimeSlot>;

export interface TimePickerHandle {
  open(): void;
  close(): void;
  isOpen(): boolean;
  getValue(): string;
  /** сменить диапазон без пересоздания (HH:MM; пустое — без границы); значение в поле не меняется, список перерисовывается */
  setRange(min?: string | null, max?: string | null): void;
  setValue(value: string, emit?: boolean): void;
  /** сменить подписи и выключенные времена (функция или карта HH:MM → слот); null — убрать */
  setSlots(slots: TimeSlots | null): void;
  destroy(): void;
}

const ALLOWED_STEPS = [1, 5, 10, 15, 30];
const pad = (n: number) => String(n).padStart(2, '0');
const toMin = (h: number, m: number) => h * 60 + m;
export const formatTime = (minutes: number): string => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;

/**
 * «9» → 09:00, «930» → 09:30, «0930» → 09:30, «9:30» / «09.30» / «9 30» → 09:30, «1430» → 14:30.
 * Возвращает минуты от полуночи или null.
 */
export function parseTime(value: string | null | undefined): number | null {
  if (value == null) return null;
  const s = String(value).trim();
  if (!s) return null;
  let h: number;
  let m: number;
  const sep = s.match(/^(\d{1,2})\s*[:.,\s\-]\s*(\d{1,2})$/);
  if (sep) {
    h = +sep[1];
    m = +sep[2];
  } else if (/^\d{1,4}$/.test(s)) {
    if (s.length <= 2) { h = +s; m = 0; }
    else if (s.length === 3) { h = +s[0]; m = +s.slice(1); }
    else { h = +s.slice(0, 2); m = +s.slice(2); }
  } else {
    return null;
  }
  return h >= 0 && h < 24 && m >= 0 && m < 60 ? toMin(h, m) : null;
}

export function timepicker(input: HTMLInputElement, options: TimePickerOptions = {}): TimePickerHandle {
  const step = ALLOWED_STEPS.includes(Number(options.step)) ? Number(options.step) : 15;
  const strict = options.strict !== false;
  const closeOnSelect = options.closeOnSelect !== false;
  const hideDisabled = options.hideDisabled === true;
  let min = parseTime(options.min) ?? 0;
  let max = parseTime(options.max) ?? toMin(23, 59);

  let opened = false;
  let releaseLayer = () => {};
  let slots: TimeSlots | null = options.slots ?? null;
  const slotOf = (v: number): TimeSlot | null => {
    if (!slots) return null;
    const key = formatTime(v);
    return (typeof slots === 'function' ? slots(key) : slots[key]) || null;
  };
  let committed = normalize(input.value) ?? '';
  input.value = committed;
  input.autocomplete = 'off';
  input.inputMode = 'numeric';
  if (!input.placeholder) input.placeholder = options.placeholder ?? t('чч:мм');
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-haspopup', 'listbox');
  input.setAttribute('aria-expanded', 'false');

  const popup = h('div', { class: 'b24-popup b24-root b24-timepicker-popup', hidden: true, role: 'dialog', 'aria-label': t('Выбор времени'), style: 'background:var(--b24-bg-surface)' });
  const hoursCol = h('div', { class: 'b24-timepicker__col', role: 'listbox', 'aria-label': t('Часы') });
  const minutesCol = h('div', { class: 'b24-timepicker__col', role: 'listbox', 'aria-label': t('Минуты') });
  popup.append(hoursCol, h('span', { class: 'b24-timepicker__sep', 'aria-hidden': 'true' }, ':'), minutesCol);

  function clamp(v: number): number {
    return Math.min(max, Math.max(min, v));
  }

  /** Строка → HH:MM с учётом шага/границ; null — не время. */
  function normalize(raw: string): string | null {
    const t = parseTime(raw);
    if (t == null) return raw.trim() === '' ? '' : null;
    let v = t;
    if (strict && v % step) v = Math.round(v / step) * step;
    if (v >= 24 * 60) v -= step;
    return formatTime(clamp(v));
  }

  function commit(value: string) {
    input.value = value;
    if (value === committed) return;
    committed = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    options.onChange?.(value);
  }

  function hourAllowed(hh: number): boolean {
    if (!(toMin(hh, 59) >= min && toMin(hh, 0) <= max)) return false;
    if (!slots) return true;
    for (let mm = 0; mm < 60; mm += step) if (minuteAllowed(hh, mm)) return true;
    return false;
  }
  function minuteAllowed(hh: number, mm: number): boolean {
    const v = toMin(hh, mm);
    return v >= min && v <= max && !slotOf(v)?.disabled;
  }

  function render() {
    const current = parseTime(input.value);
    const ch = current != null ? Math.floor(current / 60) : null;
    const cm = current != null ? current % 60 : null;
    hoursCol.textContent = '';
    minutesCol.textContent = '';
    for (let hh = 0; hh < 24; hh++) {
      if (hideDisabled && !hourAllowed(hh)) continue;
      const b = h('button', {
        type: 'button', class: `b24-timepicker__cell${hh === ch ? ' is-selected' : ''}`, role: 'option',
        'aria-selected': String(hh === ch), 'data-hour': String(hh), disabled: !hourAllowed(hh), tabindex: '-1',
      }, pad(hh));
      hoursCol.append(b);
    }
    const hourForMinutes = ch ?? Math.floor(clamp(toMin(new Date().getHours(), 0)) / 60);
    const minutes: number[] = [];
    for (let mm = 0; mm < 60; mm += step) minutes.push(mm);
    // нестрогий режим: показываем и введённое «некратное» значение
    if (cm != null && !minutes.includes(cm)) { minutes.push(cm); minutes.sort((a, b) => a - b); }
    let hinted = false;
    for (const mm of minutes) {
      if (hideDisabled && !minuteAllowed(hourForMinutes, mm)) continue;
      const hint = slotOf(toMin(hourForMinutes, mm))?.hint;
      if (hint) hinted = true;
      const b = h('button', {
        type: 'button', class: `b24-timepicker__cell${mm === cm ? ' is-selected' : ''}${hint ? ' has-hint' : ''}`, role: 'option',
        'aria-selected': String(mm === cm), 'data-minute': String(mm), disabled: !minuteAllowed(hourForMinutes, mm), tabindex: '-1',
        ...(hint ? { 'aria-label': `${pad(mm)}, ${hint}` } : {}),
      }, pad(mm), hint ? h('span', { class: 'b24-timepicker__hint' }, hint) : null);
      minutesCol.append(b);
    }
    minutesCol.classList.toggle('b24-timepicker__col--hints', hinted);
    // выбранное — в видимую область колонки
    for (const col of [hoursCol, minutesCol]) {
      col.classList.toggle('is-scrollable', col.scrollHeight > col.clientHeight + 1);
      const sel = col.querySelector<HTMLElement>('.is-selected');
      if (sel) col.scrollTop = sel.offsetTop - col.clientHeight / 2 + sel.offsetHeight / 2;
    }
  }

  function position() {
    const r = input.getBoundingClientRect();
    const ph = popup.offsetHeight;
    const pw = popup.offsetWidth;
    // Во фрейме портала viewportHeight() — высота фрейма, поэтому переворот вверх не даёт обрезаться у низа фрейма
    let top = r.bottom + 6;
    if (top + ph > viewportHeight() - 4 && r.top - ph - 6 >= 0) top = r.top - ph - 6;
    top = Math.max(4, top);
    const left = Math.min(Math.max(8, r.left), innerWidth - pw - 8);
    popup.style.top = `${top + scrollY}px`;
    popup.style.left = `${left + scrollX}px`;
  }

  const onDocDown = (e: MouseEvent) => {
    const t = e.target as Node;
    if (!popup.contains(t) && t !== input) close();
  };

  function open() {
    if (opened || input.disabled || input.readOnly) return;
    opened = true;
    document.body.append(popup);
    popup.hidden = false;
    bringToFront(popup);
    render();
    position();
    input.setAttribute('aria-expanded', 'true');
    document.addEventListener('mousedown', onDocDown, true);
    addEventListener('resize', position);
    addEventListener('scroll', position, true);
    releaseLayer = pushLayer(() => close());
  }

  function close() {
    if (!opened) return;
    opened = false;
    popup.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    document.removeEventListener('mousedown', onDocDown, true);
    removeEventListener('resize', position);
    removeEventListener('scroll', position, true);
    releaseLayer();
  }

  popup.addEventListener('mousedown', (e) => e.preventDefault()); // фокус остаётся в поле
  popup.addEventListener('click', (e) => {
    const cell = (e.target as HTMLElement).closest<HTMLButtonElement>('.b24-timepicker__cell');
    if (!cell || cell.disabled) return;
    const current = parseTime(input.value);
    if (cell.dataset.hour != null) {
      const hh = Number(cell.dataset.hour);
      let mm = current != null ? current % 60 : 0;
      if (!minuteAllowed(hh, mm)) mm = Math.ceil((Math.max(min, toMin(hh, 0)) - toMin(hh, 0)) / step) * step;
      commit(formatTime(clamp(toMin(hh, Math.min(mm, 59)))));
      render();
    } else {
      const mm = Number(cell.dataset.minute);
      const hh = current != null ? Math.floor(current / 60) : Math.floor(clamp(toMin(new Date().getHours(), 0)) / 60);
      // сначала закрыть: подписчики change видят, что выбор завершён
      if (closeOnSelect) close();
      commit(formatTime(clamp(toMin(hh, mm))));
      if (!closeOnSelect) render();
      options.onSelect?.(committed);
    }
  });

  const onFocus = () => open();
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const base = parseTime(input.value) ?? Math.round(toMin(new Date().getHours(), new Date().getMinutes()) / step) * step;
      let next = base + (e.key === 'ArrowUp' ? step : -step);
      if (next % step) next = e.key === 'ArrowUp' ? Math.floor(next / step) * step : Math.ceil(next / step) * step;
      next = ((next % 1440) + 1440) % 1440;
      commit(formatTime(clamp(next)));
      if (!opened) open(); else render();
    } else if (e.key === 'Enter') {
      if (opened) e.preventDefault();
      normalizeInput();
      close();
      options.onSelect?.(committed);
    } else if (e.key === 'Tab') {
      normalizeInput();
      close();
    }
  };
  function normalizeInput() {
    const n = normalize(input.value);
    const v = n ? parseTime(n) : null;
    commit(n == null || (v != null && slotOf(v)?.disabled) ? committed : n);
  }
  const onBlur = () => normalizeInput();
  const onInput = () => {
    if (!opened) return;
    const t = parseTime(input.value);
    if (t != null) render();
  };

  input.addEventListener('focus', onFocus);
  input.addEventListener('click', onFocus);
  input.addEventListener('keydown', onKey);
  input.addEventListener('blur', onBlur);
  input.addEventListener('input', onInput);

  return {
    open,
    close,
    isOpen: () => opened,
    getValue: () => committed,
    setRange(nextMin, nextMax) {
      min = parseTime(nextMin) ?? 0;
      max = parseTime(nextMax) ?? toMin(23, 59);
      if (opened) { render(); position(); }
    },
    setSlots(next) {
      slots = next ?? null;
      if (opened) { render(); position(); }
    },
    setValue(value, emit = false) {
      const n = normalize(value) ?? '';
      if (emit) commit(n); else { committed = n; input.value = n; }
      if (opened) render();
    },
    destroy() {
      close();
      popup.remove();
      input.removeEventListener('focus', onFocus);
      input.removeEventListener('click', onFocus);
      input.removeEventListener('keydown', onKey);
      input.removeEventListener('blur', onBlur);
      input.removeEventListener('input', onInput);
    },
  };
}
