/* Рейл слева от списка (createChatRail) и каркас «список | переписка | карточка» (initChatLayout) — вынесены из chat.ts */
import { icon, type IconName } from '../icons';
import { avatarHtml } from './avatar';
import { autoResize } from './timeline';
import { bringToFront, h, html } from './dom';
import { renderMarkup, toPlain, MARKERS, mentionMarker } from './chat-markup';
import { createAudioPlayer } from './audio-player';
import { createMicMeter } from './phone';
import { storageGet, storageSet } from './storage';
import { intlLocale, t } from './i18n';
import { attachEmojiPicker, openEmojiPicker, type StickersOptions } from './emoji';
import { showFloat } from './float';
import { toast } from './toast';
import { openLightbox, type GalleryItem } from './site';
import { openTemplateLibrary, openCollectionPopover, type ChatTemplate, type ChatTemplateData, type ChatQuickCollection, type TemplateLibraryHandle } from './chat-templates';
import { openMenuUnder, contextMenu, openContextMenu, type ContextMenuItem, type ContextMenuHandle } from './context-menu';
import { pickSendTime } from './send-time';
import { taskCard, fillTaskRow, type ChatTask } from './chat-task';
import { pickImportant, importantColor, type ChatImportant, type ChatImportantColor } from './chat-important';
import { plural } from './i18n';
import { pad2, formatClock, formatCount99, formatSize, formatDuration } from './format';
import { relativeDayKey, formatDayMonth } from './date';
import { chatMenuItems, type ChatMenuAction } from './chat';

export type ChatRailStatus = 'online' | 'away' | 'busy' | 'offline' | 'disconnected' | 'ringing' | 'unknown';
export interface ChatRailItem {
  id: string;
  label: string;
  icon: IconName;
  /** ссылка вместо кнопки */
  href?: string;
  /** число на значке (непрочитанные, пропущенные) */
  counter?: number;
  /** точка состояния на значке: online — зелёная, away — оранжевая, busy / disconnected — красная, offline — серая, ringing — зелёная с пульсом («звонит») */
  status?: ChatRailStatus;
  /** подсказка; по умолчанию — подпись */
  title?: string;
  /** лёгкий фон значка («#9be8dc»): цвет папки; иконка остаётся тёмной */
  color?: string;
  disabled?: boolean;
  /** панель, которую показывает пункт (см. ChatRailOptions.panes): значение data-b24-chat-pane */
  pane?: string;
  /** свои атрибуты и класс на кнопке: переживают любые перерисовки рейла */
  attrs?: Record<string, string>;
  className?: string;
  /** не перетаскивается и не сдвигается другими (когда у рейла sortable) */
  fixed?: boolean;
}
export interface ChatRailOptions {
  items: ChatRailItem[];
  /** активный пункт */
  value?: string | null;
  onSelect?: (id: string, item: ChatRailItem, event: MouseEvent) => void;
  label?: string;
  /**
   * Общий рейл с несколькими панелями внутри одного .b24-chat: у каждого пункта — pane, в разметке — несколько
   * `.b24-chat__pane[data-b24-chat-pane="lines"]` (каждая со своей раскладкой список | переписка | карточка).
   * Выбор пункта показывает его панель и скрывает остальные; `onPaneChange` сообщает о смене.
   */
  panes?: boolean;
  onPaneChange?: (pane: string, element: HTMLElement) => void;
  /**
   * Пункты перетаскиваются (мышь, касание — долгим нажатием, Alt + стрелки с клавиатуры). true — все, кроме fixed; функция — выбрать, какие
   * (папки двигаются, «Чаты / Линии / Телефон» стоят на месте). Остальные пункты остаются на своих местах.
   */
  sortable?: boolean | ((item: ChatRailItem) => boolean);
  /** порядок изменён: id перетаскиваемых пунктов в новом порядке и id всех пунктов */
  onReorder?: (ids: string[], all: string[]) => void;
  /** кнопка «+» в конце рейла (создать папку) */
  onAdd?: () => void;
  addLabel?: string;
  /** меню пункта: правый клик, долгое нажатие, Shift+F10 / клавиша меню */
  itemActions?: (item: ChatRailItem) => Array<ChatMenuAction<ChatRailItem>> | null | undefined;
}
export interface ChatRailHandle {
  element: HTMLElement;
  setItems(items: ChatRailItem[]): void;
  update(id: string, patch: Partial<ChatRailItem>): void;
  setActive(id: string | null): void;
  /** панель по id (для panes) */
  setPane(pane: string): void;
  getActive(): string | null;
  /** кнопка пункта: для popover, фокуса и т. п. */
  buttonOf(id: string): HTMLElement | null;
  destroy(): void;
}

