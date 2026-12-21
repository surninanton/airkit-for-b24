import { icon, type IconName } from '../icons';
import { h, html } from './dom';
import { t } from './i18n';
import { avatarHtml } from './avatar';
import { renderMarkup } from './chat-markup';
import { formatChatDay, type ChatDate } from './chat';
import { openContextMenu, type ContextMenuItem } from './context-menu';
import { openSidePanel, type SidePanelHandle } from './sidepanel';
import { plural } from './controls';
import { toast } from './toast';

/* ── Центр уведомлений ───────────────────────────────────────
 * Как уведомления Б24 / Пачки: шапка (колокольчик, «Уведомления», «Фильтр + поиск», «Очистить все», «•••»),
 * секция «Нужна ваша реакция N» — карточки с кнопками действий, ниже — обычные уведомления по дням.
 * createNotifications(host) — содержимое; openNotifications() — то же в панели справа (из колокольчика).
 */
export interface NotificationAction {
  id: string;
  label: string;
  /** основная кнопка (синяя); остальные — вторичные */
  primary?: boolean;
  danger?: boolean;
}
export interface NotificationItem {
  id: string;
  /** автор: аватар и имя над текстом */
  author?: { name: string; avatar?: string };
  /** заголовок вместо автора («Системное уведомление») */
  title?: string;
  /** значок вместо аватара (по умолчанию — колокольчик, если нет автора) */
  icon?: IconName;
  /** цвет значка (CSS) */
  color?: string;
  /** текст с разметкой чата: **жирный**, ссылки, @упоминания */
  text: string;
  time: ChatDate;
  read?: boolean;
  /** кнопки действий: такие уведомления — в секции «Нужна ваша реакция» (пока не answered) */
  actions?: NotificationAction[];
  /** реакция уже дана: кнопки скрыты, вместо них — подпись (answered: 'Подтверждено') */
  answered?: string | boolean;
}
export interface NotificationsOptions {
  items?: NotificationItem[];
  /** заголовок (по умолчанию «Уведомления») */
  title?: string;
  /** нажата кнопка действия; Promise — кнопки заняты; после ответа обновите update(id, { answered: '…' }) или remove(id) */
  onAction?: (id: string, actionId: string, item: NotificationItem) => void | Promise<unknown>;
  /** отметить прочитанным (клик по карточке или кнопка ✓); кит сам снимает отметку непрочитанного */
  onRead?: (id: string) => void;
  /** удалить одно уведомление (×) — кит убирает карточку сам */
  onRemove?: (id: string) => void;
  /** «Очистить все»: без обработчика кнопки нет; кит очищает обычные уведомления (с действиями — остаются) */
  onClear?: () => void;
  /** «Прочитать все» в меню «•••» */
  onReadAll?: () => void;
  /** поиск (с задержкой 300 мс); без обработчика кит фильтрует загруженные сам */
  onFilter?: (query: string) => void;
  /** подгрузить старые (прокрутка к низу); добавьте через append(items) и setHasMore */
  onLoadMore?: () => void | Promise<unknown>;
  hasMore?: boolean;
  /** звук и «Не беспокоить» — пункты меню «•••» с галочкой */
  sound?: boolean;
  onSoundChange?: (on: boolean) => void;
  dnd?: boolean;
  onDndChange?: (on: boolean) => void;
  /** свои пункты меню «•••» */
  menu?: ContextMenuItem[];
  /** пункт «Настройки уведомлений» в «•••» — откройте openNotifySettings(…) */
  onSettings?: () => void;
  /** клик по карточке (кроме кнопок и ссылок) — перейти к источнику */
  onOpen?: (id: string, item: NotificationItem) => void;
  emptyText?: string;
  /** изменилось число непрочитанных — обновите бейдж колокольчика */
  onCountChange?: (unread: number) => void;
}
export interface NotificationsHandle {
  element: HTMLElement;
  setItems(items: NotificationItem[]): void;
  /** новые сверху */
  prepend(items: NotificationItem[]): void;
  /** старые снизу (onLoadMore) */
  append(items: NotificationItem[]): void;
  update(id: string, patch: Partial<NotificationItem>): void;
  remove(id: string): void;
  setHasMore(v: boolean): void;
  setSound(on: boolean): void;
  setDnd(on: boolean): void;
  /** непрочитанные (для бейджа на колокольчике) */
  unreadCount(): number;
  getItems(): NotificationItem[];
  destroy(): void;
}

