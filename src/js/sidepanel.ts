import { openMenuUnder } from './context-menu';
import { icon } from '../icons';
import { animateOut, append, runAutoInit, runAutoDestroy, bringToFront, focusFirst, h, html, lockScroll, pushLayer, trapFocus, type Content } from './dom';
import { t } from './i18n';

export interface SidePanelOptions {
  title?: string;
  content?: Content;
  /** открыть страницу во фрейме вместо content */
  url?: string;
  width?: number;
  /** Air-подложка внутри панели (как карточки CRM) */
  air?: boolean;
  footer?: Content;
  /** кнопка «← Назад» в шапке (для вложенной панели): закрывает эту панель и возвращает к предыдущей; строка — свой текст */
  back?: boolean | string;
  /**
   * Узкая панель (уже 600 px, на телефоне): в футере остаются первые `footerKeep` кнопок (или помеченные [data-b24-keep]),
   * остальные уходят в меню «Ещё ▾». По умолчанию 2; 0 — не сворачивать, всегда показывать все.
   */
  footerKeep?: number;
  closeLabel?: string;
  onClose?: () => void;
  /** false — не инициализировать data-b24-* в содержимом (по умолчанию init() запускается для тела панели) */
  autoInit?: boolean;
  /** на телефоне (≤768px) панель — «шторка» снизу (по умолчанию); false — как на десктопе, справа */
  sheet?: boolean;
  /** шторка добавляет запись в history, чтобы системный «назад» закрывал её (по умолчанию включено); false — не трогать историю */
  history?: boolean;
}

export interface SidePanelHandle {
  element: HTMLElement;
  body: HTMLElement;
  setTitle(title: string): void;
  /** заменить футер без пересоздания панели (null — убрать); сворачивание в «Ещё ▾» пересчитывается */
  setFooter(content: Content | null): void;
  close(): Promise<void>;
}

const openPanels: SidePanelHandle[] = [];

const SHEET_MEDIA = '(max-width: 768px)';
/** Телефон: openSidePanel открывает шторку снизу (если не sheet: false). */
export const isSheetMode = (sheet?: boolean): boolean => sheet !== false && typeof window !== 'undefined' && window.matchMedia(SHEET_MEDIA).matches;

let sheetSeq = 0;
/**
 * Поведение шторки (панель .b24-sidepanel--sheet в оверлее на телефоне): «ручка» сверху, свайп вниз за ручку/шапку
 * (и за содержимое, прокрученное к верху) закрывает, запись в history — системный «назад» закрывает.
 * Возвращает снятие (вызывать при закрытии, до анимации). Для React-обёртки и своей разметки.
 */
