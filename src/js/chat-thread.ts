import { icon } from '../icons';
import { h, html } from './dom';
import { t } from './i18n';
import { plural } from './controls';
import { openContextMenu } from './context-menu';
import {
  createChatFeed, createChatComposer,
  type ChatMessage, type ChatFeedOptions, type ChatFeedHandle, type ChatComposerOptions, type ChatComposerHandle,
} from './chat';

/* ── Колонка треда ─────────────────────────────────────────────
 * Монтируется на место правой панели (host — .b24-chat__aside, той же ширины, границу можно тянуть) или в любой контейнер.
 * Шапка «Тред» + «в «Новости»», справа «Уведомления» (колокольчик), «⋯» («Выйти из треда») и ×; под ней исходное сообщение
 * (compact), разделитель «5 ответов», лента ответов (createChatFeed) и composer (createChatComposer).
 * На ≤1100px, где панель выезжает поверх, колонка занимает всю ширину, а вместо × — «назад».
 */
export interface ChatThreadOptions {
  /** заголовок шапки (по умолчанию «Тред») */
  title?: string;
  /** где тред: «в «Новости»» — мелко под заголовком */
  where?: string;
  /** исходное сообщение треда: рисуется как в ленте, компактно */
  root: ChatMessage;
  /** сколько ответов — подпись разделителя; по умолчанию — число сообщений в ленте ответов */
  count?: number;
  /** уведомления треда выключены (колокольчик перечёркнут) */
  muted?: boolean;
  /** опции ленты ответов (messages, onReply, onReact, onLoadMore, formatting, mentions…) — как у обычного диалога */
  feed?: Omit<ChatFeedOptions, 'messages'> & { messages?: ChatMessage[] };
  /** опции поля ответа (onSend, onAttach, mentions, emoji…) — как у обычного диалога; без них поля нет */
  composer?: ChatComposerOptions;
  /** × в шапке или «назад» на узком экране */
  onClose?: () => void;
  /** колокольчик: muted — новое состояние (обновите и подтвердите через setMuted) */
  onMuteToggle?: (muted: boolean) => void;
  /** «Выйти из треда» в меню «⋯» (подтверждение — на вашей стороне) */
  onLeave?: () => void;
}
export interface ChatThreadHandle {
  element: HTMLElement;
  /** лента ответов и поле ответа — как у обычного диалога */
  feed: ChatFeedHandle;
  composer: ChatComposerHandle | null;
  /** исходное сообщение (после правки, реакции) */
  setRoot(message: ChatMessage): void;
  setWhere(text: string | null): void;
  setCount(n: number): void;
  setMuted(muted: boolean): void;
  isMuted(): boolean;
  destroy(): void;
}

export function createChatThread(host: HTMLElement, options: ChatThreadOptions): ChatThreadHandle {
  let muted = !!options.muted;
  let count = options.count;
  const back = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--icon b24-chat-thread-col__back', 'aria-label': t('Назад'), title: t('Назад') }, html(icon('arrowLeft', { size: 20 })));
  const titleEl = h('span', { class: 'b24-chat-thread-col__title' }, options.title ?? t('Тред'));
  const whereEl = h('span', { class: 'b24-chat-thread-col__where' }, options.where ?? '');
  whereEl.hidden = !options.where;
  const bell = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--icon b24-chat-thread-col__bell', 'aria-pressed': 'false' }) as HTMLButtonElement;
  const more = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--icon b24-chat-thread-col__more', 'aria-haspopup': 'menu', 'aria-label': t('Ещё'), title: t('Ещё') }, html(icon('more', { size: 20 })));
  const close = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--icon b24-chat-thread-col__close', 'aria-label': t('Закрыть тред'), title: t('Закрыть тред') }, html(icon('close', { size: 20 })));
  const head = h('div', { class: 'b24-chat-thread-col__head' }, back, h('span', { class: 'b24-chat-thread-col__titles' }, titleEl, whereEl),
    ...(options.onMuteToggle ? [bell] : []), ...(options.onLeave ? [more] : []), close);
  const rootBox = h('div', { class: 'b24-chat-thread-col__root' });
  const divider = h('div', { class: 'b24-chat-thread-col__divider', role: 'separator' });
  const feedBox = h('div', { class: 'b24-chat-thread-col__feed' });
  const composerBox = h('div', { class: 'b24-chat-thread-col__composer' });
  const el = h('div', { class: 'b24-chat-thread-col' }, head, rootBox, divider, feedBox, composerBox);
  host.classList.add('has-thread');
  host.append(el);

  const paintBell = () => {
    const label = muted ? t('Включить уведомления') : t('Отключить уведомления');
    bell.replaceChildren(html(icon(muted ? 'bellOff' : 'bell', { size: 20 })));
    bell.setAttribute('aria-pressed', String(muted));
    bell.setAttribute('aria-label', label);
    bell.title = label;
    bell.classList.toggle('is-muted', muted);
  };
  paintBell();
  bell.addEventListener('click', () => options.onMuteToggle?.(!muted));
  more.addEventListener('click', () => { const r = more.getBoundingClientRect(); openContextMenu(r.right - 4, r.bottom + 4, [{ label: t('Выйти из треда'), danger: true, onClick: () => options.onLeave?.() }]); });
  close.addEventListener('click', () => options.onClose?.());
  back.addEventListener('click', () => options.onClose?.());

  // исходное сообщение — та же отрисовка, что в ленте, без меню и реакций
  const rootFeed = createChatFeed(rootBox, { messages: [options.root], ...(options.feed?.formatting != null ? { formatting: options.feed.formatting } : {}) });
  rootBox.classList.add('is-compact');
  const feed = createChatFeed(feedBox, { ...options.feed, messages: options.feed?.messages ?? [] });
  const composer = options.composer ? createChatComposer(composerBox, options.composer) : null;
  composerBox.hidden = !composer;

  // число ответов берём из ленты, если count не задан: следим за заменой сообщений
  const countFromFeed = () => feed.element.querySelectorAll('.b24-chat-msg').length;
  const paintCount = () => { const n = count ?? countFromFeed(); divider.textContent = n > 0 ? `${n} ${t(plural(n, ['ответ', 'ответа', 'ответов']))}` : t('Ответов пока нет'); divider.classList.toggle('is-empty', !(n > 0)); };
  paintCount();
  const mo = typeof MutationObserver !== 'undefined' ? new MutationObserver(() => { if (count == null) paintCount(); }) : null;
  mo?.observe(feed.element, { childList: true, subtree: true });

  return {
    element: el,
    feed,
    composer,
    setRoot(m) { rootFeed.setMessages([m]); },
    setWhere(text) { whereEl.textContent = text ?? ''; whereEl.hidden = !text; },
    setCount(n) { count = n; paintCount(); },
    setMuted(v) { muted = v; paintBell(); },
    isMuted: () => muted,
    destroy() { mo?.disconnect(); composer?.destroy(); el.remove(); host.classList.remove('has-thread'); },
  };
}