const toTime = (d: ChatDate) => (d instanceof Date ? d : new Date(d));
const hm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
const pending = (n: NotificationItem) => !!n.actions?.length && !n.answered;

export function createNotifications(host: HTMLElement, options: NotificationsOptions = {}): NotificationsHandle {
  let items = [...(options.items ?? [])];
  let hasMore = !!options.hasMore;
  let sound = options.sound ?? true;
  let dnd = !!options.dnd;
  let query = '';
  let loading = false;
  const busy = new Set<string>();

  const search = h('input', { type: 'search', class: 'b24-input b24-input--sm b24-notify__search', placeholder: t('Фильтр + поиск'), 'aria-label': t('Фильтр и поиск') }) as HTMLInputElement;
  const clearBtn = options.onClear ? h('button', { type: 'button', class: 'b24-btn b24-btn--link b24-btn--sm b24-notify__clear' }, t('Очистить все')) : null;
  const more = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--icon b24-btn--sm b24-notify__more', 'aria-haspopup': 'menu', 'aria-label': t('Ещё'), title: t('Ещё') }, html(icon('more', { size: 20 })));
  const dndMark = h('span', { class: 'b24-notify__dnd', title: t('Не беспокоить'), hidden: '' }, html(icon('bellOff', { size: 14 })));
  const head = h('div', { class: 'b24-notify__head' },
    h('span', { class: 'b24-notify__bell', 'aria-hidden': 'true' }, html(icon('bell', { size: 22 }))),
    h('span', { class: 'b24-notify__title' }, options.title ?? t('Уведомления'), dndMark),
    search, ...(clearBtn ? [clearBtn] : []), more);
  const list = h('div', { class: 'b24-notify__list', role: 'feed', 'aria-label': options.title ?? t('Уведомления') });
  const root = h('div', { class: 'b24-notify b24-root' }, head, list);
  host.append(root);

  const unread = () => items.filter((x) => !x.read).length;
  let lastCount = -1;
  const emitCount = () => { const n = unread(); if (n !== lastCount) { lastCount = n; options.onCountChange?.(n); } };
  const matches = (n: NotificationItem) => {
    if (!query || options.onFilter) return true;
    const q = query.toLowerCase();
    return [n.author?.name, n.title, n.text].some((x) => x?.toLowerCase().includes(q));
  };

  const markRead = (n: NotificationItem) => {
    if (n.read) return;
    n.read = true;
    options.onRead?.(n.id);
    render();
  };
  const card = (n: NotificationItem): HTMLElement => {
    const d = toTime(n.time);
    const av = n.author && !n.icon
      ? html(avatarHtml(n.author.name, n.author.avatar, 'md')).firstElementChild!
      : h('span', { class: 'b24-notify__icon', 'aria-hidden': 'true', ...(n.color ? { style: `background:${n.color}` } : {}) }, html(icon(n.icon ?? 'bell', { size: 18 })));
    const name = n.author?.name ?? n.title ?? t('Уведомление');
    const body = h('div', { class: 'b24-notify__body' },
      h('div', { class: 'b24-notify__name' }, name, ...(n.author && n.title ? [h('span', { class: 'b24-notify__sub' }, n.title)] : [])),
      h('div', { class: 'b24-notify__text' }, renderMarkup(n.text)));
    const foot = h('div', { class: 'b24-notify__foot' });
    if (pending(n)) {
      const acts = h('div', { class: 'b24-notify__actions' }, ...n.actions!.map((a) => {
        const b = h('button', { type: 'button', class: `b24-btn b24-btn--sm ${a.primary ? 'b24-btn--primary' : 'b24-btn--secondary'}${busy.has(n.id) ? ' b24-btn--loading' : ''}`, 'data-action': a.id, disabled: busy.has(n.id) }, a.label) as HTMLButtonElement;
        b.addEventListener('click', async (e) => {
          e.stopPropagation();
          const r = options.onAction?.(n.id, a.id, n);
          if (!n.read) { n.read = true; options.onRead?.(n.id); }
          if (r && typeof (r as Promise<unknown>).then === 'function') { busy.add(n.id); render(); try { await r; } catch (err) { toast(err instanceof Error && err.message ? err.message : t('Не удалось выполнить действие'), { type: 'danger' }); } finally { busy.delete(n.id); render(); } }
          else render();
        });
        return b;
      }));
      foot.append(acts);
    } else if (n.answered && n.actions?.length) foot.append(h('span', { class: 'b24-notify__answered' }, html(icon('check', { size: 14 })), typeof n.answered === 'string' ? n.answered : t('Ответ отправлен')));
    const valid = !Number.isNaN(d.getTime());
    foot.append(h('time', { class: 'b24-notify__time', datetime: valid ? d.toISOString() : undefined, title: valid ? `${formatChatDay(d)}, ${hm(d)}` : undefined }, valid ? hm(d) : ''));
    const tools = h('div', { class: 'b24-notify__tools' });
    if (!n.read) {
      const r = h('button', { type: 'button', class: 'b24-notify__tool', 'aria-label': t('Отметить прочитанным'), title: t('Отметить прочитанным') }, html(icon('check', { size: 14 })));
      r.addEventListener('click', (e) => { e.stopPropagation(); markRead(n); });
      tools.append(r);
    }
    if (options.onRemove && !pending(n)) {
      const x = h('button', { type: 'button', class: 'b24-notify__tool', 'aria-label': t('Удалить'), title: t('Удалить') }, html(icon('close', { size: 14 })));
      x.addEventListener('click', (e) => { e.stopPropagation(); items = items.filter((y) => y.id !== n.id); options.onRemove!(n.id); render(); });
      tools.append(x);
    }
    const el = h('article', { class: `b24-notify__item${n.read ? '' : ' is-unread'}${pending(n) ? ' is-pending' : ''}`, 'data-id': n.id, tabindex: '0', 'aria-label': `${name}. ${n.text.replace(/[*_~`]/g, '')}` }, av, body, tools, foot);
    el.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('a, button')) return;
      markRead(n);
      options.onOpen?.(n.id, n);
    });
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target === el) { markRead(n); options.onOpen?.(n.id, n); } });
    return el;
  };

  const render = () => {
    const vis = items.filter(matches);
    const act = vis.filter(pending);
    const rest = vis.filter((x) => !pending(x)).sort((a, b) => toTime(b.time).getTime() - toTime(a.time).getTime());
    const out: Node[] = [];
    if (act.length) {
      out.push(h('div', { class: 'b24-notify__section is-action' }, h('span', {}, t('Нужна ваша реакция')), h('span', { class: 'b24-counter' }, String(act.length))));
      out.push(...act.map(card));
    }
    let day = '';
    for (const n of rest) {
      const dl = formatChatDay(toTime(n.time));
      if (dl !== day) { day = dl; out.push(h('div', { class: 'b24-notify__day', role: 'presentation' }, h('span', {}, dl))); }
      out.push(card(n));
    }
    if (!out.length) out.push(h('div', { class: 'b24-notify__empty' }, html(icon('bell', { size: 32 })), h('span', {}, query ? t('Ничего не найдено') : options.emptyText ?? t('Уведомлений нет'))));
    if (hasMore) out.push(h('div', { class: 'b24-notify__loading' }, loading ? t('Загрузка…') : ''));
    list.replaceChildren(...out);
    if (clearBtn) clearBtn.hidden = !items.some((x) => !pending(x));
    dndMark.hidden = !dnd;
    emitCount();
  };

  let ft = 0;
  search.addEventListener('input', () => {
    clearTimeout(ft);
    ft = window.setTimeout(() => { query = search.value.trim(); options.onFilter?.(query); render(); }, 300);
  });
  clearBtn?.addEventListener('click', () => { items = items.filter(pending); options.onClear!(); render(); });
  more.addEventListener('click', () => {
    const r = more.getBoundingClientRect();
    openContextMenu(r.right - 220, r.bottom + 4, [
      ...(options.onReadAll || items.some((x) => !x.read) ? [{ label: t('Прочитать все'), icon: 'checkDouble' as IconName, disabled: !unread(), onClick: () => { items.forEach((x) => { x.read = true; }); options.onReadAll?.(); render(); } }] : []),
      ...(options.onSoundChange ? [{ label: t('Звук уведомлений'), icon: 'bell' as IconName, checked: sound, onClick: () => { sound = !sound; options.onSoundChange!(sound); } }] : []),
      ...(options.onDndChange ? [{ label: t('Не беспокоить'), icon: 'bellOff' as IconName, checked: dnd, onClick: () => { dnd = !dnd; options.onDndChange!(dnd); render(); } }] : []),
      ...(options.menu?.length || options.onSettings ? [{ separator: true } as ContextMenuItem] : []),
      ...(options.onSettings ? [{ label: t('Настройки уведомлений'), icon: 'settings' as IconName, onClick: () => options.onSettings!() }] : []),
      ...(options.menu ?? []),
    ]);
  });
  list.addEventListener('scroll', async () => {
    if (!hasMore || loading || !options.onLoadMore) return;
    if (list.scrollTop + list.clientHeight < list.scrollHeight - 80) return;
    loading = true; render();
    try { await options.onLoadMore(); } catch (err) { console.error('[airkit-for-b24] notifications onLoadMore:', err); } finally { loading = false; render(); }
  });
  render();

  return {
    element: root,
    setItems(next) { items = [...next]; render(); },
    prepend(next) { const ids = new Set(next.map((x) => x.id)); items = [...next, ...items.filter((x) => !ids.has(x.id))]; render(); },
    append(next) { const ids = new Set(items.map((x) => x.id)); items = [...items, ...next.filter((x) => !ids.has(x.id))]; render(); },
    update(id, patch) { items = items.map((x) => (x.id === id ? { ...x, ...patch } : x)); render(); },
    remove(id) { items = items.filter((x) => x.id !== id); render(); },
    setHasMore(v) { hasMore = v; render(); },
    setSound(on) { sound = on; },
    setDnd(on) { dnd = on; render(); },
    unreadCount: unread,
    getItems: () => items,
    destroy() { clearTimeout(ft); root.remove(); },
  };
}

/** Центр уведомлений в панели справа (по колокольчику). Возвращает handle содержимого и панели. */
export function openNotifications(options: NotificationsOptions & { width?: number; onClose?: () => void } = {}): NotificationsHandle & { panel: SidePanelHandle } {
  const host = h('div', { class: 'b24-notify-host' });
  const handle = createNotifications(host, options);
  const panel = openSidePanel({ content: host, width: options.width ?? 640, onClose: () => { handle.destroy(); options.onClose?.(); } });
  panel.element.classList.add('b24-notify-panel', 'b24-sidepanel--full-mobile');
  panel.element.setAttribute('aria-label', options.title ?? t('Уведомления'));
  return Object.assign(handle, { panel });
}

/** «5 уведомлений» */
export const notificationsLabel = (n: number): string => `${n} ${t(plural(n, ['уведомление', 'уведомления', 'уведомлений']))}`;