export function enhanceSheet(panel: HTMLElement, close: () => void, options: { history?: boolean } = {}): () => void {
  panel.classList.add('b24-sidepanel--sheet');
  if (!panel.querySelector(':scope > .b24-sidepanel__grabber')) panel.prepend(h('div', { class: 'b24-sidepanel__grabber', 'aria-hidden': 'true' }));
  const body = panel.querySelector<HTMLElement>(':scope > .b24-sidepanel__body');
  // свайп вниз: за ручку и шапку — сразу; за содержимое — только когда оно (и вложенные прокрутки) у верха и первое заметное
  // движение пальца — вниз. Вверх и вбок — родная прокрутка содержимого (touchmove не глушим: на iOS preventDefault первого же
  // touchmove отменяет прокрутку на весь жест), решение одно на жест. Захваченный жест — панель едет за пальцем
  const SLOP = 5;
  let active = false; let pending = false; let startX = 0; let startY = 0; let dy = 0; let lastY = 0; let lastT = 0; let vy = 0;
  const reset = () => { panel.classList.remove('is-dragging'); panel.style.transform = ''; };
  const begin = (y: number, t: number) => { active = true; pending = false; startY = lastY = y; lastT = t; dy = 0; vy = 0; };
  const onStart = (e: TouchEvent) => {
    active = pending = false;
    if (e.touches.length !== 1) return;
    const target = e.target as HTMLElement;
    const { clientX: x, clientY: y } = e.touches[0];
    if (target.closest('.b24-sidepanel__grabber, .b24-sidepanel__header')) { begin(y, e.timeStamp); return; }
    if (!body || !body.contains(target)) return;
    // вложенная прокручиваемая область не у верха — это её прокрутка
    let el: HTMLElement | null = target;
    while (el && el !== panel) { if (el.scrollTop > 0) return; el = el.parentElement; }
    pending = true; startX = x; startY = y;
  };
  const onMove = (e: TouchEvent) => {
    const { clientX: x, clientY: y } = e.touches[0];
    if (pending) {
      const dx = x - startX; const d = y - startY;
      if (Math.abs(dx) < SLOP && Math.abs(d) < SLOP) return;
      pending = false;
      if (Math.abs(dx) >= d) return;   // вверх или вбок — прокрутка содержимого (вертикальная или горизонтальная), жест больше не трогаем
      begin(y, e.timeStamp);
    }
    if (!active) return;
    if (e.cancelable) e.preventDefault();
    const d = y - startY;
    if (d <= 0) { dy = 0; panel.style.transform = ''; return; }
    dy = d;
    const dt = Math.max(1, e.timeStamp - lastT);
    vy = (y - lastY) / dt; lastY = y; lastT = e.timeStamp;
    panel.classList.add('is-dragging');
    panel.style.transform = `translateY(${dy}px)`;
  };
  const onEnd = () => {
    pending = false;
    if (!active) return;
    active = false;
    const far = dy > Math.min(120, panel.offsetHeight * 0.3);
    if (far || (dy > 24 && vy > 0.5)) { panel.classList.remove('is-dragging'); close(); return; }   // inline transform остаётся: анимация закрытия идёт от текущего места
    panel.style.transition = 'transform 200ms var(--b24-ease-panel)';
    reset();
    setTimeout(() => { panel.style.transition = ''; }, 220);
  };
  panel.addEventListener('touchstart', onStart, { passive: true });
  panel.addEventListener('touchmove', onMove, { passive: false });
  panel.addEventListener('touchend', onEnd);
  panel.addEventListener('touchcancel', onEnd);
  // iOS Safari: видимая область меньше layout viewport (нижняя панель браузера, клавиатура) — fixed-оверлей с inset: 0 уезжает под панель,
  // низ шторки обрезан. Верх оверлея — по window.visualViewport.offsetTop, низ — до конца layout viewport (подложка закрывает
  // и полупрозрачную область под панелью Safari и клавиатурой, иначе там видна страница). Разница между низом видимой области
  // и низом layout — в --b24-vv-gap: шторка получает такой нижний отступ, подвал заливает его своим фоном и стоит
  // ровно над клавиатурой без просвета. Пересчёт при resize/scroll visualViewport.
  const overlay = panel.parentElement instanceof HTMLElement && panel.parentElement.classList.contains('b24-sidepanel-overlay') ? panel.parentElement : null;
  const vv = overlay && typeof window !== 'undefined' ? window.visualViewport : null;
  const fit = () => {
    if (!overlay || !vv) return;
    const top = Math.max(0, Math.round(vv.offsetTop));
    const layoutH = window.innerHeight;
    const gap = Math.max(0, Math.round(layoutH - (vv.offsetTop + vv.height)));
    overlay.style.top = `${top}px`;
    overlay.style.height = `${Math.max(0, layoutH - top)}px`;
    overlay.style.bottom = 'auto';
    overlay.style.setProperty('--b24-vv-gap', `${gap}px`);
  };
  if (vv) { fit(); vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); }
  // системный «назад» (Android, свайп iOS): своя запись в истории; закрытие другим способом убирает её
  let popHistory: (() => void) | null = null;
  if (options.history !== false && typeof history !== 'undefined') {
    const key = `b24-sheet-${++sheetSeq}`;
    let popped = false;
    const state = typeof history.state === 'object' && history.state ? history.state as Record<string, unknown> : {};
    history.pushState({ ...state, b24Sheet: key }, '');
    const onPop = () => { if ((history.state as { b24Sheet?: string } | null)?.b24Sheet !== key) { popped = true; close(); } };
    window.addEventListener('popstate', onPop);
    popHistory = () => { window.removeEventListener('popstate', onPop); if (!popped && (history.state as { b24Sheet?: string } | null)?.b24Sheet === key) history.back(); };
  }
  return () => {
    panel.removeEventListener('touchstart', onStart); panel.removeEventListener('touchmove', onMove);
    panel.removeEventListener('touchend', onEnd); panel.removeEventListener('touchcancel', onEnd);
    if (vv) { vv.removeEventListener('resize', fit); vv.removeEventListener('scroll', fit); if (overlay) { overlay.style.top = ''; overlay.style.height = ''; overlay.style.bottom = ''; overlay.style.removeProperty('--b24-vv-gap'); } }
    popHistory?.(); popHistory = null;
  };
}

