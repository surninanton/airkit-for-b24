import { icon } from '../icons';
import { h, html } from './dom';
import { t } from './i18n';
import { openContextMenu, type ContextMenuItem } from './context-menu';
import {
  createChatFeed, createChatComposer,
  type ChatMessage, type ChatAttachment, type ChatReplyRef, type ChatFeedOptions, type ChatFeedHandle, type ChatComposerOptions, type ChatComposerHandle, type ChatSendContext,
} from './chat';
import { pickSendTime, sendDayLabel } from './send-time';

/* ── Режим «Отложенная отправка» ───────────────────────────────
 * Заменяет переписку в основной колонке (host — .b24-chat__main, остальное содержимое скрыто до destroy()):
 * шапка «назад» + заголовок, лента запланированных сообщений (пузыри справа, время — время отправки, разделители «Отправка завтра»),
 * поле ввода: Enter / «Отправить» → окно выбора времени → onSend(text, { …ctx, scheduleAt, silent }).
 */
export interface ChatScheduledViewItem {
  id: string;
  text?: string;
  /** время отправки, unix ms */
  at: number;
  silent?: boolean;
  attachments?: ChatAttachment[];
  replyTo?: ChatReplyRef;
}
export interface ChatScheduledViewOptions {
  items?: ChatScheduledViewItem[];
  /** заголовок шапки (по умолчанию «Отложенная отправка») */
  title?: string;
  /** «назад» в шапке (вернуть переписку: destroy()) */
  onBack?: () => void;
  /** пункты меню «⋯» в шапке; без них кнопки нет */
  headerActions?: ContextMenuItem[];
  onSendNow?: (id: string) => void;
  /** «Изменить время» (окно — pickSendTime, затем update) */
  onReschedule?: (id: string) => void;
  /** «Изменить» — правка текста прямо в поле ввода; без onEditSave пункта нет */
  onEditSave?: (id: string, text: string) => void | boolean | Promise<void | boolean>;
  onDelete?: (id: string) => void;
  /** отправка нового: время уже выбрано (ctx.scheduleAt, ctx.silent); false или исключение — текст остаётся */
  onSend: (text: string, ctx: ChatSendContext & { scheduleAt: number }) => void | boolean | Promise<void | boolean>;
  /** опции поля ввода (вложения, эмодзи, упоминания, черновик); голосовое и стикеры отключены */
  composer?: Omit<ChatComposerOptions, 'onSend'>;
  /** опции ленты (formatting и др.) */
  feed?: Omit<ChatFeedOptions, 'messages' | 'messageMenu' | 'actions' | 'dayLabel' | 'decorate'>;
  /** пусто (по умолчанию «Нет запланированных сообщений. Напишите — и выберите, когда отправить») */
  emptyText?: string;
}
export interface ChatScheduledViewHandle {
  element: HTMLElement;
  feed: ChatFeedHandle;
  composer: ChatComposerHandle;
  setItems(list: ChatScheduledViewItem[]): void;
  add(item: ChatScheduledViewItem): void;
  update(id: string, patch: Partial<ChatScheduledViewItem>): void;
  remove(id: string): void;
  destroy(): void;
}