/**
 * Узкий рейл «Чаты / Линии / CRM / Телефон» — слот слева от .b24-chat__list внутри .b24-chat (как в десктопном Битрикс24).
 * Пункт — значок и подпись под ним, кнопка или ссылка; активный — с подложкой и цветом акцента (aria-current).
 * Кнопки не пересоздаются: setActive, update и setItems меняют только изменившееся, внешние атрибуты сохраняются.
 * На ≤768px — горизонтальная панель над списком; когда открыта переписка (.is-dialog-open) — скрыта.
 * host — сам .b24-chat (рейл встанет первым) или любой контейнер.
 */
export function createChatRail(host: HTMLElement, options: ChatRailOptions): ChatRailHandle {
  let items = options.items;
  let active = options.value ?? null;
  const root = h('nav', { class: 'b24-chat__rail', 'aria-label': options.label ?? t('Разделы чата') });
  if (host.classList.contains('b24-chat')) host.prepend(root); else host.append(root);
  const chatEl = (host.classList.contains('b24-chat') ? host : root.closest<HTMLElement>('.b24-chat')) ?? host;
  const els = new Map<string, HTMLElement>();
  const sig = new Map<string, string>();
  const ownAttrs = new Map<string, Set<string>>();

  const paintPanes = () => {
    if (!options.panes) return;
    const cur = items.find((x) => x.id === active)?.pane;
    chatEl.querySelectorAll<HTMLElement>(':scope > [data-b24-chat-pane]').forEach((p) => { p.hidden = !!cur && p.dataset.b24ChatPane !== cur; });
  };

  /** Обновляет кнопку на месте. Содержимое (значок, подпись, счётчик, точка) пересобирается, только если оно изменилось. */
  const paint = (el: HTMLElement, it: ChatRailItem) => {
    const on = it.id === active;
    el.classList.toggle('is-active', on);
    for (const cls of (el.dataset.railClass ?? '').split(' ').filter(Boolean)) el.classList.remove(cls);
    if (it.className) { it.className.split(/\s+/).filter(Boolean).forEach((c) => el.classList.add(c)); el.dataset.railClass = it.className; } else delete el.dataset.railClass;
    el.classList.toggle('is-ringing', it.status === 'ringing');
    if (on) el.setAttribute('aria-current', it.href ? 'page' : 'true'); else el.removeAttribute('aria-current');
    el.title = it.title ?? it.label;
    if (it.disabled) { el.setAttribute('aria-disabled', 'true'); if (el instanceof HTMLButtonElement) el.disabled = true; } else { el.removeAttribute('aria-disabled'); if (el instanceof HTMLButtonElement) el.disabled = false; }
    if (el instanceof HTMLAnchorElement) { if (it.href && !it.disabled) el.href = it.href; else el.removeAttribute('href'); }
    // свои атрибуты: ставим заданные, снимаем только прежние собственные
    const prev = ownAttrs.get(it.id) ?? new Set<string>();
    const next = new Set(Object.keys(it.attrs ?? {}));
    prev.forEach((k) => { if (!next.has(k)) el.removeAttribute(k); });
    for (const [k, v] of Object.entries(it.attrs ?? {})) el.setAttribute(k, v);
    ownAttrs.set(it.id, next);
    const s = `${it.icon}|${it.label}|${it.counter ?? ''}|${it.status ?? ''}|${it.color ?? ''}`;
    if (sig.get(it.id) !== s) {
      sig.set(it.id, s);
      const ico = h('span', { class: 'b24-chat-rail__icon' }, html(icon(it.icon, { size: 24 })));
      if (it.color) ico.style.setProperty('--b24-chat-rail-color', it.color);
      ico.classList.toggle('has-color', !!it.color);
      if (it.counter) ico.append(h('span', { class: 'b24-counter b24-chat-rail__counter' }, formatCount99(it.counter)));
      if (it.status && it.status !== 'unknown') ico.append(h('span', { class: `b24-chat-rail__dot is-${it.status}`, 'aria-hidden': 'true' }));
      el.replaceChildren(ico, h('span', { class: 'b24-chat-rail__label' }, it.label));
    }
    const parts = [it.counter ? t('непрочитанных: {n}', { n: it.counter }) : '', it.status && it.status !== 'unknown' ? ({ online: t('на линии'), away: t('перерыв'), busy: t('занят'), offline: t('не на линии'), disconnected: t('нет связи'), ringing: t('звонит') } as const)[it.status] : ''].filter(Boolean);
    if (parts.length) el.setAttribute('aria-label', `${it.label}, ${parts.join(', ')}`); else el.removeAttribute('aria-label');
  };

  let addLast = () => {};
  const render = () => {
    const ids = new Set(items.map((x) => x.id));
    for (const [id, el] of els) if (!ids.has(id)) { el.remove(); els.delete(id); sig.delete(id); ownAttrs.delete(id); }
    items.forEach((it, i) => {
      let el = els.get(it.id);
      // тип элемента (ссылка / кнопка) поменялся — пересоздаём, иначе обновляем на месте
      if (el && (el instanceof HTMLAnchorElement) !== !!it.href) { el.remove(); els.delete(it.id); sig.delete(it.id); el = undefined; }
      if (!el) {
        el = it.href ? h('a', {}) : h('button', { type: 'button' });
        el.className = 'b24-chat-rail__item';
        el.dataset.id = it.id;
        els.set(it.id, el);
      }
      paint(el, it);
      if (root.children[i] !== el) root.insertBefore(el, root.children[i] ?? null);
    });
    addLast();
    paintPanes();
  };
  root.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('.b24-chat-rail__item');
    if (!el || el.getAttribute('aria-disabled') === 'true') { if (el) e.preventDefault(); return; }
    const it = items.find((x) => x.id === el.dataset.id);
    if (!it) return;
    handle.setActive(it.id);
    if (options.panes && it.pane) {
      const pane = chatEl.querySelector<HTMLElement>(`:scope > [data-b24-chat-pane="${CSS.escape(it.pane)}"]`);
      if (pane) options.onPaneChange?.(it.pane, pane);
    }
    options.onSelect?.(it.id, it, e);
  });
  render();
  // ── перетаскивание папок: мышь, касание (долгое нажатие), Alt + стрелки ──
  const isSortable = (it: ChatRailItem) => !it.fixed && !it.disabled && (typeof options.sortable === 'function' ? options.sortable(it) : !!options.sortable);
  const live = h('div', { class: 'b24-sortable__live', 'aria-live': 'polite', role: 'status' });
  root.append(live);
  const sortIds = () => items.filter(isSortable).map((x) => x.id);
  /** новый порядок только среди перетаскиваемых: остальные остаются на своих местах */
  const applyOrder = (ids: string[]) => {
    const byId = new Map(items.map((x) => [x.id, x]));
    let k = 0;
    items = items.map((x) => (isSortable(x) ? byId.get(ids[k++])! : x));
    render();
  };
  const finish = () => options.onReorder?.(sortIds(), items.map((x) => x.id));
  let drag: { id: string; el: HTMLElement; pid: number; x: number; y: number; started: boolean; touch: boolean; timer: number; before: string } | null = null;
  let suppressClickUntil = 0;
  let suppressClickEl: HTMLElement | null = null;
  const horizontal = () => getComputedStyle(root).flexDirection.startsWith('row');
  const startDrag = () => {
    if (!drag || drag.started) return;
    drag.started = true;
    drag.before = sortIds().join('|');
    try { drag.el.setPointerCapture(drag.pid); } catch { /* ignore */ }
    drag.el.classList.add('is-dragging');
    root.classList.add('is-sorting');
    navigator.vibrate?.(10);
  };
  const dragTo = (x: number, y: number) => {
    if (!drag) return;
    const hz = horizontal();
    const pos = hz ? x : y;
    const others = sortIds().filter((id) => id !== drag!.id);
    let idx = 0;
    for (const id of others) {
      const r = els.get(id)!.getBoundingClientRect();
      if ((hz ? r.left + r.width / 2 : r.top + r.height / 2) < pos) idx++;
    }
    const next = others.slice();
    next.splice(idx, 0, drag.id);
    if (next.join('|') !== sortIds().join('|')) applyOrder(next);
  };
  const endDrag = () => {
    if (!drag) return;
    clearTimeout(drag.timer);
    const d = drag;
    drag = null;
    if (!d.started) return;
    d.el.classList.remove('is-dragging');
    root.classList.remove('is-sorting');
    suppressClickUntil = Date.now() + 350;
    suppressClickEl = d.el;
    if (sortIds().join('|') !== d.before) { finish(); live.textContent = `${items.find((x) => x.id === d.id)?.label ?? ''}: ${sortIds().indexOf(d.id) + 1} / ${sortIds().length}`; }
  };
  if (options.sortable) {
    root.addEventListener('pointerdown', (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('.b24-chat-rail__item[data-id]');
      const it = el && items.find((x) => x.id === el.dataset.id);
      if (!el || !it || !isSortable(it) || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const touch = e.pointerType !== 'mouse';
      drag = { id: it.id, el, pid: e.pointerId, x: e.clientX, y: e.clientY, started: false, touch, timer: 0, before: '' };
      if (touch) drag.timer = window.setTimeout(startDrag, 380);
    });
    root.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.pid) return;
      if (!drag.started) {
        if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) <= 6) return;
        if (drag.touch) { clearTimeout(drag.timer); drag = null; return; }   // палец поехал раньше долгого нажатия — это прокрутка
        startDrag();
      }
      e.preventDefault();
      dragTo(e.clientX, e.clientY);
    });
    root.addEventListener('pointerup', endDrag);
    root.addEventListener('pointercancel', endDrag);
    root.addEventListener('touchmove', (e) => { if (drag?.started && e.cancelable) e.preventDefault(); }, { passive: false });
    root.addEventListener('dragstart', (e) => e.preventDefault());
    root.addEventListener('click', (e) => { if (Date.now() < suppressClickUntil && suppressClickEl?.contains(e.target as Node)) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
    root.addEventListener('keydown', (e) => {
      if (!e.altKey) return;
      const el = (e.target as HTMLElement).closest<HTMLElement>('.b24-chat-rail__item[data-id]');
      const it = el && items.find((x) => x.id === el.dataset.id);
      if (!el || !it || !isSortable(it)) return;
      const dir = e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : 0;
      if (!dir) return;
      e.preventDefault();
      const ids = sortIds();
      const i = ids.indexOf(it.id);
      const j = i + dir;
      if (j < 0 || j >= ids.length) return;
      [ids[i], ids[j]] = [ids[j], ids[i]];
      applyOrder(ids);
      els.get(it.id)?.focus();
      finish();
      live.textContent = `${it.label}: ${j + 1} / ${ids.length}`;
    });
  }
  // ── кнопка «+» внизу и меню пункта ──
  const addBtn = options.onAdd
    ? h('button', { type: 'button', class: 'b24-chat-rail__item b24-chat-rail__add', 'aria-label': options.addLabel ?? t('Добавить'), title: options.addLabel ?? t('Добавить') }, h('span', { class: 'b24-chat-rail__icon' }, html(icon('plus', { size: 22 }))))
    : null;
  if (addBtn) { addBtn.addEventListener('click', () => options.onAdd!()); root.append(addBtn); }
  const menu = options.itemActions
    ? contextMenu(root, (_e, el) => {
      const it = items.find((x) => x.id === el.dataset.id);
      const acts = it && options.itemActions!(it);
      return acts?.length ? chatMenuItems(acts, it!) : null;
    }, { selector: '.b24-chat-rail__item[data-id]' })
    : null;
  addLast = () => { if (addBtn) root.append(addBtn); live.isConnected && root.append(live); };
  addLast();
  const handle: ChatRailHandle = {
    element: root,
    setItems(next) { items = next; render(); },
    update(id, patch) { items = items.map((x) => (x.id === id ? { ...x, ...patch } : x)); const it = items.find((x) => x.id === id); const el = els.get(id); if (it && el) paint(el, it); },
    setActive(id) { active = id; items.forEach((it) => { const el = els.get(it.id); if (el) paint(el, it); }); paintPanes(); },
    setPane(pane) { const it = items.find((x) => x.pane === pane); if (it) handle.setActive(it.id); },
    getActive: () => active,
    buttonOf: (id) => els.get(id) ?? null,
    destroy() { menu?.destroy(); root.remove(); },
  };
  return handle;
}

