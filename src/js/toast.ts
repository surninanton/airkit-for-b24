import { icon, type IconName } from '../icons';
import { animateOut, frameAnchorY, h, html, isInFrame } from './dom';
import { t } from './i18n';
import { openContextMenu, type ContextMenuItem } from './context-menu';

export type ToastType = 'default' | 'success' | 'danger' | 'warning' | 'primary';

export interface ToastOptions {
  type?: ToastType;
  /** мс; 0 — не закрывать автоматически */
  duration?: number;
  action?: { label: string; onClick: () => void; /** иконка слева от подписи кнопки, например 'phone' */ icon?: IconName };
  /** вторая кнопка после action: с `menu` — выпадающее меню кита («Отложить» → на 1 / 2 / 3 часа), выбор пункта закрывает тост (reason 'snooze', если у пункта нет keepOpen: true); без меню — `onClick` (reason 'action2') */
  secondaryAction?: { label: string; icon?: IconName; onClick?: () => void; menu?: Array<ContextMenuItem & { keepOpen?: boolean }> };
  position?: 'bottom-left' | 'top-right';
  closable?: boolean;
  /** одинаковый текст и тип не плодят новые тосты: у видимого растёт счётчик «×2» и перезапускается таймер (по умолчанию да) */
  dedupe?: boolean;
  /** ключ дедупликации вместо «тип + текст»: тост с тем же ключом не плодится, а обновляет текст и счётчик */
  key?: string;
  /** тост закрыт: user — крестик, action — кнопка действия, timeout — вышло время, limit — вытеснен переполнением стопки, api — handle.close() */
  onClose?: (reason: ToastCloseReason) => void;
  /** клик по тексту и иконке тоста (не по кнопке действия и не по крестику): курсор-рука, role=button, Enter и пробел. Тост остаётся, если не вернуть true и не задать closeOnClick */
  onClick?: (e: Event) => boolean | void;
  /** закрывать тост после клика по тексту (reason 'click') */
  closeOnClick?: boolean;
  /** тост не вытесняется переполнением стопки (limit); закрывается только кнопкой, крестиком, по таймеру или handle.close(). Для «sticky»-пушей: closable: false + duration: 0 + sticky: true */
  sticky?: boolean;
}
export type ToastCloseReason = 'user' | 'action' | 'action2' | 'snooze' | 'timeout' | 'limit' | 'api' | 'click';

/** Видимых тостов в стопке не больше — самые старые закрываются */
export const TOAST_LIMIT = 4;

export interface ToastHandle {
  close(reason?: ToastCloseReason): Promise<void>;
}

const ICONS: Partial<Record<ToastType, IconName>> = {
  success: 'success',
  danger: 'error',
  warning: 'warning',
  primary: 'info',
};

const stacks = new Map<string, HTMLElement>();

function getStack(position: string): HTMLElement {
  let stack = stacks.get(position);
  if (!stack || !stack.isConnected) {
    stack = h('div', {
      class: `b24-toast-stack b24-root${position === 'top-right' ? ' b24-toast-stack--top-right' : ''}`,
      role: 'region',
      'aria-live': 'polite',
      style: 'background:transparent',
    });
    document.body.append(stack);
    stacks.set(position, stack);
  }
  return stack;
}

/** Всплывающее уведомление в стиле BX.UI.Notification. */
/** Умолчания всех тостов, и приложения, и самого кита: position, duration, closable, dedupe. Опции вызова важнее. */
export type ToastDefaults = Pick<ToastOptions, 'position' | 'duration' | 'closable' | 'dedupe'> & {
  /** все тосты — в одном углу `position` (по умолчанию bottom-left), опция `position` у вызова игнорируется: одна стопка вместо двух */
  lockPosition?: boolean;
};
let toastDefaults: ToastDefaults = {};

/** Перехватчик всех тостов — и приложения, и самого кита (подмена `B24UI.toast` их не видит). Вернуть изменённые опции, `false` — не показывать, ничего — как есть. */
export type ToastInterceptor = (message: string, options: ToastOptions) => ToastOptions | false | void;
let interceptor: ToastInterceptor | null = null;
/** Хук вместо подмены `B24UI.toast`: `setToastInterceptor((msg, o) => ({ ...o, position: 'top-right' }))`; `null` снимает. */
export function setToastInterceptor(fn: ToastInterceptor | null): void { interceptor = fn; }

/** Плавающие элементы у правого края (карточка звонка, панель IM, свои панели): тосты top-right уходят левее них —
 *  `--b24-toast-shift` на <html> = самый широкий занятый отступ. `when` — когда элемент считать занимающим место. Вернуть функцию снятия. */