/** Узкая панель: лишние кнопки футера прячутся в «Ещё ▾» (кнопки остаются в DOM, пункт меню нажимает их). */
function collapseFooter(footer: HTMLElement, panel: HTMLElement, keep: number, minWidth = 600): () => void {
  let more: HTMLButtonElement | null = null;
  let hiddenBtns: HTMLElement[] = [];
  const restore = () => { hiddenBtns.forEach((b) => b.removeAttribute('hidden')); hiddenBtns = []; more?.remove(); more = null; footer.classList.remove('is-collapsed'); };
  const apply = () => {
    const narrow = panel.getBoundingClientRect().width < minWidth;
    const buttons = [...footer.children].filter((el): el is HTMLElement => el instanceof HTMLElement && el !== more && el.matches('button, a') && (!el.hidden || hiddenBtns.includes(el)));
    const marked = buttons.filter((b) => b.hasAttribute('data-b24-keep'));
    if (!narrow || buttons.length <= (marked.length || keep)) { if (hiddenBtns.length) restore(); return; }
    // оставляем keep кнопок; если с «Ещё» они не помещаются в один ряд — на одну меньше (но не меньше одной)
    for (let n = marked.length || keep; n >= 1; n--) {
      const kept = marked.length ? marked : buttons.slice(0, n);
      mount(buttons.filter((b) => !kept.includes(b)));
      if (marked.length || n === 1 || oneRow()) break;
    }
    // один ряд всегда: оставшиеся кнопки при нехватке места сжимаются с многоточием
    footer.classList.add('is-collapsed');
  };
  // [data-b24-footer-note] — подпись отдельной строкой под кнопками, в расчёт ряда не входит
  const oneRow = () => new Set([...footer.children].filter((el): el is HTMLElement => el instanceof HTMLElement && !el.hidden && !el.hasAttribute('data-b24-footer-note')).map((el) => el.offsetTop)).size <= 1;
  const mount = (extras: HTMLElement[]) => {
    restore();
    hiddenBtns = extras;
    extras.forEach((b) => b.setAttribute('hidden', ''));
    const btn = h('button', { type: 'button', class: 'b24-btn b24-btn--secondary', 'data-b24-more': '', 'aria-haspopup': 'menu' }, t('Ещё'), html(icon('chevronDown')));
    btn.addEventListener('click', () => {
      openMenuUnder(btn, hiddenBtns.map((b) => ({
        label: (b.textContent ?? '').replace(/\s+/g, ' ').trim() || b.getAttribute('aria-label') || '',
        danger: b.classList.contains('b24-btn--danger'),
        disabled: (b as HTMLButtonElement).disabled,
        onClick: () => b.click(),
      })), { side: 'top', offset: 8, align: 'end' });
    });
    footer.append(btn);
    more = btn;
  };
  const ro = new ResizeObserver(apply);
  ro.observe(panel);
  apply();
  return () => ro.disconnect();
}

/** Слайдер справа — аналог BX.SidePanel.Instance.open(). Вложенные панели сдвигаются «лесенкой».
 *  На телефоне — шторка снизу (sheet: false — справа, как на десктопе): скругление, ручка, свайп вниз, системный «назад». */