/* ── Каркас «список | переписка | карточка» ──────────────── */

export interface ChatLayoutHandle {
  element: HTMLElement;
  /** показать переписку (на телефоне — вместо списка) */
  openDialog(): void;
  /** назад к списку (телефон) */
  back(): void;
  /** показать / скрыть правую панель: на широком экране она сворачивается в ноль, на ≤1100px выезжает поверх */
  toggleAside(open?: boolean): void;
  /** панель сейчас показана */
  isAsideOpen(): boolean;
  destroy(): void;
}
export interface ChatLayoutOptions {
  /** кнопка [data-b24-chat-aside] или toggleAside() показали или скрыли панель (open — новое состояние). То же событие `b24-chat-aside-toggle` (detail.open) всплывает от каркаса */
  onAsideToggle?: (open: boolean) => void;
  /** начальное состояние панели на широком экране (сохранённое приложением); по умолчанию показана. На ≤1100px панель всегда стартует скрытой */
  asideOpen?: boolean;
  /** ширину списка диалогов и правой панели можно менять за границу (по умолчанию да; false — выключить) */
  resizable?: boolean;
  /** начальная ширина списка и панели, px (например, сохранённая приложением) */
  listWidth?: number;
  asideWidth?: number;
  /** ключ localStorage, где кит запоминает ширины у пользователя (у `[data-b24-chat]` — `data-b24-chat-resize-key`, иначе id каркаса, а без id — путь страницы); '' — не запоминать */
  storageKey?: string;
  /** ширина изменена (после отпускания границы или клавиш ←/→; двойной клик — сброс, значение — null) */
  onResize?: (sizes: { list: number | null; aside: number | null }) => void;
}
const LIST_MIN = 220, LIST_MAX = 520, ASIDE_MIN = 240, ASIDE_MAX = 640, MAIN_MIN = 320;
const NARROW_ASIDE = '(max-width: 1100px)';