const avoids = new Set<{ el: HTMLElement; when?: () => boolean }>();
function applyToastShift(): void {
  let shift = 0;
  if (innerWidth > 768) {
    for (const a of avoids) {
      const r = a.el.getBoundingClientRect();
      if (a.el.isConnected && r.width > 0 && (a.when?.() ?? true) && r.right > innerWidth / 2 && r.top < innerHeight / 2) shift = Math.max(shift, Math.round(innerWidth - r.left + 12));
    }
  }
  const root = document.documentElement;
  if (shift) root.style.setProperty('--b24-toast-shift', `${Math.max(20, shift)}px`); else root.style.removeProperty('--b24-toast-shift');
}
export function trackToastAvoid(el: HTMLElement, when?: () => boolean): () => void {
  const entry = { el, when };
  avoids.add(entry);
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(applyToastShift) : null;
  ro?.observe(el);
  const mo = new MutationObserver(applyToastShift);
  mo.observe(el, { attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
  if (avoids.size === 1) window.addEventListener('resize', applyToastShift);
  applyToastShift();
  requestAnimationFrame(applyToastShift);
  return () => {
    ro?.disconnect(); mo.disconnect();
    avoids.delete(entry);
    if (!avoids.size) window.removeEventListener('resize', applyToastShift);
    applyToastShift();
  };
}
/** Задать умолчания: `setToastDefaults({ position: 'top-right' })`; то же — `window.B24UI_CONFIG = { toast: { position: 'top-right' } }` до подключения кита (читается при каждом вызове). */
export function setToastDefaults(defaults: ToastDefaults): void { toastDefaults = { ...defaults }; }
const configDefaults = (): ToastDefaults => (window as unknown as { B24UI_CONFIG?: { toast?: ToastDefaults } }).B24UI_CONFIG?.toast ?? {};

export function toast(message: string, options: ToastOptions = {}): ToastHandle {
  const base = { ...configDefaults(), ...toastDefaults };
  options = { ...base, ...Object.fromEntries(Object.entries(options).filter(([, v]) => v !== undefined)) };
  if (base.lockPosition) options.position = base.position ?? 'bottom-left';
  if (interceptor) {
    let res: ToastOptions | false | void = undefined;
    try { res = interceptor(message, options); } catch (e) { console.error(e); }
    if (res === false) return { close: async () => {} };
    if (res) options = { ...options, ...res };
    if (base.lockPosition) options.position = base.position ?? 'bottom-left';
  }
  const { type = 'default', duration = 4000, action, secondaryAction, position = 'bottom-left', closable = true, dedupe = true, key, onClose, onClick, closeOnClick, sticky } = options;
  const dedupeKey = key != null ? `key:${key}` : `${type}:${message}`;
  const existing = dedupe ? Array.from(getStack(position).children).find((t) => (t as HTMLElement).dataset.key === dedupeKey && !(t as HTMLElement).dataset.closing) as (HTMLElement & { b24Bump?: (text?: string) => ToastHandle }) | undefined : undefined;
  if (existing?.b24Bump) return existing.b24Bump(key != null ? message : undefined);
  const el = h('div', { class: `b24-toast b24-toast--${type}`, role: type === 'danger' ? 'alert' : 'status' });
  const iconName = ICONS[type];
  if (iconName) el.append(h('span', { class: 'b24-toast__icon' }, html(icon(iconName))));
  el.append(h('span', { class: 'b24-toast__text' }, message));

  let timer: ReturnType<typeof setTimeout> | undefined;
  let closed = false;
  let menuOpen = false;
  el.dataset.key = dedupeKey;
  let count = 1;
  const close = async (reason: ToastCloseReason = 'api') => {
    if (closed) return;
    closed = true;
    try { onClose?.(reason); } catch (e) { console.error(e); }
    el.dataset.closing = '1';
    clearTimeout(timer);
    await animateOut(el);
    el.remove();
  };

  if (action) {
    const btn = h('button', { type: 'button', class: 'b24-toast__action' }, ...(action.icon ? [h('span', { class: 'b24-toast__action-icon', 'aria-hidden': 'true' }, html(icon(action.icon, { size: 16 })))] : []), action.label);
    btn.addEventListener('click', () => { try { action.onClick(); } finally { void close('action'); } });
    el.append(btn);
  }
  if (secondaryAction) {
    const sa = secondaryAction;
    const btn = h('button', { type: 'button', class: 'b24-toast__action b24-toast__action--secondary', ...(sa.menu ? { 'aria-haspopup': 'menu' } : {}) }, ...(sa.icon ? [h('span', { class: 'b24-toast__action-icon', 'aria-hidden': 'true' }, html(icon(sa.icon, { size: 16 })))] : []), sa.label, ...(sa.menu ? [h('span', { class: 'b24-toast__action-caret', 'aria-hidden': 'true' }, html(icon('chevronDown', { size: 14 })))] : []));
    if (sa.menu) {
      const wrap = (items: Array<ContextMenuItem & { keepOpen?: boolean }>): ContextMenuItem[] => items.map((it) => {
        const { keepOpen, ...rest } = it;
        return { ...rest, ...(it.children ? { children: wrap(it.children) } : {}), ...(it.onClick ? { onClick: () => { it.onClick!(); if (!keepOpen) void close('snooze'); } } : {}) };
      });
      btn.addEventListener('click', () => {
        const r = btn.getBoundingClientRect();
        clearTimeout(timer);
        menuOpen = true;
        // стопка тостов (z-index 100000) перекрыла бы меню, открытое над ней: на время меню опускаем её под меню (оно выше 1200)
        const st = el.parentElement;
        if (st) st.style.zIndex = '1150';
        openContextMenu(r.left, r.top - 4, wrap(sa.menu!), { onClose: () => { menuOpen = false; if (st) st.style.zIndex = ''; if (!closed) start(); } });
      });
    } else btn.addEventListener('click', () => { sa.onClick?.(); void close('action2'); });
    el.append(btn);
  }
  if (closable) {
    const btn = h('button', { type: 'button', class: 'b24-toast__close', 'aria-label': t('Закрыть') }, html(icon('close')));
    btn.addEventListener('click', () => void close('user'));
    el.append(btn);
  }

  /** кнопки отдельной строкой под текстом: две кнопки или текст сжался в узкую колонку */
  const stackActions = () => {
    if (el.classList.contains('b24-toast--stacked')) return;
    const btns = Array.from(el.querySelectorAll<HTMLElement>(':scope > .b24-toast__action'));
    if (!btns.length) return;
    el.classList.add('b24-toast--stacked');
    el.append(h('div', { class: 'b24-toast__actions' }, ...btns));
  };
  if (secondaryAction) stackActions();
  if (onClick) {
    el.classList.add('b24-toast--clickable');
    const text = el.querySelector<HTMLElement>('.b24-toast__text')!;
    text.setAttribute('role', 'button');
    text.tabIndex = 0;
    const fire = (e: Event) => { if (onClick(e) === true || closeOnClick) void close('click'); };
    el.querySelector('.b24-toast__icon')?.addEventListener('click', fire);
    text.addEventListener('click', fire);
    text.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fire(e); } });
  }
  if (sticky) el.dataset.sticky = '1';

  const start = () => { if (duration > 0) timer = setTimeout(() => void close('timeout'), duration); };
  el.addEventListener('mouseenter', () => clearTimeout(timer));
  el.addEventListener('mouseleave', () => { if (!menuOpen) start(); });

  (el as HTMLElement & { b24Bump?: (text?: string) => ToastHandle; b24Close?: (r: ToastCloseReason) => Promise<void> }).b24Close = close;
  (el as HTMLElement & { b24Bump?: (text?: string) => ToastHandle }).b24Bump = (text?: string) => {
    if (text != null) el.querySelector('.b24-toast__text')!.textContent = text;
    count += 1;
    let badge = el.querySelector<HTMLElement>('.b24-toast__count');
    if (!badge) { badge = h('span', { class: 'b24-toast__count', 'aria-hidden': 'true' }); el.querySelector('.b24-toast__text')!.after(badge); }
    badge.textContent = `×${count}`;
    clearTimeout(timer);
    start();
    return { close };
  };

  const stack = getStack(position);
  // предел стопки: самые старые уходят
  const alive = Array.from(stack.children).filter((t) => !(t as HTMLElement).dataset.closing) as HTMLElement[];
  const evictable = alive.filter((t) => !t.dataset.sticky);
  evictable.slice(0, Math.max(0, Math.min(evictable.length, alive.length - TOAST_LIMIT + 1))).forEach((t) => {
    const c = (t as HTMLElement & { b24Close?: (r: ToastCloseReason) => Promise<void> }).b24Close;
    if (c) void c('limit'); else t.remove();
  });
  if (isInFrame()) {
    // во фрейме нет своего скролла: fixed-низ = низ всего контента; показываем у места клика
    stack.classList.add('b24-toast-stack--anchored');
    stack.style.top = `${Math.max(16, Math.round(frameAnchorY() + 24))}px`;
  }
  stack.append(el);
  if (action && !secondaryAction) { const tx = el.querySelector<HTMLElement>('.b24-toast__text'); if (tx && tx.getBoundingClientRect().height > parseFloat(getComputedStyle(tx).lineHeight || '20') * 2.5) stackActions(); }
  start();
  return { close };
}
