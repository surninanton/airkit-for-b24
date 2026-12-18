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
 * Три режима (mode):
 *  - 'aside' (по умолчанию) — на месте правой панели (host — .b24-chat__aside, той же ширины, границу можно тянуть);
 *  - 'slider' — выезжающая справа панель поверх переписки (host — .b24-chat): затемнение, Esc и клик по нему — onClose,
 *    список чатов слева остаётся доступным, ширину можно тянуть за левый край;
 *  - 'main' — как обычный диалог в основной колонке (host — .b24-chat__main): остальное содержимое host скрыто до destroy().
 * Шапка «Тред» + «в «Новости»», справа «Уведомления» (колокольчик), «⋯» («Выйти из треда») и ×; под ней исходное сообщение
 * (плоско: аватар, имя и время, текст; без пузыря), разделитель «5 ответов» (при 0 его нет), лента ответов (createChatFeed)
 * и composer (createChatComposer). На узком экране колонка занимает всю ширину, а вместо × — «назад».
 */
export interface ChatThreadOptions {
  /** где показать колонку: на месте правой панели, выезжающей панелью поверх переписки или в основной колонке */
  mode?: 'aside' | 'slider' | 'main';
  /** кнопка «Перейти к сообщению» справа от имени и времени исходного сообщения; без неё кнопки нет */
  onRootJump?: (root: ChatMessage) => void;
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
  /** × в шапке (в режиме 'main' его нет), «назад» на узком экране, Esc и клик по затемнению в 'slider' */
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
  /** режим показа */
  mode: 'aside' | 'slider' | 'main';
  setWhere(text: string | null): void;
  setCount(n: number): void;
  setMuted(muted: boolean): void;
  isMuted(): boolean;
  destroy(): void;
}

export function createChatThread(host: HTMLElement, options: ChatThreadOptions): ChatThreadHandle {
  const mode = options.mode ?? 'aside';
  let rootMsg = options.root;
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
  const el = h('div', { class: `b24-chat-thread-col is-mode-${mode}${options.onClose ? ' has-onclose' : ''}` }, head, rootBox, divider, feedBox, composerBox);
  let slider: HTMLElement | null = null;
  let cleanup: (() => void) | null = null;
  if (mode === 'slider') {
    const backdrop = h('div', { class: 'b24-chat-thread-slider__backdrop' });
    const grip = h('div', { class: 'b24-chat-thread-slider__grip', role: 'separator', 'aria-orientation': 'vertical', 'aria-label': t('Изменить ширину'), tabindex: '0' });
    const panel = h('div', { class: 'b24-chat-thread-slider__panel' }, grip, el);
    slider = h('div', { class: 'b24-chat-thread-slider' }, backdrop, panel);
    host.classList.add('has-thread-slider');
    host.append(slider);
    const place = () => {
      const l = host.querySelector<HTMLElement>(':scope > .b24-chat__list');
      const x = l && getComputedStyle(l).display !== 'none' ? l.getBoundingClientRect().right - host.getBoundingClientRect().left : 0;
      slider!.style.setProperty('--_left', `${Math.max(0, Math.round(x))}px`);
    };
    place();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(place) : null;
    ro?.observe(host); const list0 = host.querySelector(':scope > .b24-chat__list'); if (list0) ro?.observe(list0);
    requestAnimationFrame(() => requestAnimationFrame(() => slider?.classList.add('is-open')));
    backdrop.addEventListener('click', () => options.onClose?.());
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (document.querySelector('.b24-context-menu, .b24-overlay, .b24-popover:not([hidden])')) return;
      options.onClose?.();
    };
    document.addEventListener('keydown', onKey);
    const setW = (w: number) => { const max = Math.max(320, slider!.getBoundingClientRect().width - 40); panel.style.setProperty('--_w', `${Math.round(Math.min(max, Math.max(320, w)))}px`); };
    grip.addEventListener('pointerdown', (e) => {
      e.preventDefault(); grip.setPointerCapture(e.pointerId);
      const x0 = e.clientX, w0 = panel.getBoundingClientRect().width;
      slider!.classList.add('is-resizing');
      const move = (ev: PointerEvent) => setW(w0 + (x0 - ev.clientX));
      const up = () => { grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', up); grip.removeEventListener('pointercancel', up); slider?.classList.remove('is-resizing'); };
      grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', up);
    });
    grip.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); setW(panel.getBoundingClientRect().width + (e.key === 'ArrowLeft' ? 24 : -24)); } });
    cleanup = () => { ro?.disconnect(); document.removeEventListener('keydown', onKey); slider?.remove(); host.classList.remove('has-thread-slider'); };
  } else if (mode === 'main') {
    host.classList.add('has-thread-main');
    host.append(el);
    cleanup = () => { host.classList.remove('has-thread-main'); el.remove(); };
  } else {
    host.classList.add('has-thread');
    host.append(el);
    cleanup = () => { host.classList.remove('has-thread'); el.remove(); };
  }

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

  // исходное сообщение — плоско, как в Slack: аватар, имя и время в строку, ниже текст и вложения; без пузыря и разделителя даты
  const rootFeed = createChatFeed(rootBox, { messages: [options.root], flat: true, ...(options.feed?.formatting != null ? { formatting: options.feed.formatting } : {}) });
  const mountJump = () => {
    if (!options.onRootJump) return;
    const headEl = rootFeed.element.querySelector('.b24-chat-msg__flathead');
    if (!headEl) return;
    const jump = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--icon b24-btn--sm b24-chat-thread-col__jump', 'aria-label': t('Перейти к сообщению'), title: t('Перейти к сообщению') }, html(icon('arrowRight', { size: 16 })));
    jump.addEventListener('click', () => options.onRootJump!(rootMsg));
    headEl.append(jump);
  };
  mountJump();
  const feed = createChatFeed(feedBox, { ...options.feed, messages: options.feed?.messages ?? [] });
  const composer = options.composer ? createChatComposer(composerBox, options.composer) : null;
  composerBox.hidden = !composer;

  // число ответов берём из ленты, если count не задан: следим за заменой сообщений
  const countFromFeed = () => feed.element.querySelectorAll('.b24-chat-msg').length;
  const paintCount = () => { const n = count ?? countFromFeed(); divider.textContent = n > 0 ? `${n} ${t(plural(n, ['ответ', 'ответа', 'ответов']))}` : ''; divider.hidden = !(n > 0); };
  paintCount();
  const mo = typeof MutationObserver !== 'undefined' ? new MutationObserver(() => { if (count == null) paintCount(); }) : null;
  mo?.observe(feed.element, { childList: true, subtree: true });

  return {
    element: el,
    feed,
    composer,
    mode,
    setRoot(m) { rootMsg = m; rootFeed.setMessages([m]); mountJump(); },
    setWhere(text) { whereEl.textContent = text ?? ''; whereEl.hidden = !text; },
    setCount(n) { count = n; paintCount(); },
    setMuted(v) { muted = v; paintBell(); },
    isMuted: () => muted,
    destroy() { mo?.disconnect(); composer?.destroy(); cleanup?.(); el.remove(); },
  };
}
