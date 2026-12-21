import { icon } from '../icons';
import { h, html } from './dom';
import { avatarHtml } from './avatar';
import { plural } from './controls';
import { intlLocale, t } from './i18n';
import { debounce } from './dom';

/* ── Плашка канала вместо поля ответа ──────────────────────────
 * Подписчик: «Только авторы пишут в канал» + «Отключить / Включить уведомления».
 * Не подписанный на открытый канал: «Подписаться».
 */
export interface ChatReadonlyBarOptions {
  /** subscriber — вы подписаны (подпись и колокольчик); guest — открытый канал без подписки (кнопка «Подписаться») */
  mode?: 'subscriber' | 'guest';
  /** текст подписчику (по умолчанию «Только авторы пишут в канал») */
  text?: string;
  /** уведомления канала выключены: кнопка предлагает «Включить уведомления» */
  muted?: boolean;
  onSubscribe?: () => void;
  /** muted — новое состояние (подтвердите через setMuted) */
  onMuteToggle?: (muted: boolean) => void;
}
export interface ChatReadonlyBarHandle {
  element: HTMLElement;
  setMode(mode: 'subscriber' | 'guest'): void;
  setMuted(muted: boolean): void;
  setText(text: string): void;
  destroy(): void;
}

export function createChatReadonlyBar(host: HTMLElement, options: ChatReadonlyBarOptions = {}): ChatReadonlyBarHandle {
  let mode = options.mode ?? 'subscriber';
  let muted = !!options.muted;
  let text = options.text ?? t('Только авторы пишут в канал');
  const el = h('div', { class: 'b24-chat-readonly', role: 'region', 'aria-label': t('Канал') });
  host.append(el);
  const paint = () => {
    el.dataset.mode = mode;
    if (mode === 'guest') {
      const b = h('button', { type: 'button', class: 'b24-btn b24-btn--primary b24-chat-readonly__subscribe' }, html(icon('megaphone', { size: 16 })), t('Подписаться'));
      b.addEventListener('click', () => options.onSubscribe?.());
      el.replaceChildren(b);
      return;
    }
    const label = muted ? t('Включить уведомления') : t('Отключить уведомления');
    const bell = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--sm b24-chat-readonly__bell', 'aria-pressed': String(muted) }, html(icon(muted ? 'bell' : 'bellOff', { size: 16 })), label);
    bell.addEventListener('click', () => options.onMuteToggle?.(!muted));
    el.replaceChildren(h('span', { class: 'b24-chat-readonly__text' }, html(icon('lock', { size: 14 })), h('span', {}, text)), ...(options.onMuteToggle ? [bell] : []));
  };
  paint();
  return {
    element: el,
    setMode(m) { mode = m; paint(); },
    setMuted(v) { muted = v; paint(); },
    setText(v) { text = v; paint(); },
    destroy() { el.remove(); },
  };
}

/* ── Каталог открытых каналов ──────────────────────────────────
 * Список для окна «Все каналы»: поиск, строки (аватар, название, описание, N подписчиков, «Подписаться» / «Вы подписаны»).
 * Окно вокруг (modal) собирает приложение.
 */
export interface ChatChannelCatalogItem {
  id: string;
  name: string;
  avatar?: string;
  description?: string;
  /** число подписчиков */
  subscribers?: number;
  /** вы подписаны: «Вы подписаны» (клик — onUnsubscribe, если задан) */
  subscribed?: boolean;
}
export interface ChatChannelCatalogOptions {
  channels: ChatChannelCatalogItem[];
  onSubscribe?: (id: string, channel: ChatChannelCatalogItem) => void;
  /** клик по «Вы подписаны»; без него кнопка неактивна */
  onUnsubscribe?: (id: string, channel: ChatChannelCatalogItem) => void;
  /** клик по строке (открыть канал) */
  onOpen?: (id: string, channel: ChatChannelCatalogItem) => void;
  /** строка поиска; false — без поиска (по умолчанию есть) */
  search?: boolean;
  /** поиск на вашей стороне: вызывается при вводе (с задержкой 250 мс), список не фильтруется, пока вы не вызовете setChannels */
  onSearch?: (query: string) => void;
  emptyText?: string;
}
export interface ChatChannelCatalogHandle {
  element: HTMLElement;
  setChannels(channels: ChatChannelCatalogItem[]): void;
  update(id: string, patch: Partial<ChatChannelCatalogItem>): void;
  getQuery(): string;
  focusSearch(): void;
  destroy(): void;
}

