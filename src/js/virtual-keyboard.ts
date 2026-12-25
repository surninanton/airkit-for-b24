import { h } from './dom';
import { t } from './i18n';

/* ── Экранная клавиатура для сенсорных киосков ─────────────
 * Киоск без системной клавиатуры (Chromium в Cage/Wayland): enableVirtualKeyboard() показывает панель снизу
 * при фокусе в input / textarea. Ввод — как настоящий: setRangeText в позицию курсора, события input (InputEvent с inputType),
 * keydown / keyup для Enter и Backspace, implicit submit формы по Enter в input. Обработчики приложения работают без правок.
 * Страница не перекрывается: html.b24-vk-open + --b24-vk-height (padding-bottom у body, оверлеи модалок и панелей поднимаются).
 */
export type VirtualKeyboardLayout = 'ru' | 'en' | 'num' | 'tel';
export interface VirtualKeyboardOptions {
  /** раскладки (по умолчанию ru, en; num и tel подключаются сами по типу поля) */
  layouts?: VirtualKeyboardLayout[];
  /** язык букв при первом показе (по умолчанию ru, если есть) */
  lang?: 'ru' | 'en';
  /** где ловить фокус полей (по умолчанию document) */
  scope?: HTMLElement | Document;
  /** включаться только при (pointer: coarse) (по умолчанию нет — приложение само решает, где включить) */
  onlyCoarse?: boolean;
  /** своё условие для поля: вернуть false — клавиатуру не показывать */
  filter?: (el: HTMLInputElement | HTMLTextAreaElement) => boolean;
  /** вызывается после показа / скрытия */
  onToggle?: (open: boolean, el: HTMLInputElement | HTMLTextAreaElement | null) => void;
}
export interface VirtualKeyboardHandle {
  element: HTMLElement;
  /** показать для поля (по умолчанию — для активного) */
  show(el?: HTMLInputElement | HTMLTextAreaElement | null): void;
  hide(): void;
  isOpen(): boolean;
  /** текущее поле */
  target(): HTMLInputElement | HTMLTextAreaElement | null;
  /** снять клавиатуру и все обработчики */
  disable(): void;
}

