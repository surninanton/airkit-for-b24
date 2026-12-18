import { icon, type IconName } from '../icons';
import { h, html } from './dom';
import { t } from './i18n';
import { openContextMenu, contextMenu } from './context-menu';
import { renderMarkup } from './chat-markup';
import { sendDayLabel, sendWhen } from './send-time';
import { startOfDay } from './date';

/* ── Список запланированных сообщений ───────────────────────── */
export interface ChatScheduledItem {
  id: string;
  text?: string;
  /** время отправки, unix ms */
  at: number;
  /** без звука (значок 🔕) */
  silent?: boolean;
  attachments?: Array<{ name: string; kind?: 'photo' | 'video' | 'voice' | 'file' | string }>;
}
export interface ChatScheduledListOptions {
  items?: ChatScheduledItem[];
  /** «Изменить текст» */
  onEdit?: (id: string) => void;
  /** «Удалить» (подтверждение — на вашей стороне) */
  onDelete?: (id: string) => void;
  /** «Отправить сейчас» */
  onSendNow?: (id: string) => void;
  /** «Изменить время» (окно — B24UI.pickSendTime) */
  onReschedule?: (id: string) => void;
  /** разметка текста как в ленте (по умолчанию да); false — обычный текст */
  formatting?: boolean;
  /** текст пустого списка */
  emptyText?: string;
}
export interface ChatScheduledListHandle {
  element: HTMLElement;
  setItems(items: ChatScheduledItem[]): void;
  /** обновить одну запись (например, новое время после «Изменить время») */
  update(id: string, patch: Partial<ChatScheduledItem>): void;
  destroy(): void;
}

const kindIcon = (k?: string): IconName => (k === 'photo' ? 'image' : k === 'video' ? 'video' : k === 'voice' ? 'mic' : 'file');

export function createChatScheduledList(host: HTMLElement, options: ChatScheduledListOptions = {}): ChatScheduledListHandle {
  let items = [...(options.items ?? [])];
  const root = h('div', { class: 'b24-chat-scheduled', role: 'list', 'aria-label': t('Запланированные сообщения') });
  host.append(root);
  const menuFor = (it: ChatScheduledItem) => [
    ...(options.onSendNow ? [{ label: t('Отправить сейчас'), icon: 'send' as IconName, onClick: () => options.onSendNow!(it.id) }] : []),
    ...(options.onReschedule ? [{ label: t('Изменить время'), icon: 'clock' as IconName, onClick: () => options.onReschedule!(it.id) }] : []),
    ...(options.onEdit ? [{ label: t('Изменить текст'), icon: 'edit' as IconName, onClick: () => options.onEdit!(it.id) }] : []),
    ...(options.onDelete ? [{ separator: true }, { label: t('Удалить'), icon: 'trash' as IconName, danger: true, onClick: () => options.onDelete!(it.id) }] : []),
  ];
  const render = () => {
    if (!items.length) { root.replaceChildren(h('div', { class: 'b24-chat-scheduled__empty' }, options.emptyText ?? t('Запланированных сообщений нет'))); return; }
    const now = new Date();
    const sorted = [...items].sort((a, b) => a.at - b.at);
    const out: HTMLElement[] = [];
    let day = -1;
    for (const it of sorted) {
      const d = new Date(it.at);
      const dn = startOfDay(d).getTime();
      if (dn !== day) { day = dn; out.push(h('div', { class: 'b24-chat-scheduled__day', role: 'presentation' }, sendDayLabel(d, now))); }
      const more = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--icon b24-btn--sm b24-chat-scheduled__more', 'aria-haspopup': 'menu', 'aria-label': t('Действия'), title: t('Действия') }, html(icon('more', { size: 18 })));
      more.addEventListener('click', () => { const r = more.getBoundingClientRect(); openContextMenu(r.right - 4, r.bottom + 4, menuFor(it)); });
      const body = h('div', { class: 'b24-chat-scheduled__text' });
      if (it.text) body.append(options.formatting === false ? it.text : renderMarkup(it.text));
      const chips = it.attachments?.length ? h('div', { class: 'b24-chat-scheduled__atts' }, ...it.attachments.map((a) => h('span', { class: 'b24-chat-scheduled__att' }, html(icon(kindIcon(a.kind), { size: 14 })), h('span', {}, a.name)))) : null;
      const head = h('div', { class: 'b24-chat-scheduled__head' },
        h('span', { class: 'b24-chat-scheduled__when' }, sendWhen(it.at, now)),
        ...(it.silent ? [h('span', { class: 'b24-chat-scheduled__silent', title: t('Без звука'), role: 'img', 'aria-label': t('Без звука') }, html(icon('bellOff', { size: 14 })))] : []),
        more);
      const row = h('div', { class: 'b24-chat-scheduled__item', role: 'listitem', 'data-id': it.id }, head, ...(it.text ? [body] : []), ...(chips ? [chips] : []));
      out.push(row);
    }
    root.replaceChildren(...out);
  };
  render();
  const cm = contextMenu(root, (_e, target) => { const id = target.closest<HTMLElement>('[data-id]')?.dataset.id; const it = items.find((x) => x.id === id); return it ? menuFor(it) : null; }, { selector: '[data-id]' });
  return {
    element: root,
    setItems(list) { items = [...list]; render(); },
    update(id, patch) { items = items.map((x) => (x.id === id ? { ...x, ...patch } : x)); render(); },
    destroy() { cm.destroy(); root.remove(); },
  };
}