export function createChatChannelCatalog(host: HTMLElement, options: ChatChannelCatalogOptions): ChatChannelCatalogHandle {
  let channels = options.channels.map((x) => ({ ...x }));
  let query = '';
  const input = h('input', { type: 'search', class: 'b24-input b24-chan-cat__search', placeholder: t('Поиск каналов'), 'aria-label': t('Поиск каналов'), autocomplete: 'off' }) as HTMLInputElement;
  const list = h('div', { class: 'b24-chan-cat__list', role: 'list' });
  const root = h('div', { class: 'b24-chan-cat' }, ...(options.search === false ? [] : [input]), list);
  host.append(root);

  const row = (c: ChatChannelCatalogItem): HTMLElement => {
    const open = h('button', { type: 'button', class: 'b24-chan-cat__main', ...(options.onOpen ? {} : { tabindex: '-1' }) },
      html(avatarHtml(c.name, c.avatar, 'lg')).firstElementChild!,
      h('span', { class: 'b24-chan-cat__text' },
        h('span', { class: 'b24-chan-cat__name' }, c.name),
        ...(c.description ? [h('span', { class: 'b24-chan-cat__desc' }, c.description)] : []),
        ...(c.subscribers != null ? [h('span', { class: 'b24-chan-cat__subs' }, `${new Intl.NumberFormat(intlLocale()).format(c.subscribers)} ${t(plural(c.subscribers, ['подписчик', 'подписчика', 'подписчиков']))}`)] : [])));
    if (options.onOpen) open.addEventListener('click', () => options.onOpen!(c.id, c)); else (open as HTMLButtonElement).disabled = true;
    const btn = c.subscribed
      ? h('button', { type: 'button', class: 'b24-btn b24-btn--secondary b24-btn--sm b24-chan-cat__btn is-subscribed', 'data-act': 'unsubscribe', ...(options.onUnsubscribe ? {} : { disabled: '' }) }, html(icon('check', { size: 14 })), t('Вы подписаны'))
      : h('button', { type: 'button', class: 'b24-btn b24-btn--primary b24-btn--sm b24-chan-cat__btn', 'data-act': 'subscribe' }, t('Подписаться'));
    btn.addEventListener('click', () => { if (c.subscribed) options.onUnsubscribe?.(c.id, c); else options.onSubscribe?.(c.id, c); });
    return h('div', { class: 'b24-chan-cat__row', role: 'listitem', 'data-id': c.id }, open, btn);
  };
  const paint = () => {
    const q = query.trim().toLowerCase();
    const shown = options.onSearch || !q ? channels : channels.filter((c) => c.name.toLowerCase().includes(q) || (c.description ?? '').toLowerCase().includes(q));
    list.replaceChildren(...(shown.length ? shown.map(row) : [h('div', { class: 'b24-empty b24-chan-cat__empty' }, options.emptyText ?? (q ? t('Ничего не найдено') : t('Каналов пока нет')))]));
  };
  const search = debounce((q: string) => options.onSearch?.(q), 250);
  input.addEventListener('input', () => {
    query = input.value;
    if (options.onSearch) search(query.trim()); else paint();
  });
  paint();
  return {
    element: root,
    setChannels(next) { channels = next.map((x) => ({ ...x })); paint(); },
    update(id, patch) { channels = channels.map((c) => (c.id === id ? { ...c, ...patch } : c)); paint(); },
    getQuery: () => query,
    focusSearch: () => input.focus(),
    destroy() { search.cancel(); root.remove(); },
  };
}