type Field = HTMLInputElement | HTMLTextAreaElement;
type Key = { key: string; label?: string; aria?: string; w?: number; cls?: string };
const TEXT_TYPES = new Set(['text', 'search', 'email', 'tel', 'number', 'password', 'url', '']);
const ROWS: Record<'ru' | 'en' | 'sym', string[][]> = {
  ru: [['й', 'ц', 'у', 'к', 'е', 'н', 'г', 'ш', 'щ', 'з', 'х', 'ъ'], ['ф', 'ы', 'в', 'а', 'п', 'р', 'о', 'л', 'д', 'ж', 'э'], ['я', 'ч', 'с', 'м', 'и', 'т', 'ь', 'б', 'ю']],
  en: [['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'], ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'], ['z', 'x', 'c', 'v', 'b', 'n', 'm']],
  sym: [['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'], ['@', '.', ',', '-', '_', '/', ':', ';', '(', ')'], ['№', '«', '»', '!', '?', '"', "'", '+', '*', '=', '#', '%']],
};

let current: VirtualKeyboardHandle | null = null;
let lastLang: 'ru' | 'en' | null = null;

const isField = (n: EventTarget | null): n is Field => n instanceof HTMLTextAreaElement || (n instanceof HTMLInputElement && TEXT_TYPES.has((n.getAttribute('type') ?? '').toLowerCase()));

export function enableVirtualKeyboard(options: VirtualKeyboardOptions = {}): VirtualKeyboardHandle {
  if (current) { current.disable(); }
  const layouts = options.layouts?.length ? options.layouts : ['ru', 'en'] as VirtualKeyboardLayout[];
  const alpha = layouts.filter((l): l is 'ru' | 'en' => l === 'ru' || l === 'en');
  const scope: HTMLElement | Document = options.scope ?? document;
  const html = document.documentElement;
  let lang: 'ru' | 'en' = (alpha.includes(lastLang as 'ru') ? lastLang : options.lang && alpha.includes(options.lang) ? options.lang : alpha[0]) ?? 'ru';
  let field: Field | null = null;
  let mode: 'alpha' | 'sym' | 'num' | 'tel' = 'alpha';
  let shift: 0 | 1 | 2 = 0;   // 0 — нет, 1 — одна заглавная, 2 — Caps
  let lastShiftAt = 0;
  let open = false;
  const root = h('div', { class: 'b24-vk', role: 'group', 'aria-label': t('Экранная клавиатура'), hidden: '' });
  const keysHost = h('div', { class: 'b24-vk__keys' });
  root.append(keysHost);

  /* ── ввод в поле «как настоящий» ── */
  const fire = (type: 'keydown' | 'keyup', key: string): boolean => {
    const code = key === ' ' ? 'Space' : key === 'Enter' ? 'Enter' : key === 'Backspace' ? 'Backspace' : key.length === 1 ? `Key${key.toUpperCase()}` : key;
    return field!.dispatchEvent(new KeyboardEvent(type, { key, code, bubbles: true, cancelable: true, composed: true }));
  };
  const inputEvent = (inputType: string, data: string | null) => field!.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true, inputType, data }));
  const setText = (text: string, start: number, end: number): boolean => {
    try { field!.setRangeText(text, start, end, 'end'); return true; } catch { return false; }
  };
  const insert = (ch: string, inputType = 'insertText') => {
    const el = field!;
    el.focus({ preventScroll: true });
    const start = el.selectionStart ?? el.value.length; const end = el.selectionEnd ?? start;
    const max = el instanceof HTMLInputElement ? el.maxLength : el.maxLength;
    if (max > 0 && el.value.length - (end - start) + ch.length > max) return;
    if (!setText(ch, start, end)) el.value = el.value + ch;   // type=number: selection недоступно — дописываем в конец
    inputEvent(inputType, ch);
  };
  const backspace = () => {
    const el = field!;
    el.focus({ preventScroll: true });
    if (!fire('keydown', 'Backspace')) { fire('keyup', 'Backspace'); return; }
    const start = el.selectionStart; const end = el.selectionEnd;
    if (start == null || end == null) { el.value = el.value.slice(0, -1); inputEvent('deleteContentBackward', null); }
    else if (end > start) { setText('', start, end); inputEvent('deleteContentBackward', null); }
    else if (start > 0) { setText('', start - 1, start); inputEvent('deleteContentBackward', null); }
    fire('keyup', 'Backspace');
  };
  const enter = () => {
    const el = field!;
    el.focus({ preventScroll: true });
    const go = fire('keydown', 'Enter');
    if (go) {
      if (el instanceof HTMLTextAreaElement) insert('\n', 'insertLineBreak');
      else if (el.form) { if (el.form.requestSubmit) el.form.requestSubmit(); else el.form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); }
    }
    fire('keyup', 'Enter');
  };

  /* ── раскладка ── */
  const layoutFor = (el: Field): typeof mode => {
    const im = (el.getAttribute('inputmode') ?? '').toLowerCase();
    const type = el instanceof HTMLInputElement ? (el.getAttribute('type') ?? '').toLowerCase() : '';
    const vk = (el.dataset.vk ?? el.dataset.b24Vk ?? '').toLowerCase();
    if (vk === 'tel' || vk === 'num') return vk;
    if (vk === 'ru' || vk === 'en') { if (alpha.includes(vk)) lang = vk; return 'alpha'; }
    if (type === 'tel' || im === 'tel') return 'tel';
    if (type === 'number' || im === 'numeric' || im === 'decimal') return 'num';
    return 'alpha';
  };
  const decimal = () => { const el = field; if (!el) return false; const im = (el.getAttribute('inputmode') ?? '').toLowerCase(); return im === 'decimal' || (el instanceof HTMLInputElement && el.type === 'number' && el.step !== '1' && el.step !== ''); };
  const cap = (ch: string) => (shift ? ch.toUpperCase() : ch);
  const rows = (): Key[][] => {
    if (mode === 'num' || mode === 'tel') {
      const extra: Key = mode === 'tel' ? { key: '+' } : decimal() ? { key: ',' } : { key: '', cls: 'is-blank' };
      return [
        [{ key: '1' }, { key: '2' }, { key: '3' }, { key: '\u0008', label: '⌫', aria: t('Удалить символ'), cls: 'is-fn is-bksp' }],
        [{ key: '4' }, { key: '5' }, { key: '6' }, { key: '\u001b', label: t('Готово'), aria: t('Готово'), cls: 'is-fn is-done' }],
        [{ key: '7' }, { key: '8' }, { key: '9' }, { key: '', cls: 'is-blank' }],
        [extra, { key: '0' }, { key: '\u0008', label: '⌫', aria: t('Удалить символ'), cls: 'is-fn is-bksp' }, { key: '', cls: 'is-blank' }],
      ];
    }
    const src = mode === 'sym' ? ROWS.sym : ROWS[lang];
    const r1: Key[] = src[0].map((k) => ({ key: cap(k) }));
    const r2: Key[] = src[1].map((k) => ({ key: cap(k) }));
    const r3: Key[] = [
      ...(mode === 'sym' ? [] : [{ key: '\u000e', label: '⇧', aria: t('Shift'), w: 1.5, cls: `is-fn is-shift${shift === 1 ? ' is-on' : ''}${shift === 2 ? ' is-caps' : ''}` }]),
      ...src[2].map((k) => ({ key: cap(k) })),
      { key: '\u0008', label: '⌫', aria: t('Удалить символ'), w: 1.5, cls: 'is-fn is-bksp' },
    ];
    const other = alpha.find((l) => l !== lang);
    const r4: Key[] = [
      { key: '\u000f', label: mode === 'sym' ? t('АБВ') : '123', aria: mode === 'sym' ? t('Буквы') : t('Цифры и знаки'), w: 1.5, cls: 'is-fn is-sym' },
      ...(other ? [{ key: '\u0010', label: other.toUpperCase(), aria: t('Переключить язык: {lang}', { lang: other.toUpperCase() }), w: 1.2, cls: 'is-fn is-lang' }] : []),
      { key: ',' }, { key: ' ', label: '', aria: t('Пробел'), w: 5, cls: 'is-space' }, { key: '.' },
      { key: '\n', label: '↵', aria: t('Ввод'), w: 1.5, cls: 'is-fn is-enter' },
      { key: '\u001b', label: '▾', aria: t('Скрыть клавиатуру'), w: 1.2, cls: 'is-fn is-hide' },
    ];
    return [r1, r2, r3, r4];
  };
  const paint = () => {
    root.classList.toggle('b24-vk--num', mode === 'num' || mode === 'tel');
    root.dataset.layout = mode === 'alpha' ? lang : mode;
    keysHost.replaceChildren(...rows().map((r) => h('div', { class: 'b24-vk__row' }, ...r.map((k) => {
      if (k.cls?.includes('is-blank')) return h('span', { class: 'b24-vk__key is-blank', 'aria-hidden': 'true' });
      const b = h('button', { type: 'button', class: `b24-vk__key${k.cls ? ` ${k.cls}` : ''}`, tabindex: '-1', 'data-key': k.key, 'aria-label': k.aria ?? k.key }, k.label ?? k.key);
      if (k.w) b.style.flexGrow = String(k.w);
      if (k.key === '\u000e') b.setAttribute('aria-pressed', String(shift > 0));
      return b;
    }))));
  };

  /* ── нажатия: pointerdown с preventDefault (поле не теряет фокус), срабатывание на pointerup без сдвига ── */
  let press: { el: HTMLButtonElement; id: number; x: number; y: number; repeat: number; fired: boolean } | null = null;
  const act = (key: string) => {
    if (!field) return;
    switch (key) {
      case '\u0008': backspace(); break;
      case '\n': enter(); break;
      case '\u001b': { const f = field; hide(); f.blur(); break; }
      case '\u000e': { const now = performance.now(); shift = shift === 2 ? 0 : shift === 1 && now - lastShiftAt < 400 ? 2 : shift === 1 ? 0 : 1; lastShiftAt = now; paint(); break; }
      case '\u000f': mode = mode === 'sym' ? 'alpha' : 'sym'; paint(); break;
      case '\u0010': { const other = alpha.find((l) => l !== lang); if (other) { lang = other; lastLang = other; } paint(); break; }
      default: {
        if (!key) return;
        insert(key);
        if (shift === 1) { shift = 0; paint(); }
      }
    }
  };
  const endPress = () => { if (!press) return; clearInterval(press.repeat); press.el.classList.remove('is-pressed'); press = null; };
  root.addEventListener('pointerdown', (e) => {
    e.preventDefault();   // фокус остаётся в поле, системное выделение не стартует
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('.b24-vk__key[data-key]');
    if (!b || !e.isPrimary) return;
    endPress();
    press = { el: b, id: e.pointerId, x: e.clientX, y: e.clientY, repeat: 0, fired: false };
    b.classList.add('is-pressed');
    if (b.dataset.key === '\u0008') {
      // удержание ⌫ — повтор
      press.repeat = window.setTimeout(() => { if (!press || press.el !== b) return; press.fired = true; act('\u0008'); press.repeat = window.setInterval(() => act('\u0008'), 60); }, 450) as unknown as number;
    }
  });
  root.addEventListener('pointermove', (e) => { if (press && e.pointerId === press.id && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 12) endPress(); });
  root.addEventListener('pointerup', (e) => {
    if (!press || e.pointerId !== press.id) return;
    const p = press; endPress();
    if (!p.fired) act(p.el.dataset.key ?? '');
  });
  root.addEventListener('pointercancel', endPress);
  root.addEventListener('pointerleave', endPress);
  root.addEventListener('click', (e) => { e.preventDefault(); });   // клавиатура — не ссылки и не submit; действие уже выполнено на pointerup
  root.addEventListener('contextmenu', (e) => e.preventDefault());

  /* ── показ / скрытие ── */
  let raf = 0;
  const measure = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const hgt = root.offsetHeight;
      html.style.setProperty('--b24-vk-height', `${hgt}px`);
      // поле — в видимой части над клавиатурой
      if (field && open) {
        const r = field.getBoundingClientRect();
        const limit = window.innerHeight - hgt - 16;
        if (r.bottom > limit || r.top < 0) field.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
    });
  };
  const show = (el?: Field | null) => {
    const target = el ?? (isField(document.activeElement) ? document.activeElement : null);
    if (!target || !eligible(target)) return;
    const changed = target !== field;
    field = target;
    const next = layoutFor(target);
    if (changed || !open) { mode = next; shift = 0; }
    if (!root.isConnected) document.body.append(root);
    paint();
    if (!open) {
      open = true;
      root.hidden = false;
      html.classList.add('b24-vk-open');
      requestAnimationFrame(() => root.classList.add('is-open'));
      options.onToggle?.(true, field);
    }
    measure();
  };
  const hide = () => {
    if (!open) return;
    open = false;
    endPress();
    const was = field;
    field = null;
    root.classList.remove('is-open');
    html.classList.remove('b24-vk-open');
    html.style.removeProperty('--b24-vk-height');
    window.setTimeout(() => { if (!open) root.hidden = true; }, 220);
    options.onToggle?.(false, was);
  };
  const eligible = (el: Field) => {
    if (el.readOnly || el.disabled) return false;
    if ((el.dataset.vk ?? el.dataset.b24Vk) === 'off' || el.closest('[data-vk="off"], [data-b24-vk="off"]')) return false;
    if (options.onlyCoarse && !window.matchMedia('(pointer: coarse)').matches) return false;
    if (!(scope === document || (scope as HTMLElement).contains(el))) return false;
    return options.filter ? options.filter(el) !== false : true;
  };

  const onFocusIn = (e: FocusEvent) => { const el = e.target; if (isField(el) && eligible(el)) show(el); };
  const onFocusOut = (e: FocusEvent) => {
    if (!open || e.target !== field) return;
    // фокус ушёл: тап мимо поля и клавиатуры (по клавиатуре фокус не уходит — pointerdown с preventDefault)
    window.setTimeout(() => { if (open && document.activeElement !== field) hide(); }, 0);
  };
  // повторный тап по полю, когда клавиатура скрыта кнопкой «▾», показывает её снова
  const onPointerUp = (e: PointerEvent) => { const el = e.target; if (!open && isField(el) && el === document.activeElement && eligible(el)) show(el); };
  const onResize = () => { if (open) measure(); };
  scope.addEventListener('focusin', onFocusIn as EventListener);
  scope.addEventListener('focusout', onFocusOut as EventListener);
  scope.addEventListener('pointerup', onPointerUp as EventListener);
  window.addEventListener('resize', onResize);
  if (isField(document.activeElement) && eligible(document.activeElement)) show(document.activeElement);

  const handle: VirtualKeyboardHandle = {
    element: root,
    show, hide,
    isOpen: () => open,
    target: () => field,
    disable() {
      hide();
      scope.removeEventListener('focusin', onFocusIn as EventListener);
      scope.removeEventListener('focusout', onFocusOut as EventListener);
      scope.removeEventListener('pointerup', onPointerUp as EventListener);
      window.removeEventListener('resize', onResize);
      cancelAnimationFrame(raf);
      root.remove();
      root.hidden = true;
      if (current === handle) current = null;
    },
  };
  current = handle;
  return handle;
}

/** Текущая клавиатура, если включена */
export const getVirtualKeyboard = (): VirtualKeyboardHandle | null => current;