export function createChatScheduledView(host: HTMLElement, options: ChatScheduledViewOptions): ChatScheduledViewHandle {
  let items = [...(options.items ?? [])];
  const back = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--icon b24-chat-sched__back', 'aria-label': t('Назад'), title: t('Назад') }, html(icon('arrowLeft', { size: 20 })));
  const more = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--icon b24-chat-sched__more', 'aria-haspopup': 'menu', 'aria-label': t('Ещё'), title: t('Ещё') }, html(icon('more', { size: 20 })));
  const head = h('div', { class: 'b24-chat-sched__head' }, back, h('span', { class: 'b24-chat-sched__title' }, options.title ?? t('Отложенная отправка')), ...(options.headerActions?.length ? [more] : []));
  const feedBox = h('div', { class: 'b24-chat-sched__feed' });
  const composerBox = h('div', { class: 'b24-chat-sched__composer' });
  const el = h('div', { class: 'b24-chat-sched' }, head, feedBox, composerBox);
  host.classList.add('has-sched-main');
  host.append(el);
  back.addEventListener('click', () => options.onBack?.());
  more.addEventListener('click', () => { const r = more.getBoundingClientRect(); openContextMenu(r.right - 4, r.bottom + 4, options.headerActions ?? []); });

  const toMessages = (): ChatMessage[] => [...items].sort((a, b) => a.at - b.at).map((it) => ({
    id: it.id, dir: 'out' as const, time: new Date(it.at),
    ...(it.text ? { text: it.text } : {}), ...(it.attachments?.length ? { attachments: it.attachments } : {}), ...(it.replyTo ? { replyTo: it.replyTo } : {}),
  }));
  const find = (id: string) => items.find((x) => x.id === id);
  const actions = (m: ChatMessage) => [
    ...(options.onSendNow ? [{ id: 'now', label: t('Отправить сейчас'), icon: 'send' as const, onClick: () => options.onSendNow!(m.id) }] : []),
    ...(options.onReschedule ? [{ id: 'time', label: t('Изменить время'), icon: 'clock' as const, onClick: () => options.onReschedule!(m.id) }] : []),
    ...(options.onEditSave ? [{ id: 'edit', label: t('Изменить'), icon: 'edit' as const, onClick: () => { const it = find(m.id); if (it) composer.startEdit({ id: it.id, text: it.text ?? '' }); } }] : []),
    ...(options.onDelete ? [{ id: 'del', label: t('Удалить'), icon: 'trash' as const, danger: true, onClick: () => options.onDelete!(m.id) }] : []),
  ];
  const feed = createChatFeed(feedBox, {
    ...options.feed,
    messages: toMessages(),
    messageMenu: true,
    actions,
    emptyText: options.emptyText ?? t('Нет запланированных сообщений. Напишите — и выберите, когда отправить'),
    dayLabel: (d) => `${t('Отправка')} ${sendDayLabel(d).toLowerCase()}`,
    decorate: (m, node) => {
      if (!find(m.id)?.silent) return;
      const meta = node.querySelector('.b24-chat-msg__meta');
      if (meta) meta.prepend(h('span', { class: 'b24-chat-msg__silent', title: t('Без звука'), role: 'img', 'aria-label': t('Без звука') }, html(icon('bellOff', { size: 12 }))));
    },
  });

  // поле ввода: без голосовых и стикеров; отправка — через выбор времени
  const { voice: _v, onVoice: _ov, stickers: _st, sendMenu: _sm, ...base } = (options.composer ?? {}) as ChatComposerOptions;
  let presetSilent = false;
  const composer = createChatComposer(composerBox, {
    ...base,
    placeholder: options.composer?.placeholder ?? t('Отправить позже…'),
    onSend: async (text, ctx) => {
      if (ctx.mode === 'edit' && ctx.editId != null) return options.onEditSave?.(ctx.editId, text);
      const silent0 = presetSilent; presetSilent = false;
      const r = await pickSendTime({ silent: silent0 });
      if (!r) return false;
      return options.onSend(text, { ...ctx, scheduleAt: r.at, ...(r.silent ? { silent: true } : {}) });
    },
  });
  // ПКМ / долгое нажатие по «Отправить» — «Запланировать без звука»
  const sendBtn = composer.element.querySelector<HTMLButtonElement>('.b24-chat-composer__send');
  let pressT = 0;
  const openSendMenu = (x: number, y: number) => {
    if (!sendBtn || sendBtn.disabled || sendBtn.classList.contains('is-mic') || composer.getEditing() != null) return;
    openContextMenu(x, y, [{ label: t('Запланировать без звука'), icon: 'bellOff', onClick: () => { presetSilent = true; sendBtn.click(); } }]);
  };
  sendBtn?.addEventListener('contextmenu', (e) => { e.preventDefault(); openSendMenu(e.clientX, e.clientY); });
  sendBtn?.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; pressT = window.setTimeout(() => { pressT = 0; openSendMenu(e.clientX, e.clientY); }, 600); });
  const cancelPress = () => { if (pressT) { clearTimeout(pressT); pressT = 0; } };
  sendBtn?.addEventListener('pointerup', cancelPress); sendBtn?.addEventListener('pointercancel', cancelPress); sendBtn?.addEventListener('pointerleave', cancelPress);

  const repaint = () => feed.setMessages(toMessages());
  return {
    element: el, feed, composer,
    setItems(list) { items = [...list]; repaint(); },
    add(item) { items = [...items.filter((x) => x.id !== item.id), item]; repaint(); },
    update(id, patch) { items = items.map((x) => (x.id === id ? { ...x, ...patch } : x)); repaint(); },
    remove(id) { items = items.filter((x) => x.id !== id); repaint(); },
    destroy() { cancelPress(); composer.destroy(); feed.destroy(); host.classList.remove('has-sched-main'); el.remove(); },
  };
}