/** .b24-chat: кнопки [data-b24-chat-back] — назад к списку, [data-b24-chat-aside] — карточка. Подключается и через init() ([data-b24-chat]). */
export function initChatLayout(el: HTMLElement, layoutOptions: ChatLayoutOptions = {}): ChatLayoutHandle {
  // пустые кнопки «назад» и «набор» получают значок сами (свой — data-b24-icon="имя"); с содержимым не трогаем
  el.querySelectorAll<HTMLElement>('[data-b24-chat-back], [data-b24-chat-open], [data-b24-chat-aside]').forEach((b) => {
    if (b.childElementCount || b.textContent?.trim()) return;
    const name = (b.dataset.b24Icon as IconName | undefined) ?? (b.hasAttribute('data-b24-chat-back') ? 'arrowLeft' : b.hasAttribute('data-b24-chat-aside') ? 'panelRight' : 'phone');
    b.innerHTML = icon(name, { size: b.hasAttribute('data-b24-chat-open') ? 24 : 20 });
  });
  // фаза захвата: список перерисовывает строку в своём обработчике, и цель клика к всплытию уже не в документе
  const onClick = (e: MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('[data-b24-chat-back]')) handle.back();
    else if (target.closest('[data-b24-chat-open]')) handle.openDialog();
    else if (target.closest('[data-b24-chat-aside]')) handle.toggleAside();
    else {
      if (el.classList.contains('is-aside-open') && !target.closest('.b24-chat__aside')) handle.toggleAside(false);
      if (target.closest('.b24-chat__list .b24-chat-list__item')) handle.openDialog();
    }
  };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && el.classList.contains('is-aside-open')) { e.stopPropagation(); handle.toggleAside(false); } };
  const narrow = window.matchMedia(NARROW_ASIDE);
  // кнопка панели: состояние в aria-pressed / aria-expanded
  const syncAsideBtn = () => {
    const open = handle.isAsideOpen();
    el.querySelectorAll<HTMLElement>('[data-b24-chat-aside]').forEach((b) => { const o = String(open); b.setAttribute('aria-pressed', o); b.setAttribute('aria-expanded', o); });
    // закрытая панель — inert: внутри нечему получить фокус, и браузер не прокрутит контейнер (overflow: hidden), чтобы её показать
    el.querySelectorAll<HTMLElement>('.b24-chat__aside').forEach((a) => { a.inert = !open; });
  };
  // контейнеры с overflow: hidden (.b24-chat, .b24-chat__pane) прокручиваться по горизонтали не должны: scrollIntoView к элементу
  // выехавшей за край панели сдвигал бы ленту влево — возвращаем на место
  const onScroll = (e: Event) => { const t = e.target as HTMLElement; if ((t === el || t.classList?.contains('b24-chat__pane')) && t.scrollLeft) t.scrollLeft = 0; };
  if (layoutOptions.asideOpen === false) el.classList.add('is-aside-collapsed');
  narrow.addEventListener('change', syncAsideBtn);
  el.addEventListener('click', onClick, true);
  el.addEventListener('keydown', onKey);
  el.addEventListener('scroll', onScroll, true);
  /* шапка диалога: кнопки действий, не поместившиеся рядом с названием, уходят в меню «⋯» (кнопка панели остаётся на виду) */
  const headCleanups: Array<() => void> = [];
  el.querySelectorAll<HTMLElement>('.b24-chat__head').forEach((head) => {
    const TITLE_MIN = 140;
    const more = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--icon b24-chat__head-more', 'aria-haspopup': 'menu', 'aria-label': t('Ещё'), title: t('Ещё'), hidden: '' }, html(icon('more', { size: 20 }))) as HTMLButtonElement;
    // свёрнутые кнопки помечаются data-b24-collapsed (прячет CSS), атрибут hidden остаётся приложению: его «скрыто» кит не трогает
    const actionsOf = () => Array.from(head.children).filter((c): c is HTMLButtonElement => c instanceof HTMLButtonElement && c !== more && !c.matches('[data-b24-chat-back], [data-b24-chat-aside]') && !c.hidden);
    const labelOf = (b: HTMLElement) => (b.textContent ?? '').trim() || b.getAttribute('aria-label') || b.title || '';
    let busy = false;
    const fitHead = () => {
      if (busy) return;
      busy = true;
      mo.disconnect();
      const acts = actionsOf();
      acts.forEach((b) => { delete b.dataset.b24Collapsed; });
      more.hidden = true;
      const title = head.querySelector<HTMLElement>('.b24-chat__head-title');
      if (title && head.clientWidth) {
        const squeezed = () => title.clientWidth < TITLE_MIN;
        if (squeezed()) {
          if (!more.parentElement) head.insertBefore(more, head.querySelector('[data-b24-chat-aside]'));
          more.hidden = false;
          for (let i = acts.length - 1; i >= 0 && squeezed(); i--) acts[i].dataset.b24Collapsed = '1';
          if (!acts.some((b) => b.dataset.b24Collapsed === '1')) more.hidden = true;
        }
      }
      mo.observe(head, { childList: true });
      busy = false;
    };
    const mo = new MutationObserver(() => { if (!busy) fitHead(); });
    more.addEventListener('click', () => {
      const items = actionsOf().filter((b) => b.dataset.b24Collapsed === '1').map((b) => ({ label: labelOf(b), disabled: b.disabled, onClick: () => b.click() }));
      openMenuUnder(more, items);
    });
    let raf = 0;
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(fitHead); }) : null;
    ro?.observe(head);
    mo.observe(head, { childList: true });
    fitHead();
    headCleanups.push(() => { cancelAnimationFrame(raf); ro?.disconnect(); mo.disconnect(); more.remove(); head.querySelectorAll<HTMLElement>('[data-b24-collapsed]').forEach((b) => { delete b.dataset.b24Collapsed; }); });
  });
  /* границы колонок: тянуть мышью или пальцем, ←/→ с клавиатуры, двойной клик — вернуть по умолчанию */
  const resizeCleanups: Array<() => void> = [];
  if (layoutOptions.resizable !== false) {
    const key = layoutOptions.storageKey ?? el.dataset.b24ChatResizeKey ?? `b24-chat-size:${el.id || location.pathname}`;
    const sizes: { list: number | null; aside: number | null } = { list: null, aside: null };
    const apply = (which: 'list' | 'aside') => { const v = sizes[which]; if (v == null) el.style.removeProperty(`--b24-chat-${which}-width`); else el.style.setProperty(`--b24-chat-${which}-width`, `${v}px`); };
    const emit = () => {
      if (key) { try { if (sizes.list == null && sizes.aside == null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(sizes)); } catch { /* приватный режим */ } }
      el.dispatchEvent(new CustomEvent('b24-chat-resize', { bubbles: true, detail: { ...sizes } }));
      layoutOptions.onResize?.({ ...sizes });
    };
    if (key) { try { const saved = JSON.parse(localStorage.getItem(key) ?? 'null'); if (saved) { sizes.list = Number(saved.list) || null; sizes.aside = Number(saved.aside) || null; } } catch { /* битое значение */ } }
    if (layoutOptions.listWidth) sizes.list = layoutOptions.listWidth;
    if (layoutOptions.asideWidth) sizes.aside = layoutOptions.asideWidth;
    const clampTo = (which: 'list' | 'aside', w: number, host: HTMLElement, cur: number) => {
      const other = which === 'list' ? host.querySelector<HTMLElement>(':scope > .b24-chat__aside') : host.querySelector<HTMLElement>(':scope > .b24-chat__list');
      const otherW = other && (which === 'list' ? !narrow.matches && handle.isAsideOpen() : true) ? other.offsetWidth : 0;
      const rail = host.querySelector<HTMLElement>(':scope > .b24-chat__rail')?.offsetWidth ?? 0;
      const [lo, hi] = which === 'list' ? [LIST_MIN, LIST_MAX] : [ASIDE_MIN, ASIDE_MAX];
      const room = narrow.matches && which === 'aside' ? host.clientWidth * 0.9 : host.clientWidth - rail - otherW - MAIN_MIN;
      // место под переписку не отнимаем у уже занятого: если каркас и так тесный, колонку можно только сузить
      return Math.round(Math.max(lo, Math.min(hi, Math.max(room, Math.min(cur, hi)), w)));
    };
    const makeHandle = (target: HTMLElement, which: 'list' | 'aside') => {
      const host = target.parentElement!;
      const sep = h('div', { class: `b24-chat-resize b24-chat-resize--${which}`, role: 'separator', 'aria-orientation': 'vertical', tabindex: '0', 'aria-label': which === 'list' ? t('Ширина списка диалогов') : t('Ширина боковой панели') });
      const sync = () => { const w = target.offsetWidth; sep.setAttribute('aria-valuenow', String(Math.round(w))); sep.setAttribute('aria-valuemin', String(which === 'list' ? LIST_MIN : ASIDE_MIN)); sep.setAttribute('aria-valuemax', String(which === 'list' ? LIST_MAX : ASIDE_MAX)); };
      const set = (w: number) => { sizes[which] = clampTo(which, w, host, target.offsetWidth); apply(which); sync(); };
      let startX = 0, startW = 0;
      const move = (e: PointerEvent) => { set(startW + (which === 'list' ? e.clientX - startX : startX - e.clientX)); };
      const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); el.classList.remove('is-resizing'); sep.classList.remove('is-dragging'); emit(); };
      sep.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        startX = e.clientX; startW = target.offsetWidth;
        el.classList.add('is-resizing'); sep.classList.add('is-dragging');
        window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
      });
      sep.addEventListener('dblclick', () => { sizes[which] = null; apply(which); sync(); emit(); });
      sep.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        const step = (e.shiftKey ? 48 : 16) * (e.key === 'ArrowRight' ? 1 : -1) * (which === 'list' ? 1 : -1);
        set(target.offsetWidth + step); emit();
      });
      sep.addEventListener('focus', sync);
      sep.addEventListener('pointerenter', sync);
      host.append(sep);
      resizeCleanups.push(() => { sep.remove(); });
    };
    el.querySelectorAll<HTMLElement>('.b24-chat__list').forEach((x) => makeHandle(x, 'list'));
    el.querySelectorAll<HTMLElement>('.b24-chat__aside').forEach((x) => makeHandle(x, 'aside'));
    apply('list'); apply('aside');
  }
  const handle: ChatLayoutHandle = {
    element: el,
    openDialog() { el.classList.add('is-dialog-open'); },
    back() { el.classList.remove('is-dialog-open'); el.querySelector<HTMLElement>('.b24-chat-list__item.is-active')?.focus(); },
    isAsideOpen: () => (narrow.matches ? el.classList.contains('is-aside-open') : !el.classList.contains('is-aside-collapsed')),
    toggleAside(open) {
      const next = open ?? !handle.isAsideOpen();
      if (narrow.matches) el.classList.toggle('is-aside-open', next); else el.classList.toggle('is-aside-collapsed', !next);
      syncAsideBtn();
      el.dispatchEvent(new CustomEvent('b24-chat-aside-toggle', { bubbles: true, detail: { open: next } }));
      layoutOptions.onAsideToggle?.(next);
    },
    destroy() { headCleanups.forEach((f) => f()); resizeCleanups.forEach((f) => f()); narrow.removeEventListener('change', syncAsideBtn); el.removeEventListener('click', onClick, true); el.removeEventListener('keydown', onKey); el.removeEventListener('scroll', onScroll, true); el.querySelectorAll<HTMLElement>('.b24-chat__aside').forEach((a) => { a.inert = false; }); },
  };
  syncAsideBtn();
  return handle;
}