export function openSidePanel(options: SidePanelOptions): SidePanelHandle {
  const { title, content, url, width = 900, air = false, footer, back, footerKeep = 2, closeLabel = t('Закрыть'), onClose, autoInit = true } = options;
  const depth = openPanels.length;
  const sheet = isSheetMode(options.sheet);
  const overlay = h('div', { class: `b24-sidepanel-overlay b24-root${sheet ? ' is-sheet' : ''}`, style: `background-color:var(--b24-bg-overlay)` });
  const panel = h('div', {
    class: `b24-sidepanel${air ? ' b24-sidepanel--air' : ''}${sheet && url ? ' is-tall' : ''}`,
    role: 'dialog',
    'aria-modal': 'true',
    'aria-label': title ?? t('Панель'),
    style: `--b24-panel-width:${Math.max(360, width - depth * 60)}px`,
  });

  const closeBtn = h('button', { type: 'button', class: 'b24-sidepanel__close', 'aria-label': closeLabel }, html(icon('close')));
  const titleEl = h('h2', { class: 'b24-sidepanel__title' }, title ?? '');
  const backBtn = back ? h('button', { type: 'button', class: 'b24-sidepanel__back' }, html(icon('arrowLeft')), typeof back === 'string' ? back : t('Назад')) : null;
  const header = h('div', { class: 'b24-sidepanel__header' }, ...(backBtn ? [backBtn] : []), titleEl);
  const body = h('div', { class: 'b24-sidepanel__body' });
  let footerEl: HTMLElement | null = null;

  if (url) {
    body.style.padding = '0';
    body.append(h('iframe', { src: url, title: title ?? '', style: 'border:0;width:100%;height:100%;display:block' }));
  } else {
    append(body, content);
  }

  panel.append(closeBtn);
  if (title !== undefined) panel.append(header);
  panel.append(body);
  let stopFooter: (() => void) | null = null;
  const mountFooter = (content: Content | null) => {
    stopFooter?.();
    stopFooter = null;
    footerEl?.remove();
    footerEl = null;
    if (content == null) return;
    footerEl = h('div', { class: 'b24-sidepanel__footer' });
    append(footerEl, content);
    panel.append(footerEl);
    if (footerKeep > 0 && panel.isConnected) stopFooter = collapseFooter(footerEl, panel, footerKeep);
    if (autoInit && panel.isConnected) runAutoInit(footerEl);
  };
  if (footer) mountFooter(footer);
  overlay.append(panel);

  const releaseScroll = lockScroll();
  const releaseTrap = trapFocus(panel);
  const prevFocus = document.activeElement as HTMLElement | null;
  let closed = false;
  let releaseSheet: (() => void) | null = null;

  const handle: SidePanelHandle = {
    element: panel,
    body,
    setTitle(t) { titleEl.textContent = t; },
    setFooter: mountFooter,
    async close() {
      if (closed) return;
      closed = true;
      releaseLayer();
      releaseTrap();
      releaseSheet?.();
      stopFooter?.();
      stopFooter = null;
      const i = openPanels.indexOf(handle);
      if (i >= 0) openPanels.splice(i, 1);
      await animateOut(overlay, 'is-closing', 450);
      overlay.remove();
      if (autoInit) runAutoDestroy(panel);
      releaseScroll();
      prevFocus?.focus?.({ preventScroll: true });
      onClose?.();
    },
  };
  const releaseLayer = pushLayer(() => void handle.close());

  closeBtn.addEventListener('click', () => void handle.close());
  backBtn?.addEventListener('click', () => void handle.close());
  overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) void handle.close(); });

  document.body.append(overlay);
  if (sheet) releaseSheet = enhanceSheet(panel, () => void handle.close(), { history: options.history });
  if (footerEl && footerKeep > 0) stopFooter = collapseFooter(footerEl, panel, footerKeep);
  if (autoInit && !url) runAutoInit(panel);
  bringToFront(overlay);
  // окна чата (openChatDock) поднимаются над слайдером: из переписки можно копировать в открытую карточку
  document.dispatchEvent(new CustomEvent('b24:sidepanel-open', { detail: { element: panel, overlay } }));
  openPanels.push(handle);
  focusFirst(panel);
  return handle;
}

export function closeAllSidePanels(): Promise<void[]> {
  return Promise.all([...openPanels].reverse().map((p) => p.close()));
}
