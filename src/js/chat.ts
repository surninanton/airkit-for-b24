/**
 * Чаты: список диалогов, лента сообщений, поле ответа и каркас «список | переписка | карточка».
 * Омниканальная переписка (Telegram, VK, MAX…) и чат сотрудников — как открытые линии Битрикс24.
 *
 *   .b24-chat [data-b24-chat] (.is-dialog-open)
 *     .b24-chat__list   — createChatList
 *     .b24-chat__main   — .b24-chat__head ([data-b24-chat-back]) + createChatFeed + createChatComposer
 *     .b24-chat__aside  — карточка клиента
 * На ≤768px одна колонка: список, а после выбора диалога — переписка с кнопкой «назад»; на ≤1100px карточка скрыта.
 */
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

export type ChatDate = Date | string | number;
const toDate = (d: ChatDate) => (d instanceof Date ? d : new Date(d));
const pad = pad2;
const hm = formatClock;
const dayNum = (d: Date) => Math.round(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86400000);
const isoOf = (d: Date) => (Number.isNaN(d.getTime()) ? undefined : d.toISOString());

/** Время в списке диалогов: сегодня — «14:05», вчера — «вчера», за неделю — «пн», раньше — «12.11», в прошлом году — «12.11.25». */
export function formatChatListTime(value: ChatDate, now = new Date()): string {
  const d = toDate(value);
  if (Number.isNaN(d.getTime())) return String(value);
  const diff = dayNum(now) - dayNum(d);
  if (diff <= 0) return hm(d);
  if (diff === 1) return t('вчера');
  if (diff < 7) return d.toLocaleDateString(intlLocale(), { weekday: 'short' }).replace('.', '');
  const y = d.getFullYear() !== now.getFullYear() ? `.${String(d.getFullYear()).slice(2)}` : '';
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}${y}`;
}

/** Разделитель дат в ленте: «Сегодня», «Вчера», «16 ноября», «16 ноября 2025». */
export function formatChatDay(value: ChatDate, now = new Date()): string {
  const d = toDate(value);
  if (Number.isNaN(d.getTime())) return '';
  const rel = relativeDayKey(d, now);
  if (rel === 'today') return t('Сегодня');
  if (rel === 'yesterday') return t('Вчера');
  return formatDayMonth(d, now);
}

/** Текст с переносами строк и ссылками http(s) — без innerHTML. */
function richText(text: string): DocumentFragment {
  const frag = document.createDocumentFragment();
  const re = /https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]]/g;
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index! > last) frag.append(text.slice(last, m.index));
    frag.append(h('a', { href: m[0], target: '_blank', rel: 'noopener noreferrer' }, m[0]));
    last = m.index! + m[0].length;
  }
  if (last < text.length) frag.append(text.slice(last));
  return frag;
}

/* ── Список диалогов ─────────────────────────────────────── */

export interface ChatChannel {
  label: string;
  color?: string;
  /** значок из набора кита перед подписью бейджа (12px): 'users' — беседа, 'phone'… */
  icon?: IconName;
}
/**
 * Пункт меню строки (список диалогов, пункт рейла): по правому клику, долгому нажатию и с клавиатуры (Shift+F10 / клавиша меню).
 * children — вложенное меню («Добавить в папку →»), checked — отметка ✓, separator — разделитель.
 */
export interface ChatMenuAction<T> {
  id?: string;
  label?: string;
  icon?: IconName;
  /** цветной кружок 14 px вместо иконки: «Цвет папки → Бирюзовый» */
  swatch?: string;
  danger?: boolean;
  disabled?: boolean;
  checked?: boolean;
  separator?: boolean;
  children?: Array<ChatMenuAction<T>>;
  onClick?: (item: T) => void;
}
export function chatMenuItems<T>(actions: Array<ChatMenuAction<T>>, item: T): ContextMenuItem[] {
  return actions.map((a) => (a.separator
    ? { separator: true }
    : { label: a.label, icon: a.icon, swatch: a.swatch, danger: a.danger, disabled: a.disabled, checked: a.checked, children: a.children ? chatMenuItems(a.children, item) : undefined, onClick: a.onClick ? () => a.onClick!(item) : undefined }));
}
export interface ChatListItem {
  id: string;
  name: string;
  avatar?: string;
  /** время последнего сообщения */
  time?: ChatDate;
  /** текст последнего сообщения */
  preview?: string;
  /** подпись под именем, когда превью пустое: «Чат должности», «в сети» */
  subtitle?: string;
  /** последнее сообщение — наше: префикс «Вы:» */
  previewOut?: boolean;
  /** канал: «Telegram», { label: 'VK', color: '#0077ff' } */
  channel?: string | ChatChannel;
  /** бренд / магазин: отдельная метка рядом с бейджем канала («ПиР»), цвет — color */
  brand?: string | ChatChannel;
  unread?: number;
  /** точка у аватара */
  status?: 'online' | 'away';
  /** закреплён / приглушён — как в мессенджере */
  muted?: boolean;
  /** группа: заголовок («Покупатели», «Сотрудники») ставится перед первым диалогом группы; порядок — как в items */
  group?: string;
  /** собеседник печатает: вместо превью курсивом «печатает…»; строка — свой текст («Анна печатает…») */
  typing?: boolean | string;
  /** черновик в поле ответа: в превью «Черновик: текст» (красная метка) вместо последнего сообщения; набор «печатает…» важнее */
  draft?: string;
  /** «Избранное» (чат с собой, как Saved Messages): вместо аватара значок-закладка, строка всегда первой в списке, перед закреплёнными */
  saved?: boolean;
  /** закреплён: значок-булавка у времени; порядок («закреплённые первыми») задаёте вы в items, после последнего закреплённого — тонкий разделитель */
  pinned?: boolean;
  /**
   * Результат поиска по сообщениям: что подсветить в preview — строка (все вхождения без учёта регистра), список строк
   * или диапазоны [[с, по)] в символах preview. Строка получает до 2 строк текста, превью обрезается так, чтобы совпадение было видно.
   */
  highlight?: string | string[] | Array<[number, number]>;
  /** диалог, к которому относится найденное сообщение (id строки при поиске по сообщениям — уникален, например id сообщения) */
  dialogId?: string;
  /** найденное сообщение: после открытия диалога — feed.jumpTo(messageId) */
  messageId?: string;
  /** цветные полоски папок по левому краю строки (3 px, первые 3); в подсказке строки — «Папки: …» (title каждой) */
  stripes?: Array<{ color: string; title?: string }>;
  /** вид диалога: канал рисуется со значком-мегафоном на аватаре (поле channel — это бейдж мессенджера, поэтому вид задаётся здесь) */
  kind?: 'chat' | 'channel';
  /** строка треда (раздел «Треды»): name — чат-родитель, аватар — его аватар (нет — значок треда) */
  thread?: ChatListThread;
  /** задача: с preview / time — строка чата задачи (раздел «Задачи» в чатах: заголовок задачи, последнее сообщение, время, счётчик, «просрочена»); без них — строка списка задач: цветная метка (срочная / обычная), заголовок, исполнитель или «Должность · Взял: Имя», справа срок (просрочено — красным), прогресс «3/6», статус. Строки и группы — taskListItems(tasks) */
  task?: Omit<ChatTask, 'id'> & { id?: string };
}
/** Тред в списке: исходное сообщение жирным, где он, последний ответ, участники, @ и счётчик */
export interface ChatListThread {
  /** превью исходного сообщения — жирным, 1 строка */
  root: string;
  /** где тред: «в «Новости»», «в личном с Иваном» — мелко */
  where?: string;
  /** последний ответ: «Мария: ок, сделаю» */
  last?: string;
  /** время последнего ответа */
  lastAt?: ChatDate;
  unread?: number;
  /** вас упомянули в треде: значок @ рядом со счётчиком */
  mentioned?: boolean;
  /** участники: до 3 аватарок стопкой */
  participants?: Array<{ avatar?: string; name: string }>;
  muted?: boolean;
}
/** Раздел списка: «Чаты 2 | Треды 17» — вкладки-текст над списком с бейджем непрочитанного */
export interface ChatListSection { id: string; label: string; /** непрочитанных; 0 — бейдж скрыт */ count?: number; /** текст пустого списка в этом разделе («Задач нет»); по умолчанию — emptyText списка */ emptyText?: string }
export interface ChatListOptions {
  items: ChatListItem[];
  /** переключатель разделов над списком; содержимое раздела (items) подставляете вы в onSectionChange через setItems */
  sections?: ChatListSection[];
  /** активный раздел (по умолчанию первый) */
  section?: string;
  onSectionChange?: (id: string) => void;
  value?: string | null;
  onSelect?: (id: string, item: ChatListItem) => void;
  emptyText?: string;
  label?: string;
  /** меню строки: правый клик, долгое нажатие, Shift+F10 / клавиша меню; вернуть [] или null — без меню */
  itemActions?: (item: ChatListItem) => Array<ChatMenuAction<ChatListItem>> | null | undefined;
  /** сворачиваемые группы (item.group): заголовок — кнопка со стрелкой и числом строк. Группы задач (строки с task) сворачиваются всегда, остальные — при collapsible: true; collapsed — свёрнутые сейчас (по умолчанию ['Выполненные']) */
  groups?: { collapsible?: boolean; collapsed?: string[]; onToggle?: (group: string, collapsed: boolean) => void };
}
export interface ChatListHandle {
  element: HTMLElement;
  setItems(items: ChatListItem[]): void;
  /** изменить один диалог (новое сообщение, прочитан) — без перерисовки списка */
  update(id: string, patch: Partial<ChatListItem>): void;
  setActive(id: string | null): void;
  getActive(): string | null;
  /** счётчик непрочитанного в разделе; 0 — бейдж скрыт */
  setSectionCount(id: string, n: number): void;
  /** переключить раздел (onSectionChange не вызывается) */
  setSection(id: string): void;
  getSection(): string | null;
  /** заменить набор разделов */
  setSections(sections: ChatListSection[]): void;
  /** свой текст пустого списка (важнее emptyText раздела и списка); null — вернуть обычный */
  setEmptyText(text: string | null): void;
  /** свернуть / развернуть группу (groups.collapsible) */
  setGroupCollapsed(group: string, collapsed: boolean): void;
  /** top — место между разделами и списком (фильтр-чипы задач, createTaskListBar) */
  slots: { top: HTMLElement };
  destroy(): void;
}

/** Превью с подсветкой найденного: <mark class="b24-chat-list__mark">; начало обрезается, чтобы первое совпадение было видно. */
function highlightNodes(text: string, hl: NonNullable<ChatListItem['highlight']>): Array<string | HTMLElement> {
  let ranges: Array<[number, number]> = [];
  if (typeof hl === 'string' || (Array.isArray(hl) && typeof hl[0] === 'string')) {
    const low = text.toLowerCase();
    for (const q of (typeof hl === 'string' ? [hl] : (hl as string[]))) {
      const needle = q.toLowerCase();
      if (!needle) continue;
      for (let i = low.indexOf(needle); i >= 0; i = low.indexOf(needle, i + needle.length)) ranges.push([i, i + needle.length]);
    }
  } else ranges = (hl as Array<[number, number]>).map(([a, b]) => [Math.max(0, a), Math.min(text.length, b)] as [number, number]).filter(([a, b]) => b > a);
  ranges.sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [];
  for (const r of ranges) {
    const last = merged[merged.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]); else merged.push([r[0], r[1]]);
  }
  if (!merged.length) return [text];
  const cut = merged[0][0] > 32 ? merged[0][0] - 24 : 0;
  const out: Array<string | HTMLElement> = [];
  if (cut) out.push('…');
  let pos = cut;
  for (const [a, b] of merged) {
    if (b <= cut) continue;
    const from = Math.max(a, cut);
    if (from > pos) out.push(text.slice(pos, from));
    out.push(h('mark', { class: 'b24-chat-list__mark' }, text.slice(from, b)));
    pos = b;
  }
  if (pos < text.length) out.push(text.slice(pos));
  return out;
}

/** Бейдж канала: «Telegram» — фирменным цветом, если известен. */
const CHANNEL_COLORS: Record<string, string> = { telegram: '#2aabee', tg: '#2aabee', vk: '#0077ff', 'вконтакте': '#0077ff', max: '#7b4dff', whatsapp: '#25d366', avito: '#00aaff', email: '#828b95', 'сайт': '#2fc6f6' };
function channelBadge(ch: string | ChatChannel): HTMLElement {
  const c = typeof ch === 'string' ? { label: ch } : ch;
  const color = c.color ?? CHANNEL_COLORS[c.label.toLowerCase()];
  const el = h('span', { class: 'b24-chat-channel' }, c.icon ? html(icon(c.icon, { size: 12 })) : '', c.label);
  if (color) el.style.setProperty('--_c', color);
  return el;
}

export function createChatList(host: HTMLElement, options: ChatListOptions): ChatListHandle {
  let items = options.items;
  let active = options.value ?? null;
  const root = h('div', { class: 'b24-chat-list', role: 'listbox', 'aria-label': options.label ?? t('Диалоги') });
  /* разделы: «Чаты 2 | Треды 17» */
  let sections = (options.sections ?? []).map((x) => ({ ...x }));
  let section: string | null = options.section ?? sections[0]?.id ?? null;
  const secBar = h('div', { class: 'b24-chat-sections', role: 'tablist', 'aria-label': t('Разделы списка'), hidden: '' });
  const paintSections = () => {
    secBar.hidden = !sections.length;
    if (section == null || !sections.some((x) => x.id === section)) section = sections[0]?.id ?? null;
    secBar.replaceChildren(...sections.map((x) => {
      const on = x.id === section;
      const n = x.count ?? 0;
      const b = h('button', { type: 'button', role: 'tab', class: `b24-chat-sections__tab${on ? ' is-active' : ''}`, 'data-section': x.id, 'aria-selected': String(on), tabindex: on ? '0' : '-1' },
        h('span', {}, x.label), ...(n > 0 ? [h('span', { class: 'b24-counter b24-chat-sections__count', 'aria-label': t('непрочитанных: {n}', { n }) }, formatCount99(n))] : []));
      b.addEventListener('click', () => { if (x.id === section) return; section = x.id; paintSections(); options.onSectionChange?.(x.id); if (!items.length) render(); });
      return b;
    }));
  };
  secBar.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = sections.findIndex((x) => x.id === section);
    const n = sections[(i + (e.key === 'ArrowRight' ? 1 : -1) + sections.length) % sections.length];
    if (!n) return;
    e.preventDefault();
    section = n.id; paintSections(); options.onSectionChange?.(n.id); if (!items.length) render();
    secBar.querySelector<HTMLElement>('[aria-selected=true]')?.focus();
  });
  paintSections();
  const topSlot = h('div', { class: 'b24-chat-list__top-slot' });
  host.append(secBar, topSlot, root);
  const rows = new Map<string, HTMLElement>();
  let emptyText: string | null = null;
  /* группы задач (строки с task) сворачиваются всегда, остальные — при groups.collapsible; «Выполненные» по умолчанию свёрнута */
  const collapsed = new Set(options.groups?.collapsed ?? [t('Выполненные')]);
  const canCollapse = (g: string, seq: ChatListItem[]) => !!options.groups?.collapsible || seq.some((x) => x.group === g && !!x.task);

  /** строка треда: исходное сообщение, где он, последний ответ, участники стопкой, @ и счётчик */
  const fillThread = (row: HTMLElement, it: ChatListItem, th: ChatListThread) => {
    const unread = th.unread ?? it.unread ?? 0;
    row.className = `b24-chat-list__item is-thread${it.id === active ? ' is-active' : ''}${unread ? ' is-unread' : ''}${th.muted || it.muted ? ' is-muted' : ''}`;
    row.setAttribute('aria-selected', String(it.id === active));
    row.classList.remove('has-stripes');
    row.removeAttribute('title');
    const av = it.avatar || it.name
      ? html(avatarHtml(it.name, it.avatar, 'lg')).firstElementChild!
      : h('span', { class: 'b24-avatar b24-avatar--lg b24-chat-list__threadico', 'aria-hidden': 'true' }, html(icon('thread', { size: 22 })));
    const badge = h('span', { class: 'b24-chat-list__threadico-badge', 'aria-hidden': 'true' }, html(icon('thread', { size: 11 })));
    const avWrap = h('span', { class: 'b24-chat-list__avwrap' }, av, badge);
    const top = h('span', { class: 'b24-chat-list__top' }, h('span', { class: 'b24-chat-list__name b24-chat-list__root' }, th.root), th.lastAt != null ? h('span', { class: 'b24-chat-list__time' }, formatChatListTime(th.lastAt)) : '');
    const where = th.where ? h('span', { class: 'b24-chat-list__where' }, th.where) : '';
    const bottom = h('span', { class: 'b24-chat-list__bottom' }, h('span', { class: 'b24-chat-list__preview' }, th.last ?? ''));
    const people = (th.participants ?? []).slice(0, 3);
    if (people.length) bottom.append(h('span', { class: 'b24-chat-list__people', 'aria-hidden': 'true' }, ...people.map((p) => html(avatarHtml(p.name, p.avatar, 'xs', { title: p.name })).firstElementChild!)));
    if (th.mentioned) bottom.append(h('span', { class: 'b24-chat-list__mention', title: t('Вас упомянули'), 'aria-label': t('Вас упомянули') }, '@'));
    if (unread) bottom.append(h('span', { class: 'b24-counter' }, formatCount99(unread)));
    row.replaceChildren(avWrap, h('span', { class: 'b24-chat-list__body' }, top, ...(where ? [where] : []), bottom));
    row.setAttribute('aria-label', [th.root, th.where, th.last, unread ? t('непрочитанных: {n}', { n: unread }) : '', th.mentioned ? t('Вас упомянули') : ''].filter(Boolean).join('. '));
  };
  const fill = (row: HTMLElement, it: ChatListItem) => {
    if (it.thread) { fillThread(row, it, it.thread); return; }
    if (it.task) {
      const asChat = it.preview != null || it.time != null || !!it.typing || !!it.draft;
      fillTaskRow(row, it.task, { active: it.id === active, unread: it.unread, chat: asChat ? { time: it.time != null ? formatChatListTime(it.time) : undefined, preview: it.preview, previewOut: it.previewOut, typing: it.typing, draft: it.draft, muted: it.muted } : null });
      row.hidden = !!it.group && collapsed.has(it.group); return; }
    row.hidden = !!it.group && collapsed.has(it.group) && !!options.groups?.collapsible;
    row.className = `b24-chat-list__item${it.kind === 'channel' ? ' is-channel' : ''}${it.saved ? ' is-saved' : ''}${it.id === active ? ' is-active' : ''}${it.unread ? ' is-unread' : ''}${it.muted ? ' is-muted' : ''}${it.highlight && it.preview ? ' is-found' : ''}${it.pinned ? ' is-pinned' : ''}`;
    row.setAttribute('aria-selected', String(it.id === active));
    const av0 = it.saved
      ? h('span', { class: 'b24-avatar b24-avatar--lg b24-chat-list__saved', 'aria-hidden': 'true' }, html(icon('bookmark', { size: 22 })))
      : html(avatarHtml(it.name, it.avatar, 'lg', { status: it.status })).firstElementChild!;
    const av = it.kind === 'channel' && !it.saved
      ? h('span', { class: 'b24-chat-list__avwrap' }, av0, h('span', { class: 'b24-chat-list__threadico-badge b24-chat-list__channelbadge', 'aria-hidden': 'true', title: t('Канал') }, html(icon('megaphone', { size: 11 }))))
      : av0;
    const top = h('span', { class: 'b24-chat-list__top' }, h('span', { class: 'b24-chat-list__name' }, it.name), it.time != null ? h('span', { class: 'b24-chat-list__time' }, formatChatListTime(it.time)) : '', it.pinned ? h('span', { class: 'b24-chat-list__pin', title: t('Закреплён') }, html(icon('pin', { size: 12 }))) : '');
    const preview = it.typing
      ? h('span', { class: 'b24-chat-list__preview b24-chat-list__typing' }, typeof it.typing === 'string' ? it.typing : t('печатает…'))
      : it.draft
      ? h('span', { class: 'b24-chat-list__preview b24-chat-list__draftline' }, h('span', { class: 'b24-chat-list__draft' }, `${t('Черновик')}: `), it.draft.replace(/\s+/g, ' '))
      : it.preview || !it.subtitle
      ? h('span', { class: 'b24-chat-list__preview' }, it.previewOut ? h('span', { class: 'b24-chat-list__you' }, `${t('Вы')}: `) : '', ...(it.highlight && it.preview ? highlightNodes(it.preview, it.highlight) : [it.preview ?? '']))
      : h('span', { class: 'b24-chat-list__preview b24-chat-list__subtitle' }, it.subtitle);
    const bottom = h('span', { class: 'b24-chat-list__bottom' }, preview);
    if (it.channel) bottom.append(channelBadge(it.channel));
    if (it.brand) { const bb = channelBadge(it.brand); bb.classList.add('b24-chat-channel--brand'); bottom.append(bb); }
    if (it.unread) bottom.append(h('span', { class: 'b24-counter' }, formatCount99(it.unread)));
    const stripes = it.stripes?.length ? h('span', { class: 'b24-chat-list__stripes', 'aria-hidden': 'true' }, ...it.stripes.slice(0, 3).map((x) => { const b = h('span', {}); b.style.background = x.color; return b; })) : null;
    row.classList.toggle('has-stripes', !!stripes);
    const folders = (it.stripes ?? []).map((x) => x.title).filter(Boolean);
    if (folders.length) row.title = `${t('Папки')}: ${folders.join(', ')}`; else row.removeAttribute('title');
    row.replaceChildren(...(stripes ? [stripes] : []), av, h('span', { class: 'b24-chat-list__body' }, top, bottom));
    row.setAttribute('aria-label', `${it.name}${it.unread ? `, ${t('непрочитанных: {n}', { n: it.unread })}` : ''}${it.typing ? `. ${typeof it.typing === 'string' ? it.typing : t('печатает…')}` : it.preview ? `. ${it.preview}` : it.subtitle ? `. ${it.subtitle}` : ''}`);
  };

  // тонкий разделитель после последнего закреплённого (если за ним идёт незакреплённый из той же группы)
  const ordered = () => (items.some((x) => x.saved) ? [...items.filter((x) => x.saved), ...items.filter((x) => !x.saved)] : items);
  const markPins = () => {
    const seq = ordered();
    seq.forEach((it, i) => {
      const next = seq[i + 1];
      rows.get(it.id)?.classList.toggle('is-pin-last', !!it.pinned && !!next && !next.pinned && next.group === it.group);
    });
  };
  const render = () => {
    rows.clear();
    if (!items.length) {
      root.replaceChildren(h('div', { class: 'b24-chat-list__empty' }, emptyText ?? sections.find((x) => x.id === section)?.emptyText ?? options.emptyText ?? t('Диалогов нет')));
      return;
    }
    const out: HTMLElement[] = [];
    let group: string | undefined;
    const seq = ordered();
    for (const it of seq) {
      if (it.group && it.group !== group) {
        if (canCollapse(it.group, seq)) {
          const g = it.group;
          const n = seq.filter((x) => x.group === g).length;
          const shut = collapsed.has(g);
          const head = h('button', { type: 'button', class: `b24-chat-list__group b24-chat-list__group--toggle${shut ? ' is-collapsed' : ''}`, 'aria-expanded': String(!shut), 'data-group': g },
            html(icon('chevronDown', { size: 14 })), h('span', {}, g), h('span', { class: 'b24-chat-list__groupcount' }, String(n)));
          head.addEventListener('click', () => { handle.setGroupCollapsed(g, !collapsed.has(g)); options.groups?.onToggle?.(g, collapsed.has(g)); });
          out.push(head);
        } else out.push(h('div', { class: 'b24-chat-list__group', role: 'presentation' }, it.group));
      }
      group = it.group;
      const row = h('button', { type: 'button', role: 'option', 'data-id': it.id, tabindex: '-1' });
      fill(row, it);
      if (it.group && collapsed.has(it.group) && canCollapse(it.group, seq)) row.hidden = true;
      rows.set(it.id, row);
      out.push(row);
    }
    root.replaceChildren(...out);
    markPins();
    const focusable = rows.get(active ?? '') ?? root.firstElementChild;
    if (focusable instanceof HTMLElement) focusable.tabIndex = 0;
  };

  const select = (id: string) => {
    const it = items.find((x) => x.id === id);
    if (!it) return;
    handle.setActive(id);
    options.onSelect?.(id, it);
  };

  root.addEventListener('click', (e) => {
    const row = (e.target as HTMLElement).closest<HTMLElement>('.b24-chat-list__item');
    if (row) select(row.dataset.id!);
  });
  root.addEventListener('keydown', (e) => {
    const list = Array.from(rows.values()).filter((r) => !r.hidden);
    const i = list.indexOf(document.activeElement as HTMLElement);
    if (i < 0) return;
    let next = -1;
    if (e.key === 'ArrowDown') next = Math.min(list.length - 1, i + 1);
    else if (e.key === 'ArrowUp') next = Math.max(0, i - 1);
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = list.length - 1;
    if (next < 0) return;
    e.preventDefault();
    list.forEach((r) => { r.tabIndex = -1; });
    list[next].tabIndex = 0;
    list[next].focus();
  });

  render();
  const menu = options.itemActions
    ? contextMenu(root, (_e, el) => {
      const it = items.find((x) => x.id === el.dataset.id);
      const acts = it && options.itemActions!(it);
      return acts?.length ? chatMenuItems(acts, it!) : null;
    }, { selector: '.b24-chat-list__item' })
    : null;
  const handle: ChatListHandle = {
    element: root,
    setItems(next) { items = next; render(); },
    update(id, patch) {
      const i = items.findIndex((x) => x.id === id);
      if (i < 0) return;
      items = items.map((x, j) => (j === i ? { ...x, ...patch } : x));
      const row = rows.get(id);
      if (row) fill(row, items[i]);
      markPins();
    },
    setActive(id) {
      active = id;
      rows.forEach((row, key) => {
        row.classList.toggle('is-active', key === id);
        row.setAttribute('aria-selected', String(key === id));
        row.tabIndex = key === id ? 0 : -1;
      });
    },
    getActive: () => active,
    setSectionCount(id, n) { const x = sections.find((y) => y.id === id); if (x) { x.count = n; paintSections(); } },
    setSection(id) { if (sections.some((x) => x.id === id)) { section = id; paintSections(); } },
    getSection: () => section,
    setSections(next) { sections = next.map((x) => ({ ...x })); paintSections(); },
    setGroupCollapsed(g, shut) {
      if (shut) collapsed.add(g); else collapsed.delete(g);
      root.querySelectorAll<HTMLElement>('.b24-chat-list__group--toggle').forEach((b) => { if (b.dataset.group === g) { b.classList.toggle('is-collapsed', shut); b.setAttribute('aria-expanded', String(!shut)); } });
      if (!canCollapse(g, items)) return;
      items.forEach((it) => { if (it.group === g) { const r = rows.get(it.id); if (r) r.hidden = shut; } });
    },
    setEmptyText(text) { emptyText = text; if (!items.length) render(); },
    slots: { top: topSlot },
    destroy() { menu?.destroy(); secBar.remove(); topSlot.remove(); root.remove(); },
  };
  return handle;
}

/* ── Лента сообщений ─────────────────────────────────────── */

export type ChatAttachment =
  | { type: 'photo'; url: string; thumb?: string; name?: string; width?: number; height?: number }
  | { type: 'file'; url: string; name: string; size?: number }
  | { type: 'voice'; url: string; duration?: number }
  /** стикер: PNG или анимированный WebP; сообщение только со стикером рисуется без пузыря (150 px, время плашкой поверх угла); без url — подпись label */
  | { type: 'sticker'; url?: string; label?: string }
  /** video: src — видео-файл (mp4): превью poster с ▶ и длительностью, по клику нативный <video controls> в пузыре (пропорции по width/height, максимум как у фото), кнопка «развернуть» — лайтбокс вместе с фото; processing — плашка «Видео обрабатывается…» без плеера.
   *  player — адрес встроенного плеера (iframe, VK video_ext.php): превью с ▶, по клику плеер в пузыре 16:9; без src и player — превью-ссылка на url; без всего — неактивная плашка */
  | { type: 'video'; src?: string; poster?: string; width?: number; height?: number; size?: number; processing?: boolean; player?: string; url?: string; thumb?: string; name?: string; duration?: number }
  | { type: 'geo'; lat: number; lng: number; label?: string; url?: string }
  /** опрос: до голоса — варианты (радио / флажки), после голоса или завершения — полосы с процентами; действия — колбэки ленты onPollVote / onPollUnvote / onPollClose / onPollRemind / onPollVoters */
  | ({ type: 'poll' } & ChatPoll)
  /** задача: плашка во всю ширину пузыря (срочная — красная, обычная — голубая): заголовок, исполнитель или должность и «Взял», срок, статус, прогресс; клик — onTaskOpen. Обновление — feed.update(id, { attachments }) */
  | ({ type: 'task' } & ChatTask);

export interface ChatPollOption {
  text: string;
  /** сколько человек выбрали */
  count?: number;
  /** вы выбрали этот вариант («✓») */
  mine?: boolean;
  /** кто выбрал (не для анонимного опроса): клик по варианту → onPollVoters, подсказка с именами */
  voters?: Array<{ id: string | number; name: string }>;
}
export interface ChatPoll {
  question: string;
  options: ChatPollOption[];
  /** можно выбрать несколько вариантов (флажки и кнопка «Голосовать») */
  multi?: boolean;
  /** анонимный: без списка голосовавших, бейдж «Анонимный опрос» */
  anon?: boolean;
  /** вы проголосовали */
  voted?: boolean;
  /** проголосовало человек (знаменатель процентов; по умолчанию — сумма count) */
  votersCount?: number;
  /** всего участников: «проголосовали N из M» */
  membersCount?: number;
  /** опрос завершён */
  closed?: boolean;
  /** срок: «до 18:00» */
  closesAt?: ChatDate;
  /** кнопка «Отменить голос» (после голоса, пока опрос открыт) */
  canUnvote?: boolean;
  /** кнопка «Завершить» */
  canClose?: boolean;
  /** показать результаты до голоса (для тех, кто завершает опрос): полосы и цифры, а кнопка «К голосованию» открывает варианты; после голоса и в завершённом опросе результаты и так видны */
  showResults?: boolean;
  /** кнопка «Напомнить (N)»; N — notVoted */
  canRemind?: boolean;
  /** сколько ещё не проголосовало: число в «Напомнить (N)» */
  notVoted?: number;
}

export interface ChatReaction {
  emoji: string;
  count: number;
  /** вы уже поставили эту реакцию */
  mine?: boolean;
  /** кто поставил — в подсказке чипа */
  users?: string[];
  /**
   * кто поставил, аватарами вместо числа в чипе: до 3 кружков с наложением (строка — имя, инициалы; { name, src } — с картинкой). При count > 3 — число.
   * Без avatars при reactionsInBubble аватары строятся по users (инициалы); без reactionsInBubble — число, как раньше.
   */
  avatars?: Array<string | { name: string; src?: string }>;
}
/** Ссылка на сообщение, на которое отвечают: quote: true — цитата фрагмента (значок кавычек); attachment — вместо текста подпись «Фото», «Файл»… */
export interface ChatReplyRef {
  id: string;
  author?: string;
  text?: string;
  attachment?: 'photo' | 'file' | 'voice' | 'video' | 'geo' | 'sticker' | 'poll' | 'task' | (string & {});
  quote?: boolean;
}
export interface ChatMessageAction {
  id: string;
  label: string;
  icon?: IconName;
  danger?: boolean;
  onClick: (message: ChatMessage) => void;
}
/** Сводка треда под сообщением: «[аватарки] 5 ответов · 2 новых · 14:32» */
export interface ChatMessageThread {
  /** число ответов; 0 — ничего не рисуется */
  count: number;
  /** новых (непрочитанных) ответов */
  unread?: number;
  /** время последнего ответа */
  lastAt?: ChatDate;
  /** участники: до 3 аватарок стопкой */
  participants?: Array<{ avatar?: string; name: string }>;
}
export interface ChatMessage {
  id: string;
  /** сводка треда под пузырём; клик — onOpenThread(message); обновить без перерисовки — feed.setThread(id, thread | null) */
  thread?: ChatMessageThread;
  /** для dir: 'note': false — заметка коллеги: слева, с аватаром и именем (по умолчанию — ваша, справа) */
  mine?: boolean;
  /** in — входящее, out — наше, system — служебная строка по центру («Диалог закрыт»), note — заметка для сотрудников (жёлтая, с замком) */
  dir: 'in' | 'out' | 'system' | 'note';
  /** для dir: 'system': тон — info | warning | danger рисуют плашку с фоном и цветной полосой слева (текст слева, переносы строк сохраняются, до 560px); без тона — серая строка по центру */
  tone?: 'info' | 'warning' | 'danger';
  /** для dir: 'system': ссылка «Перейти к сообщению» справа от текста — id сообщения; клик → feed.jumpTo(jump) (с onLoadAround, если его нет в ленте) и подсветка */
  jump?: string;
  /** подпись ссылки jump (по умолчанию «Перейти к сообщению») */
  jumpLabel?: string;
  /** часть text (первое вхождение, например цитата «…»), которая становится ссылкой-переходом вместо отдельной ссылки справа; не найдена — ссылка справа как обычно */
  jumpText?: string;
  /** для dir: 'system': своё действие справа от текста вместо jump */
  action?: { label: string; onClick: () => void };
  text?: string;
  time: ChatDate;
  /** подпись над пузырём: имя сотрудника в исходящих, участника — в групповом чате */
  author?: string;
  avatar?: string;
  status?: 'sending' | 'sent' | 'delivered' | 'read' | 'failed';
  /** причина «не доставлено» */
  error?: string;
  attachments?: ChatAttachment[];
  /** реакции под пузырём: чипы «👍 3» */
  reactions?: ChatReaction[];
  /** это ответ на сообщение: блок цитаты над текстом (полоска, автор, 1–2 строки), клик ведёт к исходному (см. onReplyClick) */
  replyTo?: ChatReplyRef;
  /** пересланное: серая строка «Переслано от X» над текстом */
  forwarded?: { from: string };
  /** удалено: серый курсив «Сообщение удалено» вместо текста и вложений, без меню, реакций и ответа */
  deleted?: boolean;
  /** сообщение изменено: серая подпись «изменено» в meta; дата/время правки — в подсказке */
  edited?: boolean | ChatDate;
  /** важное сообщение: подложка пузыря цветом (blue | green | yellow | coral или CSS-цвет), пометка «Важное» сверху; acked — строка «Подтвердили N из M» (клик → onImportantReaders) */
  important?: ChatImportant;
  /** false — «Изменить» из onEdit для этого сообщения не показывается (чужое, старше срока правки); по умолчанию — у своих (out и своя заметка) с текстом */
  editable?: boolean;
}
export type ChatAroundResult =
  | ChatMessage[]
  | { messages: ChatMessage[]; hasMore?: boolean; hasNewer?: boolean }
  | { before?: ChatMessage[]; message: ChatMessage; after?: ChatMessage[]; hasMore?: boolean; hasNewer?: boolean };
export interface ChatSelectAction {
  id: string;
  label: string;
  icon?: IconName;
  danger?: boolean;
  /** выбранные сообщения в порядке ленты; false — оставить режим выбора открытым */
  onClick: (messages: ChatMessage[]) => void | boolean | Promise<void | boolean>;
}
export interface ChatPinnedMessage {
  id: string; author?: string; text?: string; canUnpin?: boolean;
  /** цвет метки закрепа (CSS-цвет): полоса сверху, значок 📌 и мягкая окантовка пузыря закреплённого сообщения (scope 'me' — пунктиром) */
  color?: string;
  /** название цвета («Красный») — подсказка и фильтры во вкладке «Закреплённые» */
  colorName?: string;
  /** закреплено для себя или для всех */
  scope?: 'me' | 'all';
}
export interface ChatFeedBackground {
  /** картинка фона (url): cover, по центру */
  image?: string;
  /** CSS-фон: цвет или градиент (linear-gradient(…)) */
  css?: string;
  /** узор поверх тона: url (SVG-«дудл») — повторяется плиткой */
  pattern?: string;
  /** прозрачность узора 0–1 (по умолчанию 0.14) */
  opacity?: number;
  /** цветной слой поверх тона и под узором (rgba(...)) */
  tint?: string;
  /** размер плитки узора, px (по умолчанию 320) */
  patternSize?: number;
}
export interface ChatScrollOptions {
  /** коротко подсветить сообщение (по умолчанию да) */
  highlight?: boolean;
  /** плавная прокрутка (по умолчанию нет) */
  smooth?: boolean;
}
export interface ChatFeedOptions {
  messages?: ChatMessage[];
  /** канал: все посты слева (без «свой / чужой»), широким пузырём, с подписью автора; под постом — сводка треда или кнопка «Обсудить» (onDiscuss) */
  channel?: boolean;
  /** подпись разделителя дат вместо «Сегодня / Вчера / 16 ноября» (например «Отправка завтра») */
  dayLabel?: (date: Date) => string;
  /** плоская лента без пузырей и разделителей дат: аватар, имя и время в строку, ниже текст (исходное сообщение в колонке треда) */
  flat?: boolean;
  /** канал: «Обсудить» под постом без треда — открыть пустой тред */
  onDiscuss?: (message: ChatMessage) => void;
  /** есть сообщения раньше — кнопка «Показать раньше» */
  hasMore?: boolean;
  /** подгрузить раньше; позиция прокрутки сохраняется, когда придут новые сообщения (setMessages / prepend) */
  onLoadMore?: () => void | Promise<unknown>;
  /** лента показывает окно вокруг найденного сообщения, свежее — ниже (после jumpTo): кнопка «Показать новее» и подгрузка у низа */
  hasNewer?: boolean;
  /** подгрузить новее последнего показанного: передайте их в append() */
  onLoadNewer?: () => void | Promise<unknown>;
  /**
   * Окно вокруг сообщения для jumpTo(id), когда его нет в ленте: вернуть сообщения вокруг id (включая его) —
   * массивом или { messages, hasMore (есть раньше), hasNewer (есть новее) }, либо { before, after, message } .
   */
  onLoadAround?: (id: string) => ChatAroundResult | Promise<ChatAroundResult>;
  /** разметка в тексте: **жирный**, __курсив__, ~~зачёркнутый~~, `код`, ```блок```, «> цитата» (по умолчанию выключена — текст как есть) */
  formatting?: boolean;
  /** клик по блоку ответа (replyTo): исходное сообщение есть в ленте — прокрутка к нему с подсветкой, нет — вызывается onReplyClick (если не задан, но есть onLoadAround — лента подгружает окно вокруг сообщения сама) */
  onReplyClick?: (id: string, message: ChatMessage) => void;
  /** клик по плашке задачи (вложение type: 'task') — откройте слайдер задачи (openTaskSlider) */
  onTaskOpen?: (id: string, message: ChatMessage) => void;
  /** клик по строке «Подтвердили N из M» у важного сообщения (important.acked): покажите список прочитавших (anchor — сама строка) */
  onImportantReaders?: (id: string, anchor: HTMLElement, message: ChatMessage) => void;
  /** «Цитировать»: при выделении текста в сообщении рядом с выделением всплывает кнопка (и «Копировать»); без обработчика кнопки нет */
  onQuote?: (message: ChatMessage, selectedText: string) => void;
  /** «Переслать» в меню сообщения; без обработчика пункта нет */
  onForward?: (message: ChatMessage) => void;
  /** пункт «В избранное» в меню сообщения (и в строке действий): сохранить сообщение в чат с собой */
  onSaveToFavorites?: (messageId: string, message: ChatMessage) => void;
  /** клик по упоминанию @[Имя](user:ID) в тексте (при formatting) */
  onMentionClick?: (id: string, message: ChatMessage) => void;
  /**
   * Фон ленты как в Telegram / MAX / WhatsApp: тон (image — картинка, css — цвет или градиент), поверх узор pattern (SVG и т. п., повторяется;
   * opacity — его прозрачность, по умолчанию 0.14) и tint — цветной слой; в тёмной теме фон затемняется. Пузыри остаются читаемыми.
   * То же — CSS-переменными на .b24-chat-feed: --b24-chat-bg, --b24-chat-bg-pattern, --b24-chat-bg-opacity.
   */
  background?: ChatFeedBackground | null;
  /** аватары у входящих (групповой чат) */
  showAvatars?: boolean;
  /** повторить отправку («не доставлено» → «Повторить») */
  onRetry?: (message: ChatMessage) => void;
  onPhotoClick?: (attachment: ChatAttachment & { type: 'photo' }, message: ChatMessage) => void;
  /** «развернуть» у видео-файла. По умолчанию кит сам открывает лайтбокс со всеми фото и видео ленты (листаются вместе) */
  onVideoExpand?: (attachment: ChatAttachment & { type: 'video' }, message: ChatMessage) => void;
  /** фото тоже открываются встроенным лайтбоксом вместе с видео (если нет своего onPhotoClick) */
  lightbox?: boolean;
  /** опрос: проголосовали (индексы вариантов; у одиночного — один). Обновите цифры через feed.update(id, { attachments }) */
  onPollVote?: (messageId: string, optionIdx: number[], message: ChatMessage) => void;
  /** «Отменить голос» */
  onPollUnvote?: (messageId: string, message: ChatMessage) => void;
  /** «Завершить» */
  onPollClose?: (messageId: string, message: ChatMessage) => void;
  /** «Напомнить (N)» */
  onPollRemind?: (messageId: string, message: ChatMessage) => void;
  /** клик по варианту в неанонимном опросе: показать, кто выбрал (voters лежат в option.voters) */
  onPollVoters?: (messageId: string, optionIdx: number, message: ChatMessage) => void;
  emptyText?: string;
  /** подпись заметок (dir: 'note') над текстом; по умолчанию «Видят только сотрудники» */
  noteLabel?: string;
  /** общая приписка в подсказке чипов реакций: «Нажмите, чтобы убрать свою» */
  reactionsHint?: string;
  /** реакции внутри пузыря, как в Telegram: после текста и вложений, в одной строке с временем (по умолчанию — под пузырём) */
  reactionsInBubble?: boolean;
  /**
   * Реакция: клик по чипу или эмодзи в полоске быстрых реакций. Ваш код ставит / снимает реакцию и передаёт новое
   * message.reactions. Задан onReact — у сообщения по наведению (на телефоне — по долгому нажатию) появляется полоска.
   */
  onReact?: (messageId: string, emoji: string, message: ChatMessage) => void;
  /** быстрые реакции в полоске (по умолчанию 👍 ❤️ 😂 😮 😢 🙏), «+» открывает панель эмодзи */
  quickReactions?: string[];
  /** «Ответить» в меню сообщения */
  onReply?: (message: ChatMessage) => void;
  /** клик по сводке треда под сообщением («5 ответов · 2 новых») */
  onOpenThread?: (message: ChatMessage) => void;
  /** пункт «Ответить в треде» в меню сообщения (рядом с «Ответить»); открыть пустой тред или существующий */
  onThread?: (message: ChatMessage) => void;
  /** у каких сообщений есть «Ответить в треде» (по умолчанию у всех, кроме удалённых и служебных) */
  canThread?: boolean | ((message: ChatMessage) => boolean);
  /** «Изменить» в меню своих сообщений (dir: 'out' и своя заметка; скрыть у конкретного — message.editable: false; не у отправляющихся и недоставленных) — обычно composer.startEdit */
  onEdit?: (message: ChatMessage) => void;
  /** «Копировать» текст в меню сообщения (по умолчанию да) */
  copy?: boolean;
  /** свои пункты меню сообщения (после «Ответить» и «Копировать»); вернуть [] — без своих; { separator: true } — разделитель */
  actions?: (message: ChatMessage) => Array<ChatMessageAction | { separator: true }>;
  /**
   * Работа с сообщением как в Telegram / ВК / MAX: контекстное меню по правому клику, долгому нажатию и Shift+F10 / клавише меню
   * (сверху быстрые реакции и «⌄» — все эмодзи, ниже «Ответить», «Переслать», «Копировать», «Изменить» и ваши actions); у пузыря при наведении —
   * круглые кнопки «Ответить» и «⋯» (то же меню); двойной щелчок — «Ответить» (replyOnDoubleClick). Если выделен текст, остаётся меню браузера.
   * Старая полоска быстрых реакций над пузырём не рисуется (hoverReactions: true — вернуть).
   */
  messageMenu?: boolean;
  /** с messageMenu: полоска быстрых реакций над пузырём по наведению (по умолчанию нет — реакции в меню) */
  hoverReactions?: boolean;
  /** двойной щелчок по пузырю — onReply (по умолчанию включено вместе с messageMenu; не срабатывает на ссылках, вложениях, чипах реакций и блоке ответа) */
  replyOnDoubleClick?: boolean;
  /** кнопки панели режима выбора (feed.startSelect): «Переслать», «Копировать», «Удалить»…; после onReturn !== false режим закрывается */
  selectActions?: ChatSelectAction[];
  /** выбор изменился (startSelect, клик по сообщению, endSelect) */
  onSelectChange?: (selected: ChatMessage[]) => void;
  /** ✕ на полоске закреплённого сообщения (feed.setPinned); при списке закрепов приходит id текущего */
  onUnpin?: (id: string) => void;
  /** иконка «список закрепов» справа на полоске (когда закрепов несколько или задан список): открыть вкладку «Закреплённые» в правой панели */
  onPinnedList?: () => void;
  /** ✕ показывается только если разрешено: для всех закреплённых (по умолчанию нет) или для конкретного — setPinned({ canUnpin }) */
  canUnpin?: boolean;
  /** клик по полоске закреплённого, когда сообщения нет в ленте (иначе — прокрутка, onReplyClick или onLoadAround) */
  onPinnedClick?: (id: string) => void;

  /** вызывается для каждого сообщения после отрисовки (и после каждой перерисовки): добавить свою разметку в el */
  decorate?: (message: ChatMessage, el: HTMLElement) => void;
}
export interface ChatFeedHandle {
  element: HTMLElement;
  /** весь список: кит сам поймёт, что пришло сверху (прокрутка сохраняется) или снизу (прокрутка вниз, если вы были у низа) */
  setMessages(messages: ChatMessage[]): void;
  append(messages: ChatMessage[]): void;
  prepend(messages: ChatMessage[]): void;
  update(id: string, patch: Partial<ChatMessage>): void;
  /** сводка треда под сообщением — обновить без перерисовки пузыря (null или count 0 — убрать) */
  setThread(id: string, thread: ChatMessageThread | null): void;
  setHasMore(value: boolean): void;
  /** индикатор набора внизу ленты («Анна печатает…» с анимированными точками); null — скрыть. Прокрутка не сдвигается, если пользователь не у низа */
  setTyping(text: string | null): void;
  scrollToBottom(smooth?: boolean): void;
  /** режим выбора: кружки-галочки у сообщений, панель «Выбрано: N» и selectActions; firstId — сразу отметить сообщение; Esc и «Отмена» выходят */
  startSelect(firstId?: string): void;
  endSelect(): void;
  getSelected(): ChatMessage[];
  isSelecting(): boolean;
  /** закреплённое сообщение: полоска сверху ленты (pin, «Закреплённое сообщение», текст в одну строку, ✕ при canUnpin); null — убрать */
  /** закреплённое: одно сообщение (как раньше) или список — полоса с сегментным индикатором «N из M», цветной меткой, переходом к следующему закрепу по клику; null — убрать */
  setPinned(pinned: ChatPinnedMessage | ChatPinnedMessage[] | null): void;
  /** прокрутить к сообщению (по центру) и коротко подсветить (.is-flash); false — такого сообщения в ленте нет */
  scrollTo(id: string, options?: ChatScrollOptions): boolean;
  /**
   * Перейти к сообщению, даже если оно не загружено: есть в ленте — как scrollTo; нет — вызывается loader (или options.onLoadAround),
   * лента заменяется окном вокруг сообщения и прокручивается к нему. true — перешли.
   */
  jumpTo(id: string, loader?: (id: string) => ChatAroundResult | Promise<ChatAroundResult>, options?: ChatScrollOptions): Promise<boolean>;
  setHasNewer(value: boolean): void;
  /** фон ленты (см. options.background); null — убрать */
  setBackground(background: ChatFeedBackground | null): void;
  /** пользователь у низа ленты */
  isAtBottom(): boolean;
  destroy(): void;
}

const fmtSize = (n?: number) => (n == null ? '' : formatSize(n));
const fmtDur = (s?: number) => (s == null ? '' : formatDuration(Math.round(s)));

async function copyText(text: string): Promise<void> {
  try { await navigator.clipboard.writeText(text); return; } catch { /* нет доступа к буферу — запасной путь */ }
  const ta = h('textarea', { style: 'position:fixed;opacity:0;pointer-events:none' }) as HTMLTextAreaElement;
  ta.value = text;
  document.body.append(ta);
  ta.select();
  try { document.execCommand('copy'); } catch { /* нечем копировать */ }
  ta.remove();
}

export function createChatFeed(host: HTMLElement, options: ChatFeedOptions = {}): ChatFeedHandle {
  let messages: ChatMessage[] = options.messages ?? [];
  let hasMore = !!options.hasMore;
  let loading = false;
  const root = h('div', { class: `b24-chat-feed${options.channel ? ' is-channel' : ''}${options.flat ? ' is-flat' : ''}`, role: 'log', 'aria-live': 'polite', 'aria-label': t('Сообщения'), tabindex: '0' });
  const list = h('div', { class: 'b24-chat-feed__list' });
  const more = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--sm b24-chat-feed__more' }, t('Показать раньше'));
  const typing = h('div', { class: 'b24-chat-typing', hidden: '', role: 'status' });
  let hasNewer = !!options.hasNewer;
  let loadingNewer = false;
  const newer = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--sm b24-chat-feed__newer' }, t('Показать новее'));
  newer.hidden = !hasNewer;
  const pinBar = h('div', { class: 'b24-chat-pinbar', hidden: '' });
  let pinList: ChatPinnedMessage[] = [];
  let pinIndex = 0;
  let pinMulti = false;
  const selBar = h('div', { class: 'b24-chat-selbar', role: 'toolbar', 'aria-label': t('Выбранные сообщения'), hidden: '' });
  // фон: тон, цветной слой и узор — липкий слой на высоту видимой области (прокручивается не с сообщениями, как в мессенджерах)
  const bgBox = h('div', { class: 'b24-chat-feed__bg', 'aria-hidden': 'true' }, h('div', { class: 'b24-chat-feed__bg-tone' }), h('div', { class: 'b24-chat-feed__bg-tint' }), h('div', { class: 'b24-chat-feed__bg-pattern' }));
  root.append(bgBox, pinBar, selBar, more, list, typing, newer);
  const paintBg = (bg: ChatFeedBackground | null | undefined) => {
    root.classList.toggle('has-bg', !!bg);
    const set = (k: string, v: string | null) => { if (v == null) root.style.removeProperty(k); else root.style.setProperty(k, v); };
    set('--b24-chat-bg', bg ? (bg.image ? `center / cover no-repeat url("${bg.image.replace(/"/g, '%22')}")` : bg.css ?? null) : null);
    set('--b24-chat-bg-tint', bg?.tint ?? null);
    set('--b24-chat-bg-pattern', bg?.pattern ? `url("${bg.pattern.replace(/"/g, '%22')}")` : null);
    set('--b24-chat-bg-opacity', bg?.opacity != null ? String(bg.opacity) : null);
    set('--b24-chat-bg-size', bg?.patternSize ? `${bg.patternSize}px` : null);
  };
  paintBg(options.background);
  const bgRo = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => root.style.setProperty('--_h', `${root.clientHeight}px`)) : null;
  bgRo?.observe(root);
  host.append(root);

  const nearBottom = () => root.scrollHeight - root.scrollTop - root.clientHeight < 80;
  // «прилипание» к низу: картинки и голосовые догружаются и меняют высоту — если пользователь был у низа, остаёмся внизу
  let stick = true;
  let programmatic = false;

  /** выбранное в многовариантном опросе до нажатия «Голосовать» переживает перерисовку сообщения */
  const pollPick = new Map<string, Set<number>>();
  /** вид опроса, который выбрал сам пользователь кнопкой «Результаты» / «К голосованию» */
  const pollView = new Map<string, 'results' | 'vote'>();
  const pollCard = (a: ChatPoll, m: ChatMessage): HTMLElement => {
    const closed = !!a.closed;
    const canToggle = !!a.showResults && !a.voted && !closed;
    const results = !!a.voted || closed || (canToggle && (pollView.get(m.id) ?? 'results') === 'results');
    const total = a.votersCount ?? a.options.reduce((acc, o) => acc + (o.count ?? 0), 0);
    const max = Math.max(0, ...a.options.map((o) => o.count ?? 0));
    const el = h('div', { class: `b24-chat-att b24-chat-att--poll${closed ? ' is-closed' : ''}${results ? ' is-results' : ''}` });
    el.append(h('div', { class: 'b24-poll__head' }, html(icon('chart', { size: 16 })), h('span', { class: 'b24-poll__question' }, a.question)));
    const kind = [a.anon ? t('Анонимный опрос') : t('Опрос'), a.multi ? t('несколько ответов') : t('один ответ')].join(' · ');
    el.append(h('div', { class: 'b24-poll__kind' }, kind));
    const list = h('div', { class: 'b24-poll__options', role: results ? 'list' : a.multi ? 'group' : 'radiogroup', 'aria-label': a.question });
    const pick = pollPick.get(m.id) ?? new Set<number>();
    pollPick.set(m.id, pick);
    let voteBtn: HTMLButtonElement | null = null;
    a.options.forEach((o, i) => {
      if (!results) {
        const input = h('input', { type: a.multi ? 'checkbox' : 'radio', name: `b24-poll-${m.id}`, value: String(i) }) as HTMLInputElement;
        input.checked = pick.has(i);
        input.addEventListener('change', () => {
          if (a.multi) { if (input.checked) pick.add(i); else pick.delete(i); if (voteBtn) voteBtn.disabled = !pick.size; return; }
          pollPick.delete(m.id);
          options.onPollVote?.(m.id, [i], m);
        });
        list.append(h('label', { class: 'b24-check b24-poll__choice' }, input, h('span', {}, o.text)));
        return;
      }
      const count = o.count ?? 0;
      const pct = total > 0 ? Math.round((count / total) * 100) : 0;
      const names = !a.anon && o.voters?.length ? o.voters.map((v) => v.name).join(', ') : '';
      const clickable = !a.anon && !!options.onPollVoters && count > 0;
      const row = h(clickable ? 'button' : 'div', { class: `b24-poll__result${o.mine ? ' is-mine' : ''}${closed && count > 0 && count === max ? ' is-winner' : ''}`, role: clickable ? undefined : 'listitem', title: names || undefined, ...(clickable ? { type: 'button' } : {}) },
        h('span', { class: 'b24-poll__bar', style: `width:${pct}%` }),
        h('span', { class: 'b24-poll__mark', 'aria-hidden': 'true' }, o.mine ? html(icon('check', { size: 14 })) : ''),
        h('span', { class: 'b24-poll__text' }, o.text),
        h('span', { class: 'b24-poll__num' }, `${pct}% · ${count}`));
      if (o.mine) row.setAttribute('aria-label', `${o.text}, ${t('ваш выбор')}, ${pct}%, ${count}`);
      if (clickable) row.addEventListener('click', () => options.onPollVoters!(m.id, i, m));
      list.append(row);
    });
    el.append(list);
    const foot: Array<string | HTMLElement> = [];
    const parts = [t('проголосовали {n}', { n: total }) + (a.membersCount != null ? ` ${t('из {m}', { m: a.membersCount })}` : '')];
    if (closed) parts.push(t('Завершён'));
    else if (a.closesAt != null) {
      const d = toDate(a.closesAt);
      parts.push(`${t('до')} ${dayNum(d) === dayNum(new Date()) ? '' : `${formatChatDay(d)}, `}${hm(d)}`);
    }
    foot.push(h('span', { class: 'b24-poll__status' }, parts.join(' · ')));
    el.append(h('div', { class: 'b24-poll__foot' }, ...foot));
    const acts = h('div', { class: 'b24-poll__actions' });
    const btn = (text: string, cls: string, fn: () => void, disabled = false) => {
      const b = h('button', { type: 'button', class: `b24-btn b24-btn--sm ${cls}` }, text) as HTMLButtonElement;
      b.disabled = disabled;
      b.addEventListener('click', fn);
      acts.append(b);
      return b;
    };
    if (canToggle) btn(results ? t('К голосованию') : t('Результаты'), 'b24-btn--secondary', () => { pollView.set(m.id, results ? 'vote' : 'results'); const host = el.parentElement; if (host) host.replaceChild(pollCard(a, m), el); else el.replaceWith(pollCard(a, m)); });
    if (!results && a.multi && !closed) voteBtn = btn(t('Голосовать'), 'b24-btn--primary', () => { const idx = [...pick].sort((x, y) => x - y); pollPick.delete(m.id); options.onPollVote?.(m.id, idx, m); }, !pick.size);
    if (a.voted && !closed && a.canUnvote) btn(t('Отменить голос'), 'b24-btn--secondary', () => options.onPollUnvote?.(m.id, m));
    if (!closed && a.canRemind) btn(a.notVoted != null ? t('Напомнить ({n})', { n: a.notVoted }) : t('Напомнить'), 'b24-btn--secondary', () => options.onPollRemind?.(m.id, m));
    if (!closed && a.canClose) btn(t('Завершить'), 'b24-btn--secondary', () => options.onPollClose?.(m.id, m));
    if (acts.childElementCount) el.append(acts);
    return el;
  };

  /** все фото и видео-файлы ленты — для листания в лайтбоксе */
  const mediaItems = (): Array<{ a: ChatAttachment; item: GalleryItem }> => {
    const out: Array<{ a: ChatAttachment; item: GalleryItem }> = [];
    for (const msg of messages) for (const x of msg.attachments ?? []) {
      if (x.type === 'photo' && (x.url || x.thumb)) out.push({ a: x, item: { src: x.url || x.thumb!, caption: x.name ?? '', alt: x.name ?? t('Фото') } });
      else if (x.type === 'video' && x.src && !x.processing) out.push({ a: x, item: { src: x.src, video: true, poster: x.poster ?? x.thumb, caption: x.name ?? '', alt: x.name ?? t('Видео') } });
    }
    return out;
  };
  const openMedia = (target: ChatAttachment) => {
    const all = mediaItems();
    const i = Math.max(0, all.findIndex((x) => x.a === target));
    openLightbox(all.map((x) => x.item), i, { label: t('Просмотр изображения'), prevLabel: t('Предыдущее'), nextLabel: t('Следующее') });
  };
  /** видео-файл: превью → нативный <video controls>; processing — плашка без плеера */
  const videoFile = (a: ChatAttachment & { type: 'video' }, m: ChatMessage): HTMLElement => {
    const label = a.name ?? t('Видео');
    const ratio = a.width && a.height ? a.width / a.height : 16 / 9;
    const w = Math.round(Math.min(320, 320 * ratio));
    const box = h('div', { class: `b24-chat-att b24-chat-att--video b24-chat-att--vfile${a.processing ? ' is-processing' : ''}`, style: `width:${w}px;aspect-ratio:${ratio}` });
    const cover = a.poster ?? a.thumb;
    if (a.processing) {
      box.append(...(cover ? [h('img', { src: cover, alt: '', loading: 'lazy' })] : []), h('span', { class: 'b24-chat-att__proc', role: 'status' }, html(icon('clock', { size: 20 })), t('Видео обрабатывается…')));
      return box;
    }
    const poster = h('button', { type: 'button', class: 'b24-chat-att__poster', 'aria-label': `${t('Смотреть')}: ${label}`, title: label },
      ...(cover ? [h('img', { src: cover, alt: label, loading: 'lazy' })] : []),
      h('span', { class: 'b24-chat-att__play', 'aria-hidden': 'true' }, html(icon('play', { size: 28 }))),
      ...(a.duration != null ? [h('span', { class: 'b24-chat-att__dur' }, fmtDur(a.duration))] : []));
    const expand = h('button', { type: 'button', class: 'b24-chat-att__expand', 'aria-label': t('Развернуть'), title: t('Развернуть') }, html(icon('expand', { size: 16 })));
    let video: HTMLVideoElement | null = null;
    poster.addEventListener('click', () => {
      video = h('video', { controls: '', playsinline: '', preload: 'metadata', src: a.src!, poster: cover ?? '', 'aria-label': label }) as HTMLVideoElement;
      box.classList.add('is-playing');
      poster.replaceWith(video);
      void video.play().catch(() => { /* автозапуск запрещён — есть controls */ });
    });
    expand.addEventListener('click', (e) => {
      e.stopPropagation();
      video?.pause();
      if (options.onVideoExpand) options.onVideoExpand(a, m); else openMedia(a);
    });
    box.append(poster, expand);
    return box;
  };

  const attachment = (a: ChatAttachment, m: ChatMessage): HTMLElement => {
    switch (a.type) {
      case 'poll': return pollCard(a, m);
      case 'task': return taskCard(a, options.onTaskOpen ? (id) => options.onTaskOpen!(id, m) : undefined);
      case 'photo': {
        // без адреса (вложение без ссылки): не битая картинка и не ссылка на текущую страницу, а неактивная плашка
        if (!a.url && !a.thumb) return h('div', { class: 'b24-chat-att b24-chat-att--file is-disabled' }, html(icon('image')), h('span', { class: 'b24-chat-att__body' }, h('span', { class: 'b24-chat-att__name' }, a.name ?? t('Фото'))));
        const img = h('img', { src: a.thumb ?? a.url, alt: a.name ?? t('Фото'), loading: 'lazy' });
        if (a.width && a.height) { img.width = a.width; img.height = a.height; }
        const link = h('a', { class: 'b24-chat-att b24-chat-att--photo', href: a.url || a.thumb, target: '_blank', rel: 'noopener' }, img);
        if (options.onPhotoClick) link.addEventListener('click', (e) => { e.preventDefault(); options.onPhotoClick!(a, m); });
        else if (options.lightbox) link.addEventListener('click', (e) => { if (e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); openMedia(a); } });
        return link;
      }
      case 'file':
        if (!a.url) return h('div', { class: 'b24-chat-att b24-chat-att--file is-disabled', title: t('Файл недоступен') }, html(icon('file')), h('span', { class: 'b24-chat-att__body' }, h('span', { class: 'b24-chat-att__name' }, a.name), a.size != null ? h('span', { class: 'b24-chat-att__meta' }, fmtSize(a.size)) : ''));
        return h('a', { class: 'b24-chat-att b24-chat-att--file', href: a.url, target: '_blank', rel: 'noopener', download: a.name },
          html(icon('file')), h('span', { class: 'b24-chat-att__body' }, h('span', { class: 'b24-chat-att__name' }, a.name), a.size != null ? h('span', { class: 'b24-chat-att__meta' }, fmtSize(a.size)) : ''));
      case 'sticker': {
        if (!a.url) return h('div', { class: 'b24-chat-att b24-chat-att--sticker is-nourl' }, a.label ?? t('Стикер'));
        return h('div', { class: 'b24-chat-att b24-chat-att--sticker' }, h('img', { src: a.url, alt: a.label ?? t('Стикер'), title: a.label || undefined, loading: 'lazy', draggable: 'false' }));
      }
      case 'voice': {
        if (!a.url) return h('div', { class: 'b24-chat-att b24-chat-att--voice is-disabled', title: t('Запись недоступна') }, html(icon('mic')), h('span', { class: 'b24-chat-att__name' }, t('Голосовое сообщение')), a.duration != null ? h('span', { class: 'b24-chat-att__meta' }, fmtDur(a.duration)) : '');
        // компактный плеер: play / pause, полоса, время (метаданные грузятся по нажатию)
        const box = h('div', { class: 'b24-chat-att b24-chat-att--voice' });
        createAudioPlayer(box, { src: a.url, duration: a.duration, compact: true, speeds: [1], preload: 'none', label: t('Голосовое сообщение') });
        return box;
      }
      case 'video': {
        const label = a.name ?? t('Видео');
        if (a.src || a.processing) return videoFile(a, m);
        const poster = (): HTMLElement[] => [
          ...(a.thumb ? [h('img', { src: a.thumb, alt: label, loading: 'lazy' })] : []),
          h('span', { class: 'b24-chat-att__play', 'aria-hidden': 'true' }, html(icon('play', { size: 28 }))),
          ...(a.duration != null ? [h('span', { class: 'b24-chat-att__dur' }, fmtDur(a.duration))] : []),
        ];
        const frameUrl = (() => { try { const u = new URL(a.player ?? '', location.href); return a.player && /^https?:$/.test(u.protocol) ? u.href : ''; } catch { return ''; } })();
        if (frameUrl) {
          const box = h('div', { class: `b24-chat-att b24-chat-att--video${a.thumb ? '' : ' is-nothumb'}` });
          const btn = h('button', { type: 'button', class: 'b24-chat-att__poster', 'aria-label': `${t('Смотреть')}: ${label}`, title: label }, ...poster());
          btn.addEventListener('click', () => {
            const frame = h('iframe', {
              src: frameUrl, title: label, allow: 'autoplay; encrypted-media; fullscreen; picture-in-picture', allowfullscreen: '',
              sandbox: 'allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox', referrerpolicy: 'strict-origin-when-cross-origin', loading: 'lazy',
            });
            box.classList.add('is-playing');
            box.replaceChildren(frame);
          });
          box.append(btn);
          return box;
        }
        const link = a.url && /^(https?:|\/|\.)/i.test(a.url) ? a.url : '';
        if (link) return h('a', { class: `b24-chat-att b24-chat-att--video${a.thumb ? '' : ' is-nothumb'}`, href: link, target: '_blank', rel: 'noopener', title: label, 'aria-label': `${t('Смотреть')}: ${label}` }, ...poster());
        return h('div', { class: 'b24-chat-att b24-chat-att--file is-disabled', title: t('Видео недоступно') }, html(icon('play')), h('span', { class: 'b24-chat-att__body' }, h('span', { class: 'b24-chat-att__name' }, label), a.duration != null ? h('span', { class: 'b24-chat-att__meta' }, fmtDur(a.duration)) : ''));
      }
      case 'geo': {
        const url = a.url ?? `https://yandex.ru/maps/?pt=${a.lng},${a.lat}&z=16&l=map`;
        return h('a', { class: 'b24-chat-att b24-chat-att--geo', href: url, target: '_blank', rel: 'noopener' },
          html(icon('mapPin')), h('span', { class: 'b24-chat-att__body' }, h('span', { class: 'b24-chat-att__name' }, a.label ?? t('Геоточка')), h('span', { class: 'b24-chat-att__meta' }, `${a.lat.toFixed(5)}, ${a.lng.toFixed(5)}`)));
      }
    }
  };

  const statusIcon = (m: ChatMessage) => {
    if (m.dir !== 'out' || !m.status || m.status === 'failed') return '';
    const label = { sending: t('Отправляется'), sent: t('Отправлено'), delivered: t('Доставлено'), read: t('Прочитано') }[m.status];
    const name = m.status === 'sending' ? 'clock' : m.status === 'sent' ? 'check' : 'checkDouble';
    return h('span', { class: `b24-chat-msg__status is-${m.status}`, title: label, 'aria-label': label }, html(icon(name, { size: 14 })));
  };

  /** выделенный текст внутри сообщения (пусто — выделения нет или оно в другом месте) */
  const textElOf = (n: Node | null) => (n instanceof Element ? n : n?.parentElement)?.closest<HTMLElement>('.b24-chat-msg__text') ?? null;
  const selectedIn = (id: string): string => {
    const s = getSelection();
    if (!s || s.isCollapsed) return '';
    const a = textElOf(s.anchorNode);
    return a && a === textElOf(s.focusNode) && a.closest<HTMLElement>('.b24-chat-msg')?.dataset.id === id ? s.toString() : '';
  };
  let selSnap: { id: string; text: string } | null = null;
  let selecting = false;
  const selected = new Set<string>();
  /** переход к исходному сообщению: есть в ленте — прокрутка и подсветка, нет — onReplyClick или подгрузка окна (onLoadAround) */
  const goTo = (id: string, m: ChatMessage) => {
    if (handle.scrollTo(id)) return;
    if (options.onReplyClick) options.onReplyClick(id, m);
    else if (options.onLoadAround) void handle.jumpTo(id);
  };

  /** Быстрые реакции в меню сообщения: ряд эмодзи и «⌄» — все эмодзи. */
  const reactionsRow = (m: ChatMessage, close: () => void): HTMLElement => {
    const row = h('div', { class: 'b24-chat-menu__reactions', role: 'group', 'aria-label': t('Реакции') });
    for (const e of options.quickReactions ?? ['👍', '❤️', '😂', '😮', '😢', '🙏']) {
      const b = h('button', { type: 'button', class: 'b24-chat-menu__reaction', 'aria-label': e, 'data-emoji': e }, e);
      b.addEventListener('click', () => { close(); options.onReact!(m.id, e, m); });
      row.append(b);
    }
    const all = h('button', { type: 'button', class: 'b24-chat-menu__reaction b24-chat-menu__reaction--all', 'aria-label': t('Другая реакция'), title: t('Другая реакция') }, html(icon('chevronDown', { size: 16 })));
    all.addEventListener('click', () => {
      close();
      const anchor = findEl(m.id)?.querySelector<HTMLElement>('.b24-chat-msg__bubble') ?? root;
      openEmojiPicker(anchor, { align: isMine(m) ? 'end' : 'start', onSelect: (e) => options.onReact!(m.id, e, m) });
    });
    row.append(all);
    return row;
  };
  const isMine = (m: ChatMessage) => m.dir === 'out' || (m.dir === 'note' && m.mine !== false);
  const menuItemsFor = (m: ChatMessage): ContextMenuItem[] => {
    const out: ContextMenuItem[] = [];
    if (options.onReact) { out.push({ content: (close) => reactionsRow(m, close) }); out.push({ separator: true }); }
    for (const a of messageActions(m)) {
      if ('separator' in a) { if (out.length && !out[out.length - 1].separator) out.push({ separator: true }); continue; }
      out.push({ label: a.label, icon: a.icon, danger: a.danger, onClick: () => a.onClick(m) });
    }
    while (out.length && out[out.length - 1].separator) out.pop();
    return out.length === 1 && out[0].separator ? [] : out;
  };
  const openMenuAt = (m: ChatMessage, x: number, y: number) => {
    const items = menuItemsFor(m);
    if (items.length) openContextMenu(x, y, items);
  };
  /** Круглые кнопки сбоку пузыря (при наведении): «Ответить» и «⋯» с тем же меню. */
  const buildSide = (m: ChatMessage): HTMLElement | null => {
    const hasMenu = messageMenuItemsExist(m);
    if (!options.onReply && !hasMenu) return null;
    const side = h('div', { class: 'b24-chat-msg__side', role: 'toolbar', 'aria-label': t('Действия с сообщением') });
    if (options.onReply) {
      const b = h('button', { type: 'button', class: 'b24-chat-msg__sidebtn', 'aria-label': t('Ответить'), title: t('Ответить'), 'data-act': 'reply' }, html(icon('reply', { size: 16 })));
      b.addEventListener('click', (e) => { e.stopPropagation(); options.onReply!(m); });
      side.append(b);
    }
    if (hasMenu) {
      const b = h('button', { type: 'button', class: 'b24-chat-msg__sidebtn', 'aria-label': t('Ещё'), title: t('Ещё'), 'aria-haspopup': 'menu', 'data-act': 'more' }, html(icon('more', { size: 16 })));
      b.addEventListener('pointerdown', () => { selSnap = { id: m.id, text: selectedIn(m.id) }; });
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        const r = b.getBoundingClientRect();
        openMenuAt(m, isMine(m) ? r.right - 200 : r.left, r.bottom + 4);
      });
      side.append(b);
    }
    return side;
  };
  const messageMenuItemsExist = (m: ChatMessage) => !!options.onReact || messageActions(m).some((a) => !('separator' in a));

  /** Блок «ответ на…» в пузыре: полоска акцента, автор, 1–2 строки; клик — к исходному сообщению. */
  const replyBlock = (m: ChatMessage): HTMLElement => {
    const r = m.replyTo!;
    const kinds: Record<string, string> = { photo: t('Фото'), file: t('Файл'), voice: t('Голосовое сообщение'), video: t('Видео'), geo: t('Геоточка'), sticker: t('Стикер'), poll: t('Опрос'), task: t('Задача') };
    const body = r.text?.trim() ? (options.formatting ? toPlain(r.text) : r.text) : r.attachment ? kinds[r.attachment] ?? r.attachment : '';
    const el = h('div', { class: `b24-chat-msg__reply${r.quote ? ' is-quote' : ''}`, role: 'button', tabindex: '0', 'data-reply-id': r.id, title: t('Перейти к сообщению') },
      r.quote ? html(icon('quote', { size: 12 })) : '', r.author ? h('span', { class: 'b24-chat-msg__reply-author' }, r.author) : '', h('span', { class: 'b24-chat-msg__reply-text' }, body));
    const go = () => goTo(r.id, m);
    el.addEventListener('click', (e) => { e.preventDefault(); go(); });
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    return el;
  };

  const pinBadge = (p: ChatPinnedMessage): HTMLElement => h('span', { class: 'b24-chat-msg__pin', title: [t('Закреплено'), p.colorName].filter(Boolean).join(' · '), role: 'img', 'aria-label': t('Закреплено'), ...(p.color ? { style: `color:${p.color}` } : {}) }, html(icon('pin', { size: 12 })));
  const buildMessage = (m: ChatMessage, prev?: ChatMessage): HTMLElement => {
    if (m.dir === 'system') {
      const text = m.text ?? '';
      const at = m.jump && m.jumpText ? text.indexOf(m.jumpText) : -1;
      const inline = at >= 0; // кусок текста — ссылка-переход, отдельной ссылки справа нет
      const span = h('span', {});
      if (inline) {
        const link = h('button', { type: 'button', class: 'b24-chat-system__link', 'aria-label': m.jumpLabel ?? t('Перейти к сообщению'), title: m.jumpLabel ?? t('Перейти к сообщению') }, m.jumpText!);
        link.addEventListener('click', (e) => { e.stopPropagation(); void handle.jumpTo(m.jump!); });
        span.append(text.slice(0, at), link, text.slice(at + m.jumpText!.length));
      } else span.textContent = text;
      const sys = h('div', { class: `b24-chat-system${m.tone ? ` b24-chat-system--${m.tone}` : ''}${(m.jump && !inline) || m.action ? ' has-action' : ''}`, 'data-id': m.id, ...(m.tone === 'danger' ? { role: 'alert' } : {}) }, span);
      // ссылка-действие справа: «Перейти к сообщению» (jump → jumpTo с подсветкой) или своё action
      const act = m.action ?? (m.jump && !inline ? { label: m.jumpLabel ?? t('Перейти к сообщению'), onClick: () => { void handle.jumpTo(m.jump!); } } : null);
      if (act) {
        const b = h('button', { type: 'button', class: 'b24-btn b24-btn--link b24-btn--sm b24-chat-system__action' }, act.label);
        b.addEventListener('click', (e) => { e.stopPropagation(); act.onClick(); });
        sys.firstElementChild!.append(b);
      }
      return sys;
    }
    const d = toDate(m.time);
    // подряд от одного автора в пределах 5 минут — без повторной подписи
    const flat = !!options.flat;
    const grouped = !flat && !options.channel && !!prev && prev.dir === m.dir && prev.author === m.author && dayNum(toDate(prev.time)) === dayNum(d) && d.getTime() - toDate(prev.time).getTime() < 5 * 60000;
    const vdir = (options.channel || flat) && m.dir === 'out' ? 'in' : m.dir;
    const el = h('div', { class: `b24-chat-msg is-${m.dir === 'note' ? `${m.mine === false ? 'in' : 'out'} is-note` : vdir}${m.status === 'failed' ? ' is-failed' : ''}${grouped ? ' is-grouped' : ''}${m.deleted ? ' is-deleted' : ''}${flat ? ' is-flat' : ''}${selected.has(m.id) ? ' is-selected' : ''}`, 'data-id': m.id });
    el.append(h('span', { class: 'b24-chat-msg__check', role: 'checkbox', 'aria-checked': String(selected.has(m.id)), 'aria-label': t('Выбрать') }, html(icon('check', { size: 14 }))));
    if (flat) el.append(html(avatarHtml(m.author ?? '', m.avatar, 'md')).firstElementChild!);
    else if ((options.showAvatars && m.dir === 'in') || (m.dir === 'note' && m.mine === false)) el.append(grouped ? h('span', { class: 'b24-chat-msg__avatar' }) : html(avatarHtml(m.author ?? '', m.avatar, 'sm')).firstElementChild!);
    const bubble = h('div', { class: 'b24-chat-msg__bubble' });
    // только стикер: без пузыря, время плашкой поверх нижнего угла
    const a0 = m.attachments?.[0];
    if (!m.deleted && !m.text && !m.replyTo && !m.forwarded && m.attachments?.length === 1 && a0?.type === 'sticker' && a0.url) el.classList.add('is-sticker');
    if (!m.deleted && m.attachments?.some((x) => x.type === 'task')) el.classList.add('has-task');
    if (m.important && !m.deleted) {
      el.classList.add('is-important');
      el.style.setProperty('--b24-important-bg', importantColor(m.important.color));
      bubble.append(h('div', { class: 'b24-chat-msg__important' }, html(icon('megaphone', { size: 12 })), h('span', {}, t('Важное'))));
    }
    if (m.dir === 'note') bubble.append(h('div', { class: 'b24-chat-msg__note' }, html(icon('lock', { size: 12 })), h('span', {}, options.noteLabel ?? t('Видят только сотрудники'))));
    if (flat) bubble.append(h('div', { class: 'b24-chat-msg__flathead' }, h('span', { class: 'b24-chat-msg__author' }, m.author ?? ''), h('time', { datetime: isoOf(d) }, hm(d))));
    else if (m.author && !grouped) bubble.append(h('div', { class: 'b24-chat-msg__author' }, m.author));
    const del = !!m.deleted;
    if (del) bubble.append(h('div', { class: 'b24-chat-msg__deleted' }, t('Сообщение удалено')));
    else {
      if (m.forwarded) bubble.append(h('div', { class: 'b24-chat-msg__fwd' }, html(icon('forward', { size: 12 })), h('span', {}, t('Переслано от {from}', { from: m.forwarded.from }))));
      if (m.replyTo) bubble.append(replyBlock(m));
      if (m.attachments?.length) bubble.append(h('div', { class: 'b24-chat-msg__atts' }, ...m.attachments.map((a) => attachment(a, m))));
      if (m.text) bubble.append(h('div', { class: 'b24-chat-msg__text' }, options.formatting ? renderMarkup(m.text) : richText(m.text)));
      const ak = m.important?.acked;
      if (ak) {
        const label = t('Подтвердили {done} из {total}', { done: ak.done, total: ak.total });
        const acks = options.onImportantReaders
          ? h('button', { type: 'button', class: 'b24-chat-msg__acked' }, html(icon('checkDouble', { size: 14 })), h('span', {}, label))
          : h('div', { class: 'b24-chat-msg__acked' }, html(icon('checkDouble', { size: 14 })), h('span', {}, label));
        if (ak.total > 0 && ak.done >= ak.total) acks.classList.add('is-done');
        if (options.onImportantReaders) acks.addEventListener('click', (e) => { e.stopPropagation(); options.onImportantReaders!(m.id, acks, m); });
        bubble.append(acks);
      }
    }
    const meta = h('span', { class: 'b24-chat-msg__meta' });
    const pin = !del ? pinList.find((x) => x.id === m.id) : undefined;
    if (pin) meta.append(pinBadge(pin));
    if (m.edited && !del) {
      const ed = m.edited === true ? null : toDate(m.edited);
      meta.append(h('span', { class: 'b24-chat-msg__edited', title: ed && !isNaN(ed.getTime()) ? `${t('Изменено')} ${formatChatDay(ed)}, ${hm(ed)}` : undefined }, t('изменено')));
    }
    meta.append(h('time', { datetime: isoOf(d) }, hm(d)), del ? '' : statusIcon(m));
    const inBubble = !del && !!options.reactionsInBubble && !!m.reactions?.some((r) => r.count > 0);
    const reactionChips = (): HTMLElement => {
      const chips = h('div', { class: 'b24-chat-reactions', role: 'group', 'aria-label': t('Реакции') });
      for (const r of m.reactions ?? []) {
        if (r.count <= 0) continue;
        const who = r.avatars ?? (options.reactionsInBubble ? r.users : undefined);
        const people = who && who.length && r.count <= 3 ? who.slice(0, 3).map((x) => (typeof x === 'string' ? { name: x } : x)) : [];
        const chip = h('button', {
          type: 'button', class: `b24-chat-reaction${r.mine ? ' is-mine' : ''}${people.length ? ' has-avatars' : ''}`, 'data-emoji': r.emoji, 'aria-pressed': String(!!r.mine),
          title: [r.users?.length ? r.users.join(', ') : people.map((p) => p.name).join(', '), options.reactionsHint ?? ''].filter(Boolean).join(' — ') || undefined, 'aria-label': `${r.emoji} ${r.count}`,
        }, h('span', { class: 'b24-chat-reaction__emoji' }, r.emoji));
        if (people.length) {
          const stack = h('span', { class: 'b24-chat-reaction__avatars', 'aria-hidden': 'true' });
          for (const p of people) stack.append(html(avatarHtml(p.name, p.src, 'xs')).firstElementChild!);
          chip.append(stack);
        } else chip.append(h('span', { class: 'b24-chat-reaction__count' }, String(r.count)));
        if (options.onReact) chip.addEventListener('click', () => options.onReact!(m.id, r.emoji, m));
        else chip.disabled = true;
        chips.append(chip);
      }
      return chips;
    };
    if (flat) { /* время уже в шапке */ }
    else if (inBubble) bubble.append(h('div', { class: 'b24-chat-msg__foot' }, reactionChips(), meta));
    else bubble.append(meta);
    const col = h('div', { class: 'b24-chat-msg__col' }, bubble);
    if (m.status === 'failed') {
      const err = h('div', { class: 'b24-chat-msg__error', role: 'alert' }, html(icon('warning', { size: 14 })), h('span', {}, `${t('Не доставлено')}${m.error ? `: ${m.error}` : ''}`));
      if (options.onRetry) {
        const retry = h('button', { type: 'button', class: 'b24-chat-msg__retry' }, t('Повторить'));
        retry.addEventListener('click', () => options.onRetry!(m));
        err.append(retry);
      }
      col.append(err);
    }
    if (!del && !inBubble && m.reactions?.some((r) => r.count > 0)) col.append(reactionChips());
    if (options.messageMenu && !del) { const side = buildSide(m); if (side) bubble.append(side); }
    const tools = del || (options.messageMenu && !options.hoverReactions) ? null : buildTools(m);
    if (tools) col.append(tools);
    el.append(col);
    placeThread(el, m);
    return el;
  };

  /** Сводка треда / «Обсудить»: нижняя строка пузыря (над временем, с разделителем сверху); у стикера — под ним. */
  const placeThread = (el: HTMLElement, m: ChatMessage) => {
    const col = el.querySelector<HTMLElement>(':scope > .b24-chat-msg__col');
    const bubble = col?.querySelector<HTMLElement>(':scope > .b24-chat-msg__bubble');
    if (!col || !bubble) return;
    const old = bubble.querySelector<HTMLElement>(':scope > .b24-chat-msg__threadrow');
    if (old) { const mt = old.querySelector('.b24-chat-msg__meta'); if (mt) bubble.append(mt); old.remove(); }
    col.querySelector(':scope > .b24-chat-thread')?.remove();
    if (m.deleted) return;
    const ts = threadSummary(m);
    if (!ts) return;
    if (el.classList.contains('is-sticker')) { bubble.after(ts); return; }
    const row = h('div', { class: 'b24-chat-msg__threadrow' }, ts);
    const foot = bubble.querySelector(':scope > .b24-chat-msg__foot');
    const meta = bubble.querySelector(':scope > .b24-chat-msg__meta');
    if (foot) foot.before(row);
    else { if (meta) row.append(meta); bubble.append(row); }
  };

  /** строка под пузырём: «[аватарки] 5 ответов · 2 новых · 14:32» */
  const threadSummary = (m: ChatMessage): HTMLElement | null => {
    const th = m.thread;
    if (!th || !(th.count > 0)) {
      if (!options.channel || !options.onDiscuss || m.deleted || m.dir === 'system') return null;
      const d = h('button', { type: 'button', class: 'b24-chat-thread b24-chat-thread--discuss', 'data-thread': m.id }, html(icon('comment', { size: 14 })), h('span', { class: 'b24-chat-thread__text' }, t('Обсудить'))) as HTMLButtonElement;
      d.addEventListener('click', () => options.onDiscuss!(messages.find((x) => x.id === m.id) ?? m));
      return d;
    }
    const parts = [`${th.count} ${t(plural(th.count, ['ответ', 'ответа', 'ответов']))}`];
    if (th.unread) parts.push(`${th.unread} ${t(plural(th.unread, ['новый', 'новых', 'новых']))}`);
    if (th.lastAt != null) parts.push(hm(toDate(th.lastAt)));
    const btn = h('button', { type: 'button', class: `b24-chat-thread${th.unread ? ' has-unread' : ''}`, 'data-thread': m.id, 'aria-label': `${t('Открыть тред')}: ${parts.join(', ')}` }) as HTMLButtonElement;
    const people = (th.participants ?? []).slice(0, 3);
    if (people.length) btn.append(h('span', { class: 'b24-chat-thread__people', 'aria-hidden': 'true' }, ...people.map((p) => html(avatarHtml(p.name, p.avatar, 'xs', { title: p.name })).firstElementChild!)));
    btn.append(h('span', { class: 'b24-chat-thread__text' }, ...parts.map((x, i) => h('span', { class: i === 1 && th.unread ? 'b24-chat-thread__new' : '' }, i ? ` · ${x}` : x))), html(icon('chevronRight', { size: 14 })));
    if (options.onOpenThread) btn.addEventListener('click', () => options.onOpenThread!(messages.find((x) => x.id === m.id) ?? m)); else btn.disabled = true;
    return btn;
  };

  const messageActions = (m: ChatMessage): Array<ChatMessageAction | { separator: true }> => {
    const list: Array<ChatMessageAction | { separator: true }> = [];
    if (options.onReply) list.push({ id: 'reply', label: t('Ответить'), icon: 'reply', onClick: options.onReply });
    if (options.onThread && !m.deleted && m.dir !== 'system' && (typeof options.canThread === 'function' ? options.canThread(m) : options.canThread !== false)) list.push({ id: 'thread', label: t('Ответить в треде'), icon: 'thread', onClick: options.onThread });
    if (options.onForward) list.push({ id: 'forward', label: t('Переслать'), icon: 'forward', onClick: options.onForward });
    if (options.onSaveToFavorites) list.push({ id: 'favorite', label: t('В избранное'), icon: 'bookmark', onClick: (x) => options.onSaveToFavorites!(x.id, x) });
    // выделена часть текста — копируется она, иначе весь текст (при formatting — без маркеров разметки)
    if (m.text && options.copy !== false) list.push({ id: 'copy', label: t('Копировать'), icon: 'copy', onClick: (x) => { const sel = selectedIn(x.id) || (selSnap?.id === x.id ? selSnap.text : ''); selSnap = null; void copyText(sel || (options.formatting ? toPlain(x.text ?? '') : x.text ?? '')); } });
    if (options.onEdit && (m.dir === 'out' || (m.dir === 'note' && m.mine !== false)) && m.editable !== false && m.text && m.status !== 'failed' && m.status !== 'sending') list.push({ id: 'edit', label: t('Изменить'), icon: 'edit', onClick: options.onEdit });
    return [...list, ...(options.actions?.(m) ?? [])];
  };

  /** Полоска быстрых реакций и «⋯» над пузырём: по наведению / фокусу, на телефоне — по долгому нажатию (.is-tools). */
  const buildTools = (m: ChatMessage): HTMLElement | null => {
    const acts = (options.messageMenu ? [] : messageActions(m)).filter((a): a is ChatMessageAction => !('separator' in a));
    if (!options.onReact && !acts.length) return null;
    const bar = h('div', { class: 'b24-chat-msg__tools', role: 'toolbar', 'aria-label': t('Действия с сообщением') });
    if (options.onReact) {
      for (const e of options.quickReactions ?? ['👍', '❤️', '😂', '😮', '😢', '🙏']) {
        const b = h('button', { type: 'button', class: 'b24-chat-msg__tool b24-chat-msg__tool--emoji', 'aria-label': e, 'data-emoji': e }, e);
        b.addEventListener('click', () => { options.onReact!(m.id, e, m); hideTools(); });
        bar.append(b);
      }
      const plus = h('button', { type: 'button', class: 'b24-chat-msg__tool', 'aria-label': t('Другая реакция'), title: t('Другая реакция') }, html(icon('smile', { size: 16 })));
      plus.addEventListener('click', () => {
        openEmojiPicker(plus, { align: m.dir === 'out' || (m.dir === 'note' && m.mine !== false) ? 'end' : 'start', onSelect: (e) => { options.onReact!(m.id, e, m); hideTools(); } });
      });
      bar.append(plus);
    }
    if (acts.length) {
      const more = h('button', { type: 'button', class: 'b24-chat-msg__tool', 'aria-label': t('Ещё'), title: t('Ещё'), 'aria-haspopup': 'menu' }, html(icon('more', { size: 16 })));
      more.addEventListener('pointerdown', () => { selSnap = { id: m.id, text: selectedIn(m.id) }; });
      more.addEventListener('click', () => {
        const menu = h('div', { class: 'b24-chat-menu', role: 'menu' });
        const fl = showFloat(more, menu, { align: m.dir === 'out' || (m.dir === 'note' && m.mine !== false) ? 'end' : 'start', sheet: false, onClose: () => more.focus({ preventScroll: true }) });
        for (const a of acts) {
          const item = h('button', { type: 'button', role: 'menuitem', class: `b24-chat-menu__item${a.danger ? ' is-danger' : ''}` }, a.icon ? html(icon(a.icon, { size: 16 })) : '', h('span', {}, a.label));
          item.addEventListener('click', () => { fl.close(); hideTools(); a.onClick(m); });
          menu.append(item);
        }
        fl.reposition();
        (menu.firstElementChild as HTMLElement | null)?.focus();
      });
      bar.append(more);
    }
    return bar;
  };

  /** Долгое нажатие (телефон) показывает полоску; касание в другом месте скрывает. */
  let pressTimer = 0;
  let toolsEl: HTMLElement | null = null;
  const hideTools = () => { toolsEl?.classList.remove('is-tools'); toolsEl = null; };
  list.addEventListener('pointerdown', (e) => {
    const target = e.target as HTMLElement;
    const msg = target.closest<HTMLElement>('.b24-chat-msg');
    if (toolsEl && (!msg || msg !== toolsEl) && !target.closest('.b24-chat-msg__tools')) hideTools();
    if (options.messageMenu || e.pointerType !== 'touch' || !msg || !msg.querySelector('.b24-chat-msg__tools') || target.closest('a, button, audio')) return;
    clearTimeout(pressTimer);
    pressTimer = window.setTimeout(() => { hideTools(); msg.classList.add('is-tools'); toolsEl = msg; }, 450);
  });
  for (const ev of ['pointerup', 'pointercancel', 'pointermove']) list.addEventListener(ev, () => clearTimeout(pressTimer), { passive: true });
  list.addEventListener('contextmenu', (e) => { if (options.messageMenu) return; if (toolsEl || (e.target as HTMLElement).closest('.b24-chat-msg__bubble') && matchMedia('(pointer: coarse)').matches) e.preventDefault(); });

  const render = () => {
    toolsEl = null;
    more.hidden = !hasMore;
    if (!messages.length) {
      list.replaceChildren(h('div', { class: 'b24-chat-feed__empty' }, options.emptyText ?? t('Сообщений пока нет')));
      return;
    }
    const out: HTMLElement[] = [];
    let prev: ChatMessage | undefined;
    for (const m of messages) {
      const d = toDate(m.time);
      if (!options.flat && (!prev || dayNum(toDate(prev.time)) !== dayNum(d))) {
        out.push(h('div', { class: 'b24-chat-date', role: 'separator' }, h('span', {}, options.dayLabel ? options.dayLabel(d) : formatChatDay(d))));
        prev = undefined;
      }
      const el = buildMessage(m, prev);
      if (options.decorate) { try { options.decorate(m, el); } catch (err) { console.error('[airkit-for-b24] decorate:', err); } }
      out.push(el);
      prev = m;
    }
    list.replaceChildren(...out);
  };


  /* ── контекстное меню, двойной щелчок, режим выбора, закреплённое ── */
  const msgOf = (n: Element | null) => { const el = n?.closest<HTMLElement>('.b24-chat-msg'); return el ? messages.find((x) => x.id === el.dataset.id) : undefined; };
  let lastMsgEl: HTMLElement | null = null;
  list.addEventListener('pointerover', (e) => { const el = (e.target as HTMLElement).closest<HTMLElement>('.b24-chat-msg'); if (el) lastMsgEl = el; });
  const menuHandle = options.messageMenu
    ? contextMenu(list, (e, target) => {
      const m = msgOf(target);
      // выделен текст — оставляем меню браузера (копирование), выделение «Цитировать» — плашка у выделения
      if (!m || m.dir === 'system' || m.deleted || selecting || selectedIn(m.id) || target.closest('.b24-chat-msg__side, .b24-chat-msg__check')) return null;
      selSnap = null;
      void e;
      return menuItemsFor(m);
    }, { selector: '.b24-chat-msg__bubble' })
    : null;
  // Shift+F10 / клавиша меню: меню для сообщения в фокусе, под курсором или последнего
  const onMenuKey = (e: KeyboardEvent) => {
    if (!options.messageMenu || selecting || !((e.key === 'F10' && e.shiftKey) || e.key === 'ContextMenu')) return;
    const active = document.activeElement as HTMLElement | null;
    const el = (active && active !== root ? active.closest<HTMLElement>('.b24-chat-msg') : null) ?? (lastMsgEl && list.contains(lastMsgEl) ? lastMsgEl : null) ?? (list.querySelector<HTMLElement>('.b24-chat-msg:last-of-type'));
    const m = msgOf(el);
    if (!el || !m || m.dir === 'system' || m.deleted) return;
    e.preventDefault();
    const r = (el.querySelector('.b24-chat-msg__bubble') ?? el).getBoundingClientRect();
    openMenuAt(m, r.left + Math.min(40, r.width / 2), r.top + Math.min(24, r.height / 2));
  };
  root.addEventListener('keydown', onMenuKey);
  // двойной щелчок по пузырю — «Ответить»
  const dblReply = !!options.onReply && (options.replyOnDoubleClick ?? !!options.messageMenu);
  const dblTarget = (t0: Element) => !!t0.closest('.b24-chat-msg__bubble') && !t0.closest('a, button, audio, video, input, textarea, .b24-chat-msg__atts, .b24-chat-reaction, .b24-chat-reactions, .b24-chat-msg__reply, .b24-chat-msg__side, .b24-chat-msg__tools, .b24-chat-msg__error');
  if (dblReply) {
    list.addEventListener('mousedown', (e) => { if (e.detail > 1 && !selecting && dblTarget(e.target as Element)) e.preventDefault(); });
    list.addEventListener('dblclick', (e) => {
      const m = msgOf(e.target as Element);
      if (!m || m.dir === 'system' || m.deleted || selecting || !dblTarget(e.target as Element)) return;
      getSelection()?.removeAllRanges();
      options.onReply!(m);
    });
  }

  // клик по упоминанию
  list.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLElement>('.b24-chat-mention');
    if (!a || selecting) return;
    e.preventDefault();
    const m = msgOf(a);
    if (m && a.dataset.userId) options.onMentionClick?.(a.dataset.userId, m);
  });
  // режим выбора
  const selectedMsgs = () => messages.filter((x) => selected.has(x.id));
  const paintSel = () => {
    list.querySelectorAll<HTMLElement>('.b24-chat-msg[data-id]').forEach((el) => {
      const on = selected.has(el.dataset.id!);
      el.classList.toggle('is-selected', on);
      el.querySelector('.b24-chat-msg__check')?.setAttribute('aria-checked', String(on));
    });
    selBar.replaceChildren();
    if (!selecting) return;
    const n = selected.size;
    selBar.append(h('span', { class: 'b24-chat-selbar__count', 'aria-live': 'polite' }, t('Выбрано: {n}', { n })));
    for (const a of options.selectActions ?? []) {
      const b = h('button', { type: 'button', class: `b24-chat-selbar__btn${a.danger ? ' is-danger' : ''}`, 'data-id': a.id, disabled: n === 0 }, a.icon ? html(icon(a.icon, { size: 16 })) : '', h('span', {}, a.label));
      b.addEventListener('click', async () => {
        const r = await a.onClick(selectedMsgs());
        if (r !== false) handle.endSelect();
      });
      selBar.append(b);
    }
    const cancel = h('button', { type: 'button', class: 'b24-chat-selbar__btn b24-chat-selbar__cancel', 'data-id': 'cancel' }, t('Отмена'));
    cancel.addEventListener('click', () => handle.endSelect());
    selBar.append(cancel);
    options.onSelectChange?.(selectedMsgs());
  };
  list.addEventListener('click', (e) => {
    if (!selecting) return;
    const el = (e.target as HTMLElement).closest<HTMLElement>('.b24-chat-msg');
    if (!el || !el.dataset.id) return;
    e.preventDefault();
    e.stopPropagation();
    if (selected.has(el.dataset.id)) selected.delete(el.dataset.id); else selected.add(el.dataset.id);
    paintSel();
  }, true);
  const onSelKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); handle.endSelect(); } };

  // закреплённое сообщение / список закрепов
  const goPin = (p: ChatPinnedMessage) => {
    if (handle.scrollTo(p.id)) return;
    if (options.onPinnedClick) options.onPinnedClick(p.id);
    else if (options.onReplyClick) options.onReplyClick(p.id, messages.find((x) => x.id === p.id) ?? ({ id: p.id, dir: 'in', time: new Date() } as ChatMessage));
    else if (options.onLoadAround) void handle.jumpTo(p.id);
  };
  const paintPin = () => {
    pinBar.hidden = !pinList.length;
    pinBar.classList.toggle('has-list', pinMulti);
    pinBar.replaceChildren();
    if (!pinList.length) return;
    pinIndex = Math.min(pinIndex, pinList.length - 1);
    const p = pinList[pinIndex];
    const many = pinList.length > 1;
    const raw = (p.text ?? '').trim();
    const txt = (options.formatting ? toPlain(raw) : raw).replace(/\s+/g, ' ');
    const head = many ? `${t('Закреплённое сообщение')} ${pinIndex + 1} ${t('из')} ${pinList.length}` : t('Закреплённое сообщение');
    const body = h('button', { type: 'button', class: 'b24-chat-pinbar__body', title: t('Перейти к сообщению'), ...(p.color ? { style: `--b24-pin-color:${p.color}` } : {}) });
    if (pinMulti) {
      // вертикальный сегментированный индикатор: у каждого закрепа свой отрезок, текущий выделен цветом закрепа
      const seg = h('span', { class: 'b24-chat-pinbar__seg', 'aria-hidden': 'true' });
      const shown = Math.min(pinList.length, 6);
      const from = pinList.length <= shown ? 0 : Math.max(0, Math.min(pinIndex - Math.floor(shown / 2), pinList.length - shown));
      for (let i = from; i < from + shown; i++) seg.append(h('i', { class: i === pinIndex ? 'is-on' : '', ...(i === pinIndex && pinList[i].color ? { style: `background:${pinList[i].color}` } : {}) }));
      body.append(seg);
    }
    body.append(
      html(icon('pin', { size: 16 })),
      h('span', { class: 'b24-chat-pinbar__text' }, h('span', { class: 'b24-chat-pinbar__title' }, p.author ? `${head} · ${p.author}` : head), h('span', { class: 'b24-chat-pinbar__msg' }, txt)));
    if (p.color) (body.querySelector('svg') as SVGElement | null)?.style.setProperty('color', p.color);
    body.addEventListener('click', () => {
      if (pinMulti) {
        // список: onPinnedClick(id) — всегда, прокрутка — если сообщение уже в ленте; потом бар переходит к следующему закрепу
        handle.scrollTo(p.id);
        options.onPinnedClick?.(p.id);
        if (pinList.length > 1) { pinIndex = (pinIndex + 1) % pinList.length; paintPin(); }
        return;
      }
      goPin(p);
    });
    pinBar.append(body);
    if (pinMulti && options.onPinnedList) {
      const lb = h('button', { type: 'button', class: 'b24-chat-pinbar__x b24-chat-pinbar__list', 'aria-label': t('Список закрепов'), title: t('Список закрепов') }, html(icon('list', { size: 16 })));
      lb.addEventListener('click', () => options.onPinnedList!());
      pinBar.append(lb);
    }
    if ((p.canUnpin ?? options.canUnpin) && options.onUnpin) {
      const x = h('button', { type: 'button', class: 'b24-chat-pinbar__x', 'aria-label': t('Открепить'), title: t('Открепить') }, html(icon('close', { size: 14 })));
      x.addEventListener('click', () => options.onUnpin!(p.id));
      pinBar.append(x);
    }
  };
  /** значки 📌 в пузырях закреплённых сообщений, уже отрисованных в ленте */
  const markPins = () => {
    list.querySelectorAll('.b24-chat-msg__pin').forEach((e) => e.remove());
    // окантовка пузыря цветом закрепа: «для всех» — сплошная, «для себя» — пунктир; снимается вместе с открепом
    list.querySelectorAll<HTMLElement>('.b24-chat-msg.is-pinned').forEach((e) => { e.classList.remove('is-pinned', 'is-pinned-me'); e.style.removeProperty('--b24-pin-color'); });
    for (const p of pinList) {
      const msg = list.querySelector<HTMLElement>(`.b24-chat-msg[data-id="${CSS.escape(p.id)}"]`);
      if (!msg || msg.classList.contains('is-deleted')) continue;
      msg.classList.add('is-pinned');
      msg.classList.toggle('is-pinned-me', p.scope === 'me');
      if (p.color) msg.style.setProperty('--b24-pin-color', p.color);
      const meta = msg.querySelector<HTMLElement>('.b24-chat-msg__meta');
      if (meta && !meta.querySelector('.b24-chat-msg__pin')) meta.prepend(pinBadge(p));
    }
  };

  /** Перерисовка с якорем прокрутки: пришло сверху — остаёмся на месте, снизу — вниз, если были у низа. */
  const apply = (next: ChatMessage[]) => {
    const oldFirst = messages[0]?.id;
    const oldLast = messages[messages.length - 1]?.id;
    const wasEmpty = !messages.length;
    const atBottom = nearBottom();
    const fromBottom = root.scrollHeight - root.scrollTop;
    const prevTop = root.scrollTop;
    messages = next;
    render();
    const prepended = !wasEmpty && next.length && next[0].id !== oldFirst && next.some((m) => m.id === oldFirst);
    const appended = !wasEmpty && next.length && next[next.length - 1].id !== oldLast;
    const replaced = !wasEmpty && !next.some((m) => m.id === oldFirst || m.id === oldLast);
    if (wasEmpty || replaced) handle.scrollToBottom();
    else if (prepended && !appended) { root.scrollTop = root.scrollHeight - fromBottom; stick = false; }
    else if (appended && (atBottom || (next[next.length - 1].dir === 'out' || (next[next.length - 1].dir === 'note' && next[next.length - 1].mine !== false)))) handle.scrollToBottom(true);
    else root.scrollTop = prevTop;
  };

  const loadMore = async () => {
    if (loading || !hasMore || !options.onLoadMore) return;
    loading = true;
    more.disabled = true;
    more.classList.add('b24-btn--loading');
    try { await options.onLoadMore(); } finally {
      loading = false;
      more.disabled = false;
      more.classList.remove('b24-btn--loading');
    }
  };
  more.addEventListener('click', () => void loadMore());
  const loadNewer = async () => {
    if (loadingNewer || !hasNewer || !options.onLoadNewer) return;
    loadingNewer = true;
    newer.disabled = true;
    newer.classList.add('b24-btn--loading');
    try { await options.onLoadNewer(); } finally {
      loadingNewer = false;
      newer.disabled = false;
      newer.classList.remove('b24-btn--loading');
    }
  };
  newer.addEventListener('click', () => void loadNewer());
  // у верха ленты — подгружаем сами
  root.addEventListener('scroll', () => {
    // у низа — прилипаем; ушёл вверх сам (не наша прокрутка) — отлипаем
    if (nearBottom()) stick = true;
    else if (!programmatic) stick = false;
    if (root.scrollTop < 40 && hasMore && options.onLoadMore) void loadMore();
    if (hasNewer && !programmatic && nearBottom()) void loadNewer();
  }, { passive: true });
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { if (stick && !hasNewer) handle.scrollToBottom(); }) : null;
  let flashTimer = 0;
  const findEl = (id: string) => Array.from(list.children).find((c) => (c as HTMLElement).dataset.id === id) as HTMLElement | undefined;
  const around = (r: ChatAroundResult): { messages: ChatMessage[]; hasMore?: boolean; hasNewer?: boolean } => {
    if (Array.isArray(r)) return { messages: r };
    if ('message' in r) return { messages: [...(r.before ?? []), r.message, ...(r.after ?? [])], hasMore: r.hasMore, hasNewer: r.hasNewer };
    return r;
  };
  ro?.observe(list);
  ro?.observe(root); // поле ввода выросло и лента стала ниже — прижатая к низу остаётся прижатой

  render();
  requestAnimationFrame(() => handle.scrollToBottom());

  // «Цитировать» / «Копировать» рядом с выделенным текстом (только при onQuote)
  let quotePop: HTMLElement | null = null;
  let quoteInfo: { msg: ChatMessage; text: string } | null = null;
  const hideQuote = () => { quotePop?.remove(); quotePop = null; quoteInfo = null; };
  const showQuote = () => {
    if (!options.onQuote) return;
    const s = getSelection();
    const a = s && !s.isCollapsed && s.rangeCount ? textElOf(s.anchorNode) : null;
    const text = a && s && a === textElOf(s.focusNode) && root.contains(a) ? s.toString().trim() : '';
    const msg = text ? messages.find((x) => x.id === a!.closest<HTMLElement>('.b24-chat-msg')?.dataset.id) : undefined;
    if (!s || !msg) { hideQuote(); return; }
    quoteInfo = { msg, text };
    if (!quotePop) {
      const q = h('button', { type: 'button', class: 'b24-chat-quote-pop__btn', 'data-act': 'quote' }, html(icon('quote', { size: 14 })), t('Цитировать'));
      const c = h('button', { type: 'button', class: 'b24-chat-quote-pop__btn', 'data-act': 'copy' }, html(icon('copy', { size: 14 })), t('Копировать'));
      quotePop = h('div', { class: 'b24-root b24-chat-quote-pop', role: 'toolbar', 'aria-label': t('Выделенный текст') }, q, c);
      // клик не должен снимать выделение
      quotePop.addEventListener('mousedown', (e) => e.preventDefault());
      quotePop.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') e.preventDefault(); });
      quotePop.addEventListener('click', (e) => {
        const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
        const info = quoteInfo;
        if (!btn || !info) return;
        if (btn.dataset.act === 'quote') options.onQuote!(info.msg, info.text); else void copyText(info.text);
        getSelection()?.removeAllRanges();
        hideQuote();
      });
      document.body.append(quotePop);
      bringToFront(quotePop);
    }
    const rects = s.getRangeAt(0).getClientRects();
    const r = rects.length ? rects[rects.length - 1] : s.getRangeAt(0).getBoundingClientRect();
    const pw = quotePop.offsetWidth, ph = quotePop.offsetHeight;
    const coarse = matchMedia('(pointer: coarse)').matches;
    const vw = document.documentElement.clientWidth;
    const top = coarse || r.top - ph - 8 < 8 ? r.bottom + (coarse ? 44 : 8) : r.top - ph - 8;
    quotePop.style.left = `${Math.round(Math.max(8, Math.min(r.left + r.width / 2 - pw / 2, vw - pw - 8)))}px`;
    quotePop.style.top = `${Math.round(Math.max(8, top))}px`;
  };
  let selTimer = 0;
  const onSelectionChange = () => { if (!options.onQuote) return; clearTimeout(selTimer); selTimer = window.setTimeout(showQuote, 140); };
  if (options.onQuote) {
    document.addEventListener('selectionchange', onSelectionChange);
    root.addEventListener('scroll', hideQuote, { passive: true });
  }

  const handle: ChatFeedHandle = {
    element: root,
    setMessages: apply,
    append: (list2) => apply([...messages, ...list2]),
    prepend: (list2) => apply([...list2, ...messages]),
    update(id, patch) {
      const atBottom = nearBottom();
      const top = root.scrollTop;
      messages = messages.map((m) => (m.id === id ? { ...m, ...patch } : m));
      render();
      if (atBottom) handle.scrollToBottom(); else root.scrollTop = top;
    },
    setThread(id, thread) {
      const th = thread && thread.count > 0 ? thread : undefined;
      messages = messages.map((m) => (m.id === id ? { ...m, thread: th } : m));
      const el = findEl(id);
      const m = messages.find((x) => x.id === id);
      if (!el || !m) return;
      const atBottom = nearBottom();
      placeThread(el, m);
      if (atBottom) handle.scrollToBottom();
    },
    setHasMore(v) { hasMore = v; more.hidden = !v; },
    setTyping(text) {
      const at = nearBottom();
      const top = root.scrollTop;
      if (text) typing.replaceChildren(h('span', { class: 'b24-chat-typing__dots', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')), h('span', {}, text));
      else typing.replaceChildren();
      typing.hidden = !text;
      if (at) handle.scrollToBottom(); else root.scrollTop = top;
    },
    scrollTo(id, opts = {}) {
      const el = findEl(id);
      if (!el) return false;
      stick = false;
      programmatic = true;
      const rr = root.getBoundingClientRect();
      const er = el.getBoundingClientRect();
      const top = Math.max(0, root.scrollTop + (er.top - rr.top) - (root.clientHeight - er.height) / 2);
      root.scrollTo({ top, behavior: opts.smooth ? 'smooth' : 'auto' });
      const done = () => requestAnimationFrame(() => requestAnimationFrame(() => { programmatic = false; }));
      if (opts.smooth) setTimeout(done, 500); else done();
      if (opts.highlight !== false) {
        list.querySelectorAll('.is-flash').forEach((x) => x.classList.remove('is-flash'));
        void el.offsetWidth;
        el.classList.add('is-flash');
        clearTimeout(flashTimer);
        flashTimer = window.setTimeout(() => el.classList.remove('is-flash'), 2000);
      }
      return true;
    },
    async jumpTo(id, loader, opts) {
      if (handle.scrollTo(id, opts)) return true;
      const load = loader ?? options.onLoadAround;
      if (!load) return false;
      const r = around(await load(id));
      if (!r.messages.some((m) => m.id === id)) return false;
      messages = r.messages;
      if (r.hasMore !== undefined) handle.setHasMore(r.hasMore);
      if (r.hasNewer !== undefined) handle.setHasNewer(r.hasNewer);
      render();
      return handle.scrollTo(id, opts);
    },
    setBackground(bg) { paintBg(bg); },
    setHasNewer(v) { hasNewer = v; newer.hidden = !v; if (!v) stick = nearBottom(); },
    startSelect(firstId) {
      if (selecting) return;
      selecting = true;
      selected.clear();
      if (firstId) selected.add(firstId);
      hideTools();
      hideQuote();
      getSelection()?.removeAllRanges();
      root.classList.add('is-selecting');
      selBar.hidden = false;
      document.addEventListener('keydown', onSelKey);
      paintSel();
    },
    endSelect() {
      if (!selecting) return;
      selecting = false;
      selected.clear();
      root.classList.remove('is-selecting');
      selBar.hidden = true;
      document.removeEventListener('keydown', onSelKey);
      paintSel();
      options.onSelectChange?.([]);
    },
    getSelected: selectedMsgs,
    isSelecting: () => selecting,
    setPinned(p) {
      const prevId = pinList[pinIndex]?.id;
      pinMulti = Array.isArray(p);
      pinList = p ? (Array.isArray(p) ? p : [p]).map((x) => ({ ...x })) : [];
      const keep = pinList.findIndex((x) => x.id === prevId);
      pinIndex = keep >= 0 ? keep : 0;
      paintPin();
      markPins();
    },
    scrollToBottom(smooth = false) {
      stick = true;
      programmatic = true;
      root.scrollTo({ top: root.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
      // событие scroll приходит в следующем кадре — снимаем флаг после него
      const done = () => requestAnimationFrame(() => requestAnimationFrame(() => { programmatic = false; }));
      if (smooth) setTimeout(done, 400); else done();
    },
    isAtBottom: nearBottom,
    destroy() { ro?.disconnect(); bgRo?.disconnect(); menuHandle?.destroy(); document.removeEventListener('keydown', onSelKey); document.removeEventListener('selectionchange', onSelectionChange); clearTimeout(selTimer); hideQuote(); root.remove(); },
  };
  return handle;
}

/* ── Поле ответа ─────────────────────────────────────────── */

/** Вложение в поле ответа: чип с именем, размером и прогрессом загрузки. */
export interface ComposerAttachment {
  id: string;
  name: string;
  size?: number;
  /** mime файла: video/* — значок видео в чипе (без mime тип угадывается по расширению имени) */
  mime?: string;
  /** превью картинки */
  thumb?: string;
  /** загрузка 0–1; пока меньше 1 — отправка заблокирована; без поля — загружено */
  progress?: number;
  /** загрузка не удалась: текст ошибки, вложение в отправку не попадает */
  error?: string;
  data?: unknown;
}
/** Режим ответа: «Ответ клиенту» / «Скрытое сообщение» — переключатель над полем. */
export interface ChatComposerMode {
  id: string;
  label: string;
  /** note — жёлтое поле, как у заметок в ленте */
  tone?: 'note';
  /** подсказка в поле в этом режиме */
  placeholder?: string;
  disabled?: boolean;
  /** почему недоступен — в подсказке кнопки («Клиент ещё не написал») */
  disabledReason?: string;
}
export interface ChatSendContext {
  /** загруженные вложения (без ошибочных); после успешной отправки они убираются */
  attachments: ComposerAttachment[];
  /** id выбранного режима, если заданы modes; 'edit' — правка сообщения (startEdit), тогда есть editId */
  mode?: string;
  /** id правимого сообщения (mode: 'edit') */
  editId?: string;
  /** id сообщения, на которое отвечают (setReply); после отправки панель ответа сбрасывается */
  replyTo?: string;
  /** то же целиком: автор, текст, quote */
  reply?: ChatReplyDraft;
  /** id упомянутых (опция mentions): в text они уже заменены маркерами @[Имя Фамилия](user:ID) */
  mentions?: string[];
  /** отправить без звука (меню «Отправить» → sendMenu.silent или «Запланировать…» с галочкой) */
  silent?: boolean;
  /** важное сообщение (sendMenu.important → окно pickImportant): цвет подложки и требование подтверждения «Прочитал» */
  important?: { color: ChatImportantColor; ack: boolean };
  /** отложенная отправка: время, unix ms (sendMenu.schedule); сообщение нужно поставить в очередь на сервере, а не в ленту */
  scheduleAt?: number;
}
export interface ChatMentionCandidate { id: string; name: string; avatar?: string; caption?: string }
export interface ChatMentionsOptions {
  /** кандидаты по набранному после «@» запросу (пустая строка — сразу после «@») */
  load: (query: string) => Promise<ChatMentionCandidate[]>;
  /** символ вызова списка (по умолчанию «@») */
  trigger?: string;
}
/** пункты меню «Отправить»: important — «Важное сообщение…» (окно цвета и подтверждения → ctx.important); показывайте по правам и только в групповых чатах */
export interface ChatSendMenu { silent?: boolean; schedule?: boolean; important?: boolean }
/** полоса важного сообщения над полем ввода */
export interface ChatImportantBar {
  id: string;
  author?: string;
  text?: string;
  /** ключ палитры или CSS-цвет */
  color?: ChatImportantColor | string;
  /** ещё N неподтверждённых важных — подпись «ещё N» (устарело: используйте total) */
  more?: number;
  /** всего неподтверждённых важных, включая показанное: при total > 1 над полосой строка «Всего N важных сообщений» (вместо «ещё N») */
  total?: number;
  /** false — без кнопки «Прочитал» (подтверждение не требуется) */
  ack?: boolean;
}
/** Ответ в поле ввода: «↩ Ответ: Автор — текст…» над полем. quote: true — цитата выделенного фрагмента. */
export interface ChatReplyDraft { id: string; author?: string; text?: string; quote?: boolean }
export interface ChatQuickReply { text: string; /** подпись чипа и пункта меню вместо текста */ title?: string; folder?: string }
export interface ChatQuickFolder { name: string; items: Array<string | ChatQuickReply> }
export type ChatQuickReplies = Array<string | ChatQuickReply> | { folders: ChatQuickFolder[] };

export interface ChatComposerOptions {
  placeholder?: string;
  /** отправка: false или исключение — текст остаётся в поле. Можно отправить только файлы без текста (ctx.attachments) */
  onSend: (text: string, ctx: ChatSendContext) => void | boolean | Promise<void | boolean>;
  /** переключатель режима ответа над полем */
  modes?: ChatComposerMode[];
  mode?: string;
  onModeChange?: (mode: string) => void;
  /** крестик на чипе вложения (по умолчанию чип просто убирается) */
  onRemoveAttachment?: (attachment: ComposerAttachment) => void;
  /** куда можно бросать файлы: элемент (например .b24-chat__main — вся переписка) или функция; по умолчанию — само поле ответа */
  dropTarget?: HTMLElement | (() => HTMLElement | null);
  /** проверка файлов из скрепки, перетаскивания и вставки: размер в байтах, общее число вложений (с уже добавленными) */
  maxSize?: number;
  maxFiles?: number;
  /** файл отклонён проверкой; по умолчанию — тост. reason: 'size' | 'count' | 'type' */
  onReject?: (file: File, reason: 'size' | 'count' | 'type') => void;
  /** после успешной отправки убирать и чипы с ошибкой (по умолчанию они остаются) */
  clearFailedOnSend?: boolean;
  /** файлы из скрепки, перетаскивания на поле и вставки из буфера (Ctrl+V с картинкой): показывайте их через addAttachment и грузите сами */
  onAttach?: (files: File[]) => void;
  /** допустимые типы: «.pdf,image/*» — для скрепки, перетаскивания и вставки */
  accept?: string;
  /** быстрые ответы над полем: клик вставляет текст. Строки; объекты `{ text, title?, folder? }` (title — подпись чипа, folder — папка); или `{ folders: [{ name, items }] }`.
   *  Первая папка — чипами над полем, остальные — кнопка «Шаблоны» с подменю по папкам (и поиском, если шаблонов много) */
  quickReplies?: ChatQuickReplies;
  /** «Новый шаблон…» в меню «Шаблоны» (кнопка появляется, даже если папка одна) */
  onQuickReplyCreate?: () => void;
  /** «Все шаблоны…» в меню «Шаблоны» */
  onQuickReplyManage?: () => void;
  /** шаблоны коллекциями (вместо quickReplies): `{ collections: [{ id, name, starred? }], templates: [{ id, title, text, collections: [id…] }] }`.
   *  Над полем — чипы избранных коллекций (клик — список шаблонов), кнопка «Шаблоны» сразу открывает окно «Все шаблоны» */
  templates?: ChatTemplateData;
  /** чипы над полем вместо `starred` у коллекций: `{ id, name, count? }` */
  quickCollections?: ChatQuickCollection[];
  /** выбран шаблон (чип, окно «Все шаблоны»): текст уже вставлен в поле */
  onTemplatePick?: (id: string, template: ChatTemplate) => void;
  /** ★ у коллекции в окне «Все шаблоны»: показывать над полем ввода. Пришлите обновлённые данные через setTemplates / setQuickCollections */
  onCollectionStar?: (id: string, on: boolean) => void;
  /** карандаш «Изменить» у шаблона; форма — B24UI.templateForm */
  onTemplateEdit?: (id: string) => void;
  /** «Новый шаблон» (collectionId не задан) и «+ шаблон» у коллекции */
  onTemplateCreate?: (collectionId?: string) => void;
  /** «Переименовать» у коллекции */
  onCollectionRename?: (id: string) => void;
  /** «Удалить коллекцию» у коллекции в окне «Все шаблоны» (подтверждение — ваше; шаблоны остаются, уходят в другие коллекции или «Без коллекции») */
  onCollectionDelete?: (id: string) => void;
  /** «Новая коллекция» внизу окна «Все шаблоны» (имя спросите сами, потом setTemplates) */
  onCollectionCreate?: () => void;
  /** отправка по Enter (по умолчанию да; Shift+Enter — новая строка). false — по Ctrl/⌘+Enter */
  enterToSend?: boolean;
  disabled?: boolean;
  /** меню у кнопки «Отправить» (правый клик и долгое нажатие): «Отправить без звука» → ctx.silent, «Запланировать…» → окно pickSendTime → ctx.scheduleAt (+ silent). Без опции меню нет */
  sendMenu?: ChatSendMenu;
  /** полоса важного сообщения (setImportant): клик по тексту — перейти к сообщению */
  onImportantJump?: (id: string) => void;
  /** полоса важного сообщения: кнопка «Прочитал» (полосу снимаете сами — setImportant(следующее | null)) */
  onImportantAck?: (id: string) => void;
  /** клик по плашке «Запланировано: N» (setScheduled) — откройте список (createChatScheduledList) */
  onScheduledOpen?: () => void;
  /** причина, почему ответить нельзя («Диалог закрыт») — вместо поля */
  disabledText?: string;
  maxLength?: number;
  /** пользователь печатает: вызывается при вводе не чаще раза в 3 с — шлите «печатает» в канал */
  onTyping?: () => void;
  /** голосовые сообщения: кнопка микрофона на месте «Отправить», пока поле пустое и нет вложений; запись (MediaRecorder: audio/webm;codecs=opus, в Safari audio/mp4) → «Стоп» → прослушивание → «Отправить» / «Удалить» */
  voice?: boolean;
  /** отправка записи: blob, длительность в секундах, mime (например «audio/webm;codecs=opus»); false или исключение — запись остаётся для повторной отправки */
  onVoice?: (blob: Blob, durationSec: number, mime: string) => void | boolean | Promise<void | boolean>;
  /** максимальная длина записи, с (по умолчанию 300): по достижении запись останавливается и открывается предпрослушивание */
  maxVoiceSec?: number;
  /** @упоминания: при вводе «@» и букв над полем всплывает список (стрелки, Enter / Tab, Esc); вставляется «@Имя Фамилия », при отправке — маркер @[Имя Фамилия](user:ID) и ctx.mentions */
  mentions?: ChatMentionsOptions;
  /** черновик: текст поля сохраняется через общее хранилище кита (B24UI.setStorage / localStorage) под ключом «b24-draft:» + draftKey с задержкой ~400 мс и восстанавливается при создании; после отправки ключ очищается */
  draftKey?: string;
  /** черновик сохранён / очищен (text — пустая строка): показать «Черновик: …» в списке диалогов (ChatListItem.draft) */
  onDraftChange?: (text: string) => void;
  /** форматирование: Ctrl/⌘+B (**), +I (__), +Shift+X (~~), +E (`) оборачивают выделение маркерами (повторно — снимают); правый клик по выделению в поле — меню «Жирный / Курсив / Зачёркнутый / Код / Цитата» и «Вырезать / Копировать / Вставить»; кнопка «Aa» с панелью (formattingButton). Значение поля — с маркерами: для отправки используйте chatMarkup.toHtml / toPlain */
  formatting?: boolean;
  /** кнопка «Aa» с панелью форматирования рядом со скрепкой (по умолчанию да при formatting; false — только горячие клавиши и меню) */
  formattingButton?: boolean;
  /** ответ отменён пользователем (✕ или Esc в пустом поле); setReply(null) и отправка его не вызывают */
  onReplyCancel?: () => void;
  /** кнопка выбора эмодзи рядом со скрепкой: панель с «Частыми», разделами и поиском; вставка в позицию курсора */
  emoji?: boolean;
  /** стикеры: в панели эмодзи (emoji: true) вкладки «Эмодзи | Стикеры»; паки — массив или загрузка при первом открытии вкладки; клик по стикеру — onSticker(item, pack) и панель закрывается. Недавние — в хранилище кита ('b24-stickers:recent', до 20) */
  stickers?: StickersOptions;
  /** кнопка «Опрос» (значок chart) рядом со скрепкой; клик — onPoll (обычно открыть pollDialog() и отправить результат) */
  onPoll?: () => void;
}
export interface ChatComposerHandle {
  element: HTMLElement;
  /** контейнеры: превью вложений над полем и свои кнопки рядом со скрепкой */
  slots: { attachments: HTMLElement; actions: HTMLElement; quick: HTMLElement };
  focus(): void;
  getValue(): string;
  setValue(text: string): void;
  /** правка своего сообщения: плашка «Редактирование» над полем, текст в поле, курсор в конце; onSend получит mode: 'edit' и editId, вложения выключены */
  startEdit(message: { id: string; text: string }): void;
  /** выйти из правки (Esc или ✕): поле очищается (с draftKey — возвращается набранный до правки текст) */
  cancelEdit(): void;
  /** сохранённый черновик (после сброса отложенного сохранения); '' — нет */
  getDraft(): string;
  /** удалить сохранённый черновик (поле не трогает) */
  clearDraft(): void;
  /** голосовое: начать запись (как нажатие на микрофон) / отменить запись или предпрослушивание / идёт ли запись */
  startVoice(): void;
  cancelVoice(): void;
  isRecording(): boolean;
  /** панель «Ответ: Автор — текст…» над полем (с ✕), фокус в поле; null — убрать. onSend получит ctx.replyTo / ctx.reply */
  setReply(reply: ChatReplyDraft | null): void;
  getReply(): ChatReplyDraft | null;
  /** пользователь отменил ответ (то же, что ✕): панель убирается, вызывается onReplyCancel */
  cancelReply(): void;
  /** обернуть выделение маркерами разметки (как горячие клавиши) */
  format(kind: 'bold' | 'italic' | 'strike' | 'code' | 'quote'): void;
  /** id правимого сообщения или null */
  getEditing(): string | null;
  insert(text: string): void;
  /** чип вложения под полем; обновляйте прогресс через updateAttachment */
  addAttachment(a: ComposerAttachment): void;
  updateAttachment(id: string, patch: Partial<ComposerAttachment>): void;
  removeAttachment(id: string): void;
  getAttachments(): ComposerAttachment[];
  clearAttachments(): void;
  setMode(id: string): void;
  getMode(): string | undefined;
  /** сделать режим недоступным / доступным; reason — подсказка на кнопке */
  setModeDisabled(id: string, disabled: boolean, reason?: string): void;
  setDisabled(disabled: boolean, text?: string): void;
  /** плашка «Запланировано: N» над полем (клик — onScheduledOpen); 0 — скрыта */
  setScheduled(count: number): void;
  /** полоса важного сообщения над полем: цвет, «Важное · Автор», текст 1–2 строки (клик → onImportantJump), «Прочитал» (→ onImportantAck), «ещё N»; без крестика. null — убрать */
  setImportant(bar: ChatImportantBar | null): void;
  /** сменить пункты меню «Отправить» (например, «Важное сообщение…» только в групповых чатах); null — без меню */
  setSendMenu(menu: ChatSendMenu | null): void;
  setQuickReplies(list: ChatQuickReplies): void;
  /** обновить шаблоны и коллекции (открытое окно «Все шаблоны» перерисуется) */
  setTemplates(data: ChatTemplateData): void;
  /** обновить чипы избранных коллекций над полем */
  setQuickCollections(list: ChatQuickCollection[] | undefined): void;
  /** открыть окно «Все шаблоны» */
  openTemplates(): void;
  destroy(): void;
}

export function createChatComposer(host: HTMLElement, options: ChatComposerOptions): ChatComposerHandle {
  const enter = options.enterToSend !== false;
  const root = h('div', { class: 'b24-chat-composer' });
  const quick = h('div', { class: 'b24-chat-composer__quick', role: 'list', 'aria-label': t('Быстрые ответы') });
  const atts = h('div', { class: 'b24-chat-composer__attachments' });
  const input = h('textarea', { class: 'b24-chat-composer__input', rows: '1', placeholder: options.placeholder ?? t('Написать сообщение…'), title: enter ? t('Enter — отправить, Shift+Enter — новая строка') : t('Ctrl+Enter — отправить'), 'aria-label': t('Сообщение') });
  if (options.maxLength) input.maxLength = options.maxLength;
  const actions = h('div', { class: 'b24-chat-composer__actions' });
  const send = h('button', { type: 'button', class: 'b24-btn b24-btn--primary b24-btn--icon b24-chat-composer__send', 'aria-label': t('Отправить'), title: t('Отправить') }, html(icon('send')));
  const blocked = h('div', { class: 'b24-chat-composer__blocked', hidden: '' });
  const typeOk = (f: File) => {
    const rules = (options.accept ?? '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
    if (!rules.length) return true;
    const name = f.name.toLowerCase();
    const type = f.type.toLowerCase();
    return rules.some((r) => (r.startsWith('.') ? name.endsWith(r) : r.endsWith('/*') ? type.startsWith(r.slice(0, -1)) : type === r));
  };
  /** проверка размера, числа и типа; годные файлы — в onAttach, остальные — в onReject (по умолчанию тост) */
  const accept = (list: File[]) => {
    let room = options.maxFiles != null ? options.maxFiles - files.size : Infinity;
    const okList: File[] = [];
    for (const f of list) {
      const reason = !typeOk(f) ? 'type' : options.maxSize != null && f.size > options.maxSize ? 'size' : room <= 0 ? 'count' : null;
      if (!reason) { okList.push(f); room -= 1; continue; }
      if (options.onReject) options.onReject(f, reason);
      else toast(reason === 'size' ? t('Файл «{name}» больше {size}', { name: f.name, size: fmtSize(options.maxSize) }) : reason === 'count' ? t('Можно прикрепить не больше {n} файлов', { n: options.maxFiles ?? 0 }) : t('Файл «{name}» этого типа прикрепить нельзя', { name: f.name }), { type: 'warning' });
    }
    if (okList.length) options.onAttach!(okList);
  };
  if (options.onAttach) {
    const file = h('input', { type: 'file', multiple: true, hidden: '', accept: options.accept });
    const clip = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--icon b24-chat-composer__attach', 'aria-label': t('Прикрепить файл'), title: t('Прикрепить файл') }, html(icon('paperclip')));
    clip.addEventListener('click', () => file.click());
    file.addEventListener('change', () => { if (file.files?.length) accept(Array.from(file.files)); file.value = ''; });
    actions.append(clip, file);
  }
  const modesEl = h('div', { class: 'b24-chat-composer__modes', role: 'radiogroup', 'aria-label': t('Режим ответа') });
  const row = h('div', { class: 'b24-chat-composer__row' }, actions, input, send);
  const editBar = h('div', { class: 'b24-chat-composer__editing', hidden: '' });
  root.append(quick, modesEl, editBar, atts, row, blocked);
  host.append(root);
  const unResize = autoResize(input);

  /* вложения */
  const files = new Map<string, { a: ComposerAttachment; el: HTMLElement }>();
  let editId: string | null = null;
  const sending = new Set<string>();
  const uploading = (a: ComposerAttachment) => !a.error && a.progress != null && a.progress < 1;
  const ready = () => Array.from(files.values()).map((x) => x.a).filter((a) => !a.error && !uploading(a));
  let micShown = false;
  const sync = () => {
    const can = editId != null ? !!input.value.trim() : !!input.value.trim() || ready().length > 0;
    const wait = Array.from(files.values()).some((x) => uploading(x.a));
    const mic = !!options.voice && !!options.onVoice && !can && editId == null && !vs;
    if (mic !== micShown) {
      micShown = mic;
      send.classList.toggle('is-mic', mic);
      send.replaceChildren(html(icon(mic ? 'mic' : 'send')));
      send.setAttribute('aria-label', mic ? t('Записать голосовое сообщение') : t('Отправить'));
      send.title = mic ? t('Записать голосовое сообщение') : t('Отправить');
    }
    send.disabled = mic ? root.classList.contains('is-busy') || root.classList.contains('is-disabled') : !can || wait || root.classList.contains('is-busy') || root.classList.contains('is-disabled');
  };
  const fit = () => input.dispatchEvent(new Event('input'));
  const paintChip = (rec: { a: ComposerAttachment; el: HTMLElement }) => {
    const a = rec.a;
    const pct = a.progress != null ? Math.round(Math.max(0, Math.min(1, a.progress)) * 100) : 100;
    rec.el.className = `b24-chat-attchip${a.error ? ' is-error' : ''}${uploading(a) ? ' is-uploading' : ''}${sending.has(a.id) ? ' is-sending' : ''}`;
    const thumb = a.thumb ? h('img', { class: 'b24-chat-attchip__thumb', src: a.thumb, alt: '' }) : h('span', { class: 'b24-chat-attchip__icon' }, html(icon(/^video\//.test(a.mime ?? '') || /\.(mp4|mov|m4v|webm|mkv|avi|3gp)$/i.test(a.name) ? 'video' : /^image\//.test(a.mime ?? '') ? 'image' : 'file', { size: 18 })));
    const info = a.error ? a.error : uploading(a) ? `${pct}%` : fmtSize(a.size);
    const rm = h('button', { type: 'button', class: 'b24-chat-attchip__remove', 'aria-label': `${t('Убрать')} ${a.name}`, title: t('Убрать') }, html(icon('close', { size: 14 })));
    rm.addEventListener('click', () => { handle.removeAttachment(a.id); options.onRemoveAttachment?.(a); input.focus(); });
    const bar = uploading(a) ? h('span', { class: 'b24-chat-attchip__bar', role: 'progressbar', 'aria-valuenow': String(pct), 'aria-valuemin': '0', 'aria-valuemax': '100' }, h('i', { style: `width:${pct}%` })) : '';
    rec.el.replaceChildren(thumb, h('span', { class: 'b24-chat-attchip__body' }, h('span', { class: 'b24-chat-attchip__name' }, a.name), info ? h('span', { class: 'b24-chat-attchip__meta' }, info) : ''), rm, bar);
  };

  /* режимы ответа */
  const modeList = options.modes ?? [];
  let mode: string | undefined = options.mode ?? modeList.find((m) => !m.disabled)?.id;
  // два режима — одна круглая кнопка-глаз рядом с эмодзи (глаз: клиент видит / скрыто, цвет — по режиму); больше — переключатель над полем
  const modeBtn = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--icon b24-chat-composer__modebtn', hidden: '' }) as HTMLButtonElement;
  modeBtn.addEventListener('click', () => { const next = modeList.find((m) => m.id !== mode); if (next) handle.setMode(next.id); input.focus(); });
  const paintModes = () => {
    const single = modeList.length === 2;
    modesEl.hidden = modeList.length < 3;
    modeBtn.hidden = !single;
    const cur = modeList.find((m) => m.id === mode);
    root.classList.toggle('is-mode-note', cur?.tone === 'note');
    input.placeholder = cur?.placeholder ?? options.placeholder ?? t('Написать сообщение…');
    if (single && cur) {
      const next = modeList.find((m) => m.id !== cur.id)!;
      const hidden = cur.tone === 'note';
      modeBtn.classList.toggle('is-note', hidden);
      modeBtn.dataset.mode = cur.id;
      modeBtn.replaceChildren(html(icon(hidden ? 'eyeOff' : 'eye', { size: 20 })));
      modeBtn.disabled = !!next.disabled;
      modeBtn.setAttribute('aria-label', cur.label);
      modeBtn.setAttribute('aria-pressed', String(hidden));
      modeBtn.title = next.disabled ? (next.disabledReason ?? cur.label) : t('{cur}. Нажмите, чтобы выбрать: {next}', { cur: cur.label, next: next.label });
    }
    modesEl.replaceChildren(...modeList.map((m) => {
      const b = h('button', {
        type: 'button', role: 'radio', class: `b24-chat-composer__mode${m.tone === 'note' ? ' is-note' : ''}${m.id === mode ? ' is-active' : ''}`,
        'aria-checked': String(m.id === mode), 'data-mode': m.id, title: m.disabled ? m.disabledReason : undefined,
      }, m.tone === 'note' ? html(icon('lock', { size: 13 })) : '', m.label);
      b.disabled = !!m.disabled;
      b.addEventListener('click', () => handle.setMode(m.id));
      return b;
    }));
  };

  /* форматирование: Ctrl/⌘ + B, I, Shift+X, E и кнопка «Aa» с панелью */
  const fmtMarks = { bold: MARKERS.bold, italic: MARKERS.italic, strike: MARKERS.strike, code: MARKERS.code } as const;
  const wrapSel = (mark: string) => {
    const v = input.value;
    const s = input.selectionStart, e = input.selectionEnd, L = mark.length;
    const sel = v.slice(s, e);
    let from = s, to = e, rep: string, a: number, b: number;
    if (sel.length >= 2 * L && sel.startsWith(mark) && sel.endsWith(mark)) { rep = sel.slice(L, -L); a = s; b = s + rep.length; }
    else if (v.slice(s - L, s) === mark && v.slice(e, e + L) === mark) { from = s - L; to = e + L; rep = sel; a = from; b = from + sel.length; }
    else if (!sel) { rep = mark + mark; a = b = s + L; }
    else { rep = mark + sel + mark; a = s + L; b = s + L + sel.length; }
    input.focus();
    input.setSelectionRange(from, to);
    if (!document.execCommand('insertText', false, rep)) input.setRangeText(rep, from, to, 'end');
    input.setSelectionRange(a, b);
    fit();
  };
  let quoteFn = () => {};
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);
  const mod = mac ? '⌘' : 'Ctrl+';
  if (options.formatting) {
    const defs: Array<[keyof typeof fmtMarks, string, string, string]> = [
      ['bold', 'Жирный', `${mod}B`, '<b>B</b>'], ['italic', 'Курсив', `${mod}I`, '<i>I</i>'],
      ['strike', 'Зачёркнутый', `${mod}${mac ? '⇧' : 'Shift+'}X`, '<s>S</s>'], ['code', 'Код', `${mod}E`, '<code>&lt;/&gt;</code>'],
    ];
    const bar = h('div', { class: 'b24-chat-composer__fmt', role: 'toolbar', 'aria-label': t('Форматирование'), hidden: '' });
    if (options.formattingButton !== false) for (const [kind, label, key, glyph] of defs) {
      const b = h('button', { type: 'button', class: 'b24-chat-composer__fmt-btn', 'data-fmt': kind, 'aria-label': `${t(label)} (${key})`, title: `${t(label)} (${key})` }, html(glyph));
      b.addEventListener('mousedown', (e) => e.preventDefault());
      b.addEventListener('click', () => wrapSel(fmtMarks[kind]));
      bar.append(b);
    }
    if (options.formattingButton !== false) {
      const aa = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--icon b24-chat-composer__aa', 'aria-label': t('Форматирование'), title: t('Форматирование'), 'aria-pressed': 'false' }, 'Aa');
      aa.addEventListener('click', () => { bar.hidden = !bar.hidden; aa.setAttribute('aria-pressed', String(!bar.hidden)); input.focus(); });
      actions.append(aa);
      row.before(bar);
    }
    // правый клик по выделению в поле: форматирование и системные «Вырезать / Копировать / Вставить»; без выделения — меню браузера
    const insertAt = (rep: string, from: number, to: number, a: number, b: number) => {
      input.focus();
      input.setSelectionRange(from, to);
      if (!document.execCommand('insertText', false, rep)) input.setRangeText(rep, from, to, 'end');
      input.setSelectionRange(a, b);
      fit();
    };
    const quoteLines = () => {
      const v = input.value;
      const ls = v.lastIndexOf('\n', input.selectionStart - 1) + 1;
      let le = v.indexOf('\n', input.selectionEnd);
      if (le < 0) le = v.length;
      const lines = v.slice(ls, le).split('\n');
      const all = lines.every((l) => l.startsWith('> '));
      const rep = lines.map((l) => (all ? l.slice(2) : `> ${l}`)).join('\n');
      insertAt(rep, ls, le, ls, ls + rep.length);
    };
    quoteFn = quoteLines;
    const execClip = (cmd: 'cut' | 'copy') => { input.focus(); document.execCommand(cmd); };
    contextMenu(input, () => {
      if (input.selectionStart === input.selectionEnd) return null;
      const sc = (k: string) => `${mod}${k}`;
      return [
        { label: t('Жирный'), hint: sc('B'), onClick: () => wrapSel(fmtMarks.bold) },
        { label: t('Курсив'), hint: sc('I'), onClick: () => wrapSel(fmtMarks.italic) },
        { label: t('Зачёркнутый'), hint: sc(`${mac ? '⇧' : 'Shift+'}X`), onClick: () => wrapSel(fmtMarks.strike) },
        { label: t('Код'), hint: sc('E'), onClick: () => wrapSel(fmtMarks.code) },
        { label: t('Цитата'), onClick: quoteLines },
        { separator: true },
        { label: t('Вырезать'), hint: sc('X'), onClick: () => execClip('cut') },
        { label: t('Копировать'), hint: sc('C'), onClick: () => execClip('copy') },
        { label: t('Вставить'), hint: sc('V'), onClick: () => { void navigator.clipboard?.readText().then((txt) => { input.focus(); if (!document.execCommand('insertText', false, txt)) input.setRangeText(txt, input.selectionStart, input.selectionEnd, 'end'); fit(); }).catch(() => {}); } },
      ];
    }, { keepNativeOnInputs: false, longPress: 0 });
    input.addEventListener('keydown', (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const kind = e.code === 'KeyB' && !e.shiftKey ? 'bold' : e.code === 'KeyI' && !e.shiftKey ? 'italic' : e.code === 'KeyX' && e.shiftKey ? 'strike' : e.code === 'KeyE' && !e.shiftKey ? 'code' : null;
      if (!kind) return;
      e.preventDefault();
      wrapSel(fmtMarks[kind]);
    });
  }

  /* панель ответа над полем */
  let reply: ChatReplyDraft | null = null;
  const replyBar = h('div', { class: 'b24-chat-composer__reply-bar', hidden: '' });
  editBar.after(replyBar);
  const setReplyInner = (r: ChatReplyDraft | null) => {
    reply = r ? { ...r } : null;
    replyBar.hidden = !r;
    root.classList.toggle('is-replying', !!r);
    if (!r) { replyBar.replaceChildren(); return; }
    const cut = (r.text ?? '').replace(/\s+/g, ' ').trim();
    const x = h('button', { type: 'button', class: 'b24-chat-composer__reply-x', 'aria-label': t('Отменить ответ'), title: t('Отменить ответ') }, html(icon('close', { size: 14 })));
    x.addEventListener('click', () => { handle.cancelReply(); });
    replyBar.replaceChildren(
      html(icon(r.quote ? 'quote' : 'reply', { size: 16 })),
      h('span', { class: 'b24-chat-composer__reply-body' }, h('span', { class: 'b24-chat-composer__reply-title' }, r.author ? t(r.quote ? 'Цитата {author}' : 'Ответ для {author}', { author: r.author }) : r.quote ? t('Цитата') : t('Ответ')), h('span', { class: 'b24-chat-composer__reply-text' }, cut.length > 140 ? `${cut.slice(0, 140)}…` : cut)),
      x,
    );
  };

  /* упоминания: в поле — «@Имя Фамилия», при отправке — маркер @[Имя Фамилия](user:ID) */
  const mentionCfg = options.mentions;
  const trigger = mentionCfg?.trigger ?? '@';
  const mentioned: Array<{ id: string; name: string }> = [];
  const withMentions = (text: string): { text: string; ids: string[] } => {
    const ids: string[] = [];
    /* длинные имена первыми: «Администратор доставки» не размечается как «Администратор» + « доставки»;
       все вхождения; отметки, которых нет в тексте, не попадают в ids */
    const list = mentioned.filter((mm, i) => mentioned.findIndex((x) => x.name === mm.name) === i).sort((a, b) => b.name.length - a.name.length);
    const parts: Array<string | { id: string; name: string }> = [text];
    for (const mm of list) {
      const needle = trigger + mm.name;
      for (let k = 0; k < parts.length; k++) {
        const seg = parts[k];
        if (typeof seg !== 'string') continue;
        let from = 0;
        let i: number;
        while ((i = seg.indexOf(needle, from)) >= 0) {
          const next = seg[i + needle.length];
          if (next === undefined || /[\s.,;:!?)\]]/.test(next)) {
            parts.splice(k, 1, seg.slice(0, i), { id: mm.id, name: mm.name }, seg.slice(i + needle.length));
            if (!ids.includes(mm.id)) ids.push(mm.id);
            k++;
            break;
          }
          from = i + 1;
        }
      }
    }
    return { text: parts.map((p) => (typeof p === 'string' ? p : mentionMarker(p.name, p.id))).join(''), ids };
  };
  /* черновик */
  const dKey = options.draftKey ? `b24-draft:${options.draftKey}` : null;
  let dTimer = 0;
  let silent = false;
  let stash = '';
  const saveDraft = () => {
    clearTimeout(dTimer);
    dTimer = 0;
    if (!dKey || editId != null) return;
    const v = input.value;
    if (v.trim()) { storageSet(dKey, v); storageSet(`${dKey}:m`, mentioned.length ? JSON.stringify(mentioned) : null); }
    else { storageSet(dKey, null); storageSet(`${dKey}:m`, null); }
    options.onDraftChange?.(v.trim() ? v : '');
  };
  const dropDraft = () => {
    clearTimeout(dTimer);
    dTimer = 0;
    if (!dKey) return;
    if (storageGet(dKey) != null || mentioned.length) { storageSet(dKey, null); storageSet(`${dKey}:m`, null); options.onDraftChange?.(''); }
  };

  const submit = async (extra?: { silent?: boolean; scheduleAt?: number; important?: { color: ChatImportantColor; ack: boolean } }) => {
    const text = input.value.trim();
    const atts = editId != null ? [] : ready();
    const mm = mentionCfg ? withMentions(text) : { text, ids: [] as string[] };
    if ((!text && !atts.length) || root.classList.contains('is-busy') || root.classList.contains('is-disabled')) return;
    if (editId == null && Array.from(files.values()).some((x) => uploading(x.a))) return;
    root.classList.add('is-busy');
    sync();
    const sendingIds = new Set(atts.map((a) => a.id));
    sendingIds.forEach((id) => { sending.add(id); const rec = files.get(id); if (rec) paintChip(rec); });
    let ok = false;
    try {
      const r = await options.onSend(mm.text, editId != null ? { attachments: [], mode: 'edit', editId, ...(mm.ids.length ? { mentions: mm.ids } : {}) } : { attachments: atts, mode, ...(reply ? { replyTo: reply.id, reply: { ...reply } } : {}), ...(mm.ids.length ? { mentions: mm.ids } : {}), ...(extra?.silent ? { silent: true } : {}), ...(extra?.scheduleAt != null ? { scheduleAt: extra.scheduleAt } : {}), ...(extra?.important ? { important: extra.important } : {}) });
      ok = r !== false;
      if (ok && editId != null) { handle.cancelEdit(); }
      else if (ok) {
        input.value = ''; fit();
        mentioned.length = 0;
        dropDraft();
        setReplyInner(null);
        atts.forEach((a) => handle.removeAttachment(a.id));
        if (options.clearFailedOnSend) Array.from(files.values()).filter((x) => x.a.error).forEach((x) => handle.removeAttachment(x.a.id));
      }
    } finally {
      // отправка не удалась: вложения снова доступны, «прогресс отправки», выставленный вашим кодом, снимаем
      if (!ok) sendingIds.forEach((id) => { const rec = files.get(id); if (rec && rec.a.progress != null && rec.a.progress < 1 && !rec.a.error) { rec.a = { ...rec.a, progress: undefined }; paintChip(rec); } });
      sendingIds.forEach((id) => { sending.delete(id); const rec = files.get(id); if (rec) paintChip(rec); });
      root.classList.remove('is-busy');
      sync();
      input.focus();
    }
  };

  let lastTyping = 0;
  input.addEventListener('input', () => {
    sync();
    if (silent || !options.onTyping || !input.value) return;
    const now = Date.now();
    if (now - lastTyping >= 3000) { lastTyping = now; try { options.onTyping(); } catch (err) { console.error('[airkit-for-b24] onTyping:', err); } }
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && editId != null) { e.preventDefault(); e.stopPropagation(); handle.cancelEdit(); return; }
    if (e.key === 'Escape' && reply && !input.value) { e.preventDefault(); e.stopPropagation(); handle.cancelReply(); return; }
    if (e.key !== 'Enter' || e.isComposing) return;
    const mod = e.ctrlKey || e.metaKey;
    if (enter ? !e.shiftKey && !mod : mod) { e.preventDefault(); void submit(); }
  });
  send.addEventListener('click', () => { if (send.classList.contains('is-mic')) void startVoice(); else void submit(); });

  /* меню «Отправить»: без звука / запланировать; плашка «Запланировано: N» */
  const normMenu = (x?: ChatSendMenu | null) => (x && (x.silent || x.schedule || x.important) ? { ...x } : null);
  let sm = normMenu(options.sendMenu);
  const canSendMenu = () => !!sm && editId == null && !send.classList.contains('is-mic') && !send.disabled;
  const sendMenuItems = (): ContextMenuItem[] => [
    ...(sm?.silent ? [{ label: t('Отправить без звука'), icon: 'bellOff' as const, onClick: () => { void submit({ silent: true }); } }] : []),
    ...(sm?.schedule ? [{ label: t('Запланировать…'), icon: 'clock' as const, onClick: () => { void pickSendTime().then((r) => { if (r) void submit({ scheduleAt: r.at, ...(r.silent ? { silent: true } : {}) }); }); } }] : []),
    ...(sm?.important ? [{ label: t('Важное сообщение…'), icon: 'megaphone' as const, onClick: () => { void pickImportant().then((r) => { if (r) void submit({ important: r }); }); } }] : []),
  ];
  let sendMenuHandle: ContextMenuHandle | null = null;
  const bindSendMenu = () => { if (sm && !sendMenuHandle) sendMenuHandle = contextMenu(send, () => (canSendMenu() ? sendMenuItems() : null), { longPress: 600 }); };
  bindSendMenu();
  const schedBar = h('button', { type: 'button', class: 'b24-chat-composer__scheduled', hidden: '' }) as HTMLButtonElement;
  root.insertBefore(schedBar, atts);
  /* полоса важного сообщения (setImportant) — над всем остальным */
  const impBar = h('div', { class: 'b24-chat-composer__important', hidden: '', role: 'region', 'aria-label': t('Важное сообщение') });
  root.prepend(impBar);
  const impTotal = h('div', { class: 'b24-chat-composer__imp-total', hidden: '' });
  impBar.before(impTotal);
  schedBar.addEventListener('click', () => options.onScheduledOpen?.());

  /* голосовые сообщения: микрофон вместо «Отправить», запись → предпрослушивание → отправка */
  const voiceOn = !!options.voice && !!options.onVoice;
  const voiceBox = h('div', { class: 'b24-chat-composer__voice', hidden: '', role: 'group', 'aria-label': t('Голосовое сообщение') });
  row.after(voiceBox);
  type VoiceState = { stream: MediaStream; rec: MediaRecorder; chunks: Blob[]; t0: number; timer: number; meter: ReturnType<typeof createMicMeter> | null; url: string | null; blob: Blob | null; dur: number; cancelled: boolean; mime: string };
  let vs: VoiceState | null = null;
  const pickMime = () => ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported?.(m)) ?? '';
  const voiceCleanup = () => {
    document.removeEventListener('keydown', onVoiceKey);
    const v = vs;
    vs = null;
    if (v) {
      clearInterval(v.timer);
      v.meter?.destroy();
      v.stream.getTracks().forEach((tr) => tr.stop());
      if (v.url) URL.revokeObjectURL(v.url);
    }
    voiceBox.hidden = true;
    voiceBox.replaceChildren();
    root.classList.remove('is-voice');
    sync();
  };
  const voiceBtn = (cls: string, ic: IconName, label: string, fn: () => void) => {
    const b = h('button', { type: 'button', class: `b24-chat-composer__voice-btn ${cls}`, 'aria-label': label, title: label }, html(icon(ic, { size: 18 })));
    b.addEventListener('click', fn);
    return b;
  };
  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const showPreview = () => {
    const v = vs;
    if (!v || !v.blob) return;
    v.url = URL.createObjectURL(v.blob);
    voiceBox.replaceChildren();
    const trash = voiceBtn('is-danger', 'trash', t('Удалить'), () => handle.cancelVoice());
    const player = h('div', { class: 'b24-chat-composer__voice-player' });
    createAudioPlayer(player, { src: v.url, duration: v.dur, compact: true, speeds: [1], preload: 'auto', label: t('Голосовое сообщение') });
    const sendBtn = h('button', { type: 'button', class: 'b24-btn b24-btn--primary b24-btn--icon b24-chat-composer__voice-send', 'aria-label': t('Отправить'), title: t('Отправить') }, html(icon('send')));
    sendBtn.addEventListener('click', async () => {
      if (!v.blob || sendBtn.disabled) return;
      sendBtn.disabled = true;
      trash.disabled = true;
      let ok = false;
      try { const r = await options.onVoice!(v.blob, Math.max(1, Math.round(v.dur)), v.blob.type || v.mime); ok = r !== false; } catch (err) { console.error('[airkit-for-b24] onVoice:', err); }
      if (ok) voiceCleanup(); else { sendBtn.disabled = false; trash.disabled = false; }
    });
    voiceBox.append(trash, player, sendBtn);
    sendBtn.focus();
  };
  const showRecording = () => {
    const v = vs!;
    voiceBox.hidden = false;
    root.classList.add('is-voice');
    voiceBox.replaceChildren();
    const timerEl = h('span', { class: 'b24-chat-composer__voice-time', role: 'timer', 'aria-live': 'off' }, '0:00');
    const meterHost = h('div', { class: 'b24-chat-composer__voice-meter' });
    voiceBox.append(
      voiceBtn('is-danger', 'trash', t('Отменить запись'), () => handle.cancelVoice()),
      h('span', { class: 'b24-chat-composer__voice-dot', 'aria-hidden': 'true' }), timerEl, meterHost,
      voiceBtn('is-stop', 'stop', t('Остановить запись'), () => stopVoice()),
    );
    voiceBox.querySelector<HTMLElement>('.is-stop')?.focus();
    v.meter = createMicMeter(meterHost, { bars: 18, label: t('Уровень микрофона') });
    v.meter.connect(v.stream);
    const max = options.maxVoiceSec ?? 300;
    v.timer = window.setInterval(() => {
      const sec = (Date.now() - v.t0) / 1000;
      timerEl.textContent = mmss(sec);
      if (sec >= max) stopVoice();
    }, 200);
  };
  const stopVoice = () => {
    const v = vs;
    if (!v || v.rec.state === 'inactive') return;
    clearInterval(v.timer);
    v.dur = Math.min((Date.now() - v.t0) / 1000, options.maxVoiceSec ?? 300);
    v.rec.stop();
  };
  const startVoice = async () => {
    if (!voiceOn || vs || root.classList.contains('is-busy') || root.classList.contains('is-disabled')) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { toast(t('Запись голоса недоступна в этом браузере'), { type: 'warning' }); return; }
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { toast(t('Нет доступа к микрофону'), { type: 'danger' }); return; }
    const mime = pickMime();
    let rec: MediaRecorder;
    try { rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined); } catch { stream.getTracks().forEach((tr) => tr.stop()); toast(t('Запись голоса недоступна в этом браузере'), { type: 'warning' }); return; }
    const v: VoiceState = { stream, rec, chunks: [], t0: Date.now(), timer: 0, meter: null, url: null, blob: null, dur: 0, cancelled: false, mime: rec.mimeType || mime };
    vs = v;
    rec.ondataavailable = (e) => { if (e.data && e.data.size) v.chunks.push(e.data); };
    rec.onstop = () => {
      v.meter?.destroy();
      v.meter = null;
      v.stream.getTracks().forEach((tr) => tr.stop());
      if (v.cancelled || vs !== v) return;
      if (v.dur < 0.6 || !v.chunks.length) { voiceCleanup(); return; }   // случайное нажатие
      v.blob = new Blob(v.chunks, { type: rec.mimeType || v.mime || 'audio/webm' });
      showPreview();
    };
    rec.start(250);
    showRecording();
    document.addEventListener('keydown', onVoiceKey);
    sync();
  };
  // Esc отменяет запись и предпрослушивание, где бы ни был фокус (кнопка «Отправить» при записи скрыта)
  const onVoiceKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && vs && !e.defaultPrevented) { e.preventDefault(); handle.cancelVoice(); } };
  // слушатель на document живёт только пока идёт запись (ставится в showRecording, снимается в voiceCleanup)

  /* упоминания: список над полем */
  const mList = h('div', { class: 'b24-chat-mention-list', role: 'listbox', 'aria-label': t('Упомянуть'), hidden: '' });
  let mItems: Array<{ id: string; name: string; avatar?: string; caption?: string }> = [];
  let mActive = 0;
  let mToken: { start: number; end: number; query: string } | null = null;
  let mSeq = 0;
  let mTimer = 0;
  const mClose = () => { mSeq++; clearTimeout(mTimer); mToken = null; mItems = []; mList.hidden = true; mList.replaceChildren(); };
  const mPaint = () => {
    mList.replaceChildren(...mItems.map((it, i) => {
      const b = h('button', { type: 'button', role: 'option', class: `b24-chat-mention-list__item${i === mActive ? ' is-active' : ''}`, 'aria-selected': String(i === mActive), 'data-id': it.id },
        html(avatarHtml(it.name, it.avatar, 'xs')), h('span', { class: 'b24-chat-mention-list__name' }, it.name), it.caption ? h('span', { class: 'b24-chat-mention-list__caption' }, it.caption) : '');
      b.addEventListener('mousedown', (e) => e.preventDefault());
      b.addEventListener('click', () => mPick(i));
      return b;
    }));
    mList.hidden = !mItems.length;
    mList.querySelector('.is-active')?.scrollIntoView({ block: 'nearest' });
  };
  const mPick = (i: number) => {
    const it = mItems[i];
    const tok = mToken;
    if (!it || !tok) return;
    const ins = `${trigger}${it.name} `;
    input.focus();
    input.setSelectionRange(tok.start, tok.end);
    if (!document.execCommand('insertText', false, ins)) input.setRangeText(ins, tok.start, tok.end, 'end');
    if (!mentioned.some((x) => x.id === it.id && x.name === it.name)) mentioned.push({ id: it.id, name: it.name });
    mClose();
    fit();
  };
  const mUpdate = () => {
    if (!mentionCfg) return;
    const pos = input.selectionStart;
    if (input.selectionEnd !== pos) { mClose(); return; }
    const esc = trigger.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const m = new RegExp(`(?:^|\\s)${esc}([^\\s]*(?: [^\\s]*)?)$`).exec(input.value.slice(0, pos));
    if (!m) { mClose(); return; }
    const query = m[1];
    mToken = { start: pos - query.length - trigger.length, end: pos, query };
    clearTimeout(mTimer);
    const my = ++mSeq;
    mTimer = window.setTimeout(async () => {
      let list: typeof mItems = [];
      try { list = await mentionCfg.load(query); } catch (err) { console.error('[airkit-for-b24] mentions.load:', err); }
      if (my !== mSeq || !mToken) return;
      mItems = list.slice(0, 8);
      mActive = 0;
      mPaint();
    }, 120);
  };
  if (mentionCfg) {
    root.append(mList);
    input.addEventListener('input', () => { if (!silent) mUpdate(); });
    input.addEventListener('click', mUpdate);
    input.addEventListener('keyup', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home' || e.key === 'End') mUpdate(); });
    input.addEventListener('blur', () => { window.setTimeout(mClose, 150); });
    input.addEventListener('keydown', (e) => {
      if (mList.hidden || !mItems.length) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopImmediatePropagation(); mActive = (mActive + (e.key === 'ArrowDown' ? 1 : -1) + mItems.length) % mItems.length; mPaint(); }
      else if ((e.key === 'Enter' || e.key === 'Tab') && !e.isComposing) { e.preventDefault(); e.stopImmediatePropagation(); mPick(mActive); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); mClose(); }
    }, true);
  }
  // черновик: сохраняется через 400 мс после ввода; восстанавливается при создании
  if (dKey) {
    input.addEventListener('input', () => { if (silent || editId != null) return; clearTimeout(dTimer); dTimer = window.setTimeout(saveDraft, 400); });
    const d = storageGet(dKey);
    if (d) {
      silent = true;
      input.value = d;
      try { const ms = JSON.parse(storageGet(`${dKey}:m`) ?? '[]'); if (Array.isArray(ms)) for (const x of ms) if (x && typeof x.id === 'string' && typeof x.name === 'string') mentioned.push({ id: x.id, name: x.name }); } catch { /* повреждённые отметки — упоминания без id */ }
      fit();
      silent = false;
      options.onDraftChange?.(d);
    }
  }
  const dropCleanup: Array<() => void> = [];
  if (options.onAttach) {
    const hasFiles = (e: DragEvent) => !!e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files');
    const target = (typeof options.dropTarget === 'function' ? options.dropTarget() : options.dropTarget) ?? root;
    let depth = 0;
    const mark = (on: boolean) => { root.classList.toggle('is-dragover', on); if (target !== root) target.classList.toggle('b24-chat-dropzone-active', on); };
    const on = <K extends keyof HTMLElementEventMap>(type: K, fn: (e: HTMLElementEventMap[K]) => void) => {
      target.addEventListener(type, fn as EventListener);
      dropCleanup.push(() => target.removeEventListener(type, fn as EventListener));
    };
    on('dragenter', (e) => { if (hasFiles(e as DragEvent)) { depth += 1; mark(true); } });
    on('dragover', (e) => { if (hasFiles(e as DragEvent)) e.preventDefault(); });
    on('dragleave', () => { depth = Math.max(0, depth - 1); if (!depth) mark(false); });
    on('drop', (e) => {
      depth = 0;
      mark(false);
      if (!hasFiles(e as DragEvent) || root.classList.contains('is-disabled')) return;
      e.preventDefault();
      const list = Array.from((e as DragEvent).dataTransfer!.files);
      if (list.length) accept(list);
    });
    // вставка картинки или файла из буфера; обычный текст вставляется как всегда
    input.addEventListener('paste', (e) => {
      const list = Array.from(e.clipboardData?.files ?? []);
      if (!list.length || e.clipboardData?.getData('text/plain')) return;
      e.preventDefault();
      accept(list);
    });
  }

  const normQuick = (list: ChatQuickReplies | undefined): Array<{ name: string; items: Array<{ text: string; title: string }> }> => {
    const item = (x: string | ChatQuickReply) => (typeof x === 'string' ? { text: x, title: x } : { text: x.text, title: x.title ?? x.text });
    if (!list) return [];
    if (!Array.isArray(list)) return list.folders.map((f) => ({ name: f.name, items: f.items.map(item) })).filter((f) => f.items.length);
    const out: Array<{ name: string; items: Array<{ text: string; title: string }> }> = [];
    for (const x of list) {
      const name = typeof x === 'string' ? '' : x.folder ?? '';
      let f = out.find((o) => o.name === name);
      if (!f) { f = { name, items: [] }; out.push(f); }
      f.items.push(item(x));
    }
    return out;
  };
  const SEARCH_FROM = 8;
  const openTemplates = (anchor: HTMLElement, folders: ReturnType<typeof normQuick>, everything: ReturnType<typeof normQuick>) => {
    const r = anchor.getBoundingClientRect();
    const all = everything.flatMap((f) => f.items.map((it) => ({ ...it, folder: f.name })));
    let close = () => {};
    const pick = (text: string) => { close(); handle.insert(text); };
    const menu: ContextMenuItem[] = [];
    if (all.length >= SEARCH_FROM) {
      menu.push({
        content: () => {
          const box = h('div', { class: 'b24-chat-composer__tpl-search' });
          const inp = h('input', { type: 'search', class: 'b24-input b24-input--sm', placeholder: t('Поиск шаблона'), 'aria-label': t('Поиск шаблона') }) as HTMLInputElement;
          const res = h('div', { class: 'b24-chat-composer__tpl-results', role: 'listbox' });
          inp.addEventListener('input', () => {
            const q = inp.value.trim().toLowerCase();
            const found = q ? all.filter((x) => x.title.toLowerCase().includes(q) || x.text.toLowerCase().includes(q)).slice(0, 8) : [];
            res.replaceChildren(...(found.length ? found.map((x) => {
              const b = h('button', { type: 'button', class: 'b24-chat-composer__tpl-result', role: 'option', title: x.text }, h('span', {}, x.title), x.folder ? h('small', {}, x.folder) : '');
              b.addEventListener('click', () => pick(x.text));
              return b;
            }) : q ? [h('div', { class: 'b24-chat-composer__tpl-empty' }, t('Ничего не найдено'))] : []));
          });
          inp.addEventListener('keydown', (e) => { if (e.key !== 'Escape') e.stopPropagation(); });
          box.append(inp, res);
          requestAnimationFrame(() => inp.focus());
          return box;
        },
      }, { separator: true });
    }
    for (const f of folders) {
      const entries = f.items.map((it) => ({ label: it.title.length > 48 ? `${it.title.slice(0, 47)}…` : it.title, hint: undefined, onClick: () => pick(it.text) }));
      if (folders.length === 1 || !f.name) menu.push(...entries);
      else menu.push({ label: f.name, icon: 'folder', children: entries });
    }
    if (options.onQuickReplyCreate || options.onQuickReplyManage) {
      menu.push({ separator: true });
      if (options.onQuickReplyCreate) menu.push({ label: t('Новый шаблон…'), icon: 'plus', onClick: () => options.onQuickReplyCreate!() });
      if (options.onQuickReplyManage) menu.push({ label: t('Все шаблоны…'), icon: 'settings', onClick: () => options.onQuickReplyManage!() });
    }
    close = openContextMenu(r.left, r.top - 4, menu);
  };
  const setQuick = (list: ChatQuickReplies) => {
    const folders = normQuick(list);
    const chips = folders[0]?.items ?? [];
    const rest = folders.slice(1);
    const nodes: HTMLElement[] = [];
    // кнопка «Шаблоны»: остальные папки (и «Новый шаблон…», «Все шаблоны…») в меню
    if (rest.length || options.onQuickReplyCreate || options.onQuickReplyManage) {
      const b = h('button', { type: 'button', class: 'b24-chat-composer__reply b24-chat-composer__reply--folders', 'aria-haspopup': 'menu' }, t('Шаблоны'), html(icon('chevronDown', { size: 12 })));
      b.addEventListener('click', () => openTemplates(b, rest, folders));
      nodes.push(b);
    }
    for (const it of chips) {
      const b = h('button', { type: 'button', class: 'b24-chat-composer__reply', role: 'listitem', title: it.text }, it.title);
      b.addEventListener('click', () => handle.insert(it.text));
      nodes.push(b);
    }
    quick.replaceChildren(...nodes);
    quick.hidden = !nodes.length;
  };
  setQuick(options.quickReplies ?? []);

  /* шаблоны коллекциями */
  let tplData: ChatTemplateData | null = options.templates ?? null;
  let quickColl: ChatQuickCollection[] | undefined = options.quickCollections;
  let starSet = new Set<string>();
  let library: TemplateLibraryHandle | null = null;
  let libTab: string | undefined;
  const resetStars = () => { starSet = new Set(quickColl ? quickColl.map((c) => c.id) : (tplData?.collections ?? []).filter((c) => c.starred).map((c) => c.id)); };
  const pickTemplate = (tpl: ChatTemplate) => { handle.insert(tpl.text); options.onTemplatePick?.(tpl.id, tpl); };
  const showLibrary = () => {
    library = openTemplateLibrary({
      data: () => tplData ?? { collections: [], templates: [] },
      isStarred: (id) => starSet.has(id),
      onPick: pickTemplate,
      onStar: options.onCollectionStar ? (id, on) => { if (on) starSet.add(id); else starSet.delete(id); paintTemplates(); library?.refresh(); options.onCollectionStar!(id, on); } : undefined,
      onEdit: options.onTemplateEdit,
      onCreate: options.onTemplateCreate,
      onRenameCollection: options.onCollectionRename,
      onDeleteCollection: options.onCollectionDelete,
      onCreateCollection: options.onCollectionCreate,
      tab: libTab,
      onTab: (id) => { libTab = id; },
      onClose: () => { library = null; },
    });
  };
  const paintTemplates = () => {
    if (!tplData) return;
    const { collections, templates } = tplData;
    const countOf = (id: string) => templates.filter((x) => x.collections?.includes(id)).length;
    const chips = (quickColl ? quickColl.filter((c) => starSet.has(c.id)).concat(collections.filter((c) => starSet.has(c.id) && !quickColl!.some((q) => q.id === c.id)).map((c) => ({ id: c.id, name: c.name }))) : collections.filter((c) => starSet.has(c.id)).map((c) => ({ id: c.id, name: c.name }))) as ChatQuickCollection[];
    const all = h('button', { type: 'button', class: 'b24-chat-composer__reply b24-chat-composer__reply--folders', 'aria-haspopup': 'dialog' }, t('Шаблоны'));
    all.addEventListener('click', showLibrary);
    const nodes: HTMLElement[] = [all];
    for (const c of chips) {
      const n = c.count ?? countOf(c.id);
      const b = h('button', { type: 'button', class: 'b24-chat-composer__reply b24-chat-composer__reply--collection', role: 'listitem', 'aria-haspopup': 'listbox', 'data-collection': c.id }, h('span', {}, c.name), h('small', { class: 'b24-chat-composer__reply-n' }, String(n)));
      b.addEventListener('click', () => openCollectionPopover(b, c.name, templates.filter((x) => x.collections?.includes(c.id)), pickTemplate));
      nodes.push(b);
    }
    quick.replaceChildren(...nodes);
    quick.hidden = false;
  };
  if (tplData) { resetStars(); paintTemplates(); }

  const handle: ChatComposerHandle = {
    element: root,
    slots: { attachments: atts, actions, quick },
    focus: () => input.focus(),
    getValue: () => input.value,
    setValue(text) { input.value = text; fit(); },
    startEdit(m) {
      setReplyInner(null);
      editId = m.id;
      root.classList.add('is-editing');
      const cut = m.text.replace(/\s+/g, ' ').trim();
      const x = h('button', { type: 'button', class: 'b24-chat-composer__editing-x', 'aria-label': t('Отменить редактирование'), title: t('Отменить редактирование') }, html(icon('close', { size: 14 })));
      x.addEventListener('click', () => { handle.cancelEdit(); });
      editBar.replaceChildren(html(icon('edit', { size: 16 })), h('span', { class: 'b24-chat-composer__editing-body' }, h('span', { class: 'b24-chat-composer__editing-title' }, t('Редактирование')), h('span', { class: 'b24-chat-composer__editing-text' }, cut.length > 140 ? `${cut.slice(0, 140)}…` : cut)), x);
      editBar.hidden = false;
      stash = input.value;
      silent = true;
      // маркеры упоминаний @[Имя](user:ID) показываем как «@Имя» и запоминаем: при отправке они вернутся
      mentioned.length = 0;
      input.value = mentionCfg ? m.text.replace(/@\[([^\]\n]{1,80})\]\(user:([^)\s]{1,64})\)/g, (_all, name: string, id: string) => { mentioned.push({ id, name }); return `${trigger}${name}`; }) : m.text;
      fit();
      silent = false;
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
      sync();
    },
    cancelEdit() {
      if (editId == null) return;
      editId = null;
      root.classList.remove('is-editing');
      editBar.hidden = true;
      editBar.replaceChildren();
      silent = true;
      mentioned.length = 0;
      input.value = dKey ? stash : ''; fit();
      stash = '';
      silent = false;
      if (dKey && input.value) { try { const ms = JSON.parse(storageGet(`${dKey}:m`) ?? '[]'); if (Array.isArray(ms)) for (const x of ms) if (x && typeof x.id === 'string') mentioned.push({ id: x.id, name: x.name }); } catch { /* ignore */ } }
      sync();
      input.focus();
    },
    getDraft() { if (dTimer) saveDraft(); return dKey ? storageGet(dKey) ?? '' : ''; },
    clearDraft() { dropDraft(); },
    startVoice() { void startVoice(); },
    cancelVoice() { if (!vs) return; vs.cancelled = true; if (vs.rec.state !== 'inactive') vs.rec.stop(); voiceCleanup(); input.focus(); },
    isRecording: () => !!vs && vs.rec.state === 'recording',
    getEditing: () => editId,
    setReply(r) { if (r && editId != null) handle.cancelEdit(); setReplyInner(r); if (r) input.focus(); },
    getReply: () => (reply ? { ...reply } : null),
    cancelReply() { if (!reply) return; setReplyInner(null); input.focus(); options.onReplyCancel?.(); },
    format(kind) { if (kind === 'quote') quoteFn(); else wrapSel(fmtMarks[kind]); },
    addAttachment(a) {
      const old = files.get(a.id);
      if (old) { old.a = a; paintChip(old); sync(); return; }
      const rec = { a, el: h('div', { class: 'b24-chat-attchip' }) };
      files.set(a.id, rec);
      paintChip(rec);
      atts.append(rec.el);
      sync();
    },
    updateAttachment(id, patch) {
      const rec = files.get(id);
      if (!rec) return;
      rec.a = { ...rec.a, ...patch };
      paintChip(rec);
      sync();
    },
    removeAttachment(id) { files.get(id)?.el.remove(); files.delete(id); sync(); },
    getAttachments: () => Array.from(files.values()).map((x) => x.a),
    clearAttachments() { files.forEach((x) => x.el.remove()); files.clear(); sync(); },
    setMode(id) {
      const m = modeList.find((x) => x.id === id);
      if (!m || m.disabled || id === mode) return;
      mode = id;
      paintModes();
      options.onModeChange?.(id);
    },
    getMode: () => mode,
    setModeDisabled(id, disabled, reason) {
      const m = modeList.find((x) => x.id === id);
      if (!m) return;
      m.disabled = disabled;
      m.disabledReason = reason;
      if (disabled && mode === id) { mode = modeList.find((x) => !x.disabled)?.id; if (mode) options.onModeChange?.(mode); }
      paintModes();
    },
    insert(text) {
      const { selectionStart: s, selectionEnd: e, value } = input;
      input.value = value.slice(0, s) + text + value.slice(e);
      input.selectionStart = input.selectionEnd = s + text.length;
      fit();
      input.focus();
    },
    setImportant(b) {
      impBar.hidden = !b;
      root.classList.toggle('has-important', !!b);
      const total = b?.total ?? 0;
      impTotal.hidden = !b || total <= 1;
      impTotal.textContent = total > 1 ? t('Всего {n} {word}', { n: total, word: plural(total, [t('важное сообщение'), t('важных сообщения'), t('важных сообщений')]) }) : '';
      if (!b) { impBar.replaceChildren(); impBar.removeAttribute('data-id'); return; }
      impBar.dataset.id = b.id;
      impBar.style.setProperty('--b24-important-bg', importantColor(b.color));
      const cut = toPlain(b.text ?? '').replace(/\s+/g, ' ').trim();
      const jump = !!options.onImportantJump;
      const body = h(jump ? 'button' : 'div', { class: `b24-chat-composer__imp-body${jump ? '' : ' is-static'}`, ...(jump ? { type: 'button', title: t('Перейти к сообщению') } : {}) },
        h('span', { class: 'b24-chat-composer__imp-title' }, html(icon('megaphone', { size: 14 })), h('span', { class: 'b24-chat-composer__imp-who' }, b.author ? `${t('Важное')} · ${b.author}` : t('Важное')),
          b.total == null && b.more && b.more > 0 ? h('span', { class: 'b24-chat-composer__imp-more' }, t('ещё {n}', { n: b.more })) : ''),
        h('span', { class: 'b24-chat-composer__imp-text' }, cut.length > 280 ? `${cut.slice(0, 280)}…` : cut));
      if (jump) body.addEventListener('click', () => options.onImportantJump!(b.id));
      const side = h('span', { class: 'b24-chat-composer__imp-side' });
      if (b.ack !== false) {
        const ok = h('button', { type: 'button', class: 'b24-btn b24-btn--sm b24-btn--primary b24-chat-composer__imp-ack' }, t('Прочитал'));
        ok.addEventListener('click', () => options.onImportantAck?.(b.id));
        side.append(ok);
      }
      impBar.replaceChildren(body, ...(side.childNodes.length ? [side] : []));
    },
    setSendMenu(menu) {
      sm = normMenu(menu);
      if (!sm) { sendMenuHandle?.destroy(); sendMenuHandle = null; } else bindSendMenu();
    },
    setScheduled(count) {
      const n = Math.max(0, Math.floor(count) || 0);
      schedBar.hidden = n === 0;
      schedBar.replaceChildren(html(icon('clock', { size: 14 })), h('span', {}, `${t('Запланировано')}: ${n}`));
    },
    setDisabled(disabled, text) {
      root.classList.toggle('is-disabled', disabled);
      input.disabled = disabled;
      blocked.hidden = !(disabled && text);
      blocked.textContent = text ?? '';
      row.hidden = !!(disabled && text);
      quick.hidden = disabled || !quick.childElementCount;
      sync();
    },
    setQuickReplies: (list) => { if (!tplData) setQuick(list); },
    setTemplates: (data) => { tplData = data; resetStars(); paintTemplates(); library?.refresh(); },
    setQuickCollections: (list) => { quickColl = list; resetStars(); paintTemplates(); library?.refresh(); },
    openTemplates: showLibrary,
    destroy() { document.removeEventListener('keydown', onVoiceKey); if (dTimer) saveDraft(); if (vs) { vs.cancelled = true; if (vs.rec.state !== 'inactive') vs.rec.stop(); voiceCleanup(); } clearTimeout(mTimer); unResize(); sendMenuHandle?.destroy(); dropCleanup.forEach((fn) => fn()); root.remove(); },
  };
  if (options.onPoll) {
    const pollBtn = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--icon b24-chat-composer__poll', 'aria-label': t('Опрос'), title: t('Опрос') }, html(icon('chart'))) as HTMLButtonElement;
    pollBtn.addEventListener('click', () => options.onPoll?.());
    handle.slots.actions.append(pollBtn);
  }
  const emojiBtn = options.emoji ? attachEmojiPicker(handle, { stickers: options.stickers }) : null;
  if (emojiBtn) { const base = handle.destroy; handle.destroy = () => { emojiBtn.destroy(); base(); }; }
  actions.append(modeBtn); // глаз — после скрепки и эмодзи
  paintModes();
  if (options.disabled || options.disabledText) handle.setDisabled(true, options.disabledText);
  sync();
  return handle;
}

/* ── Вертикальная навигация слева от списка ──────────────── */

/** unknown — первого статуса ещё не было: точки и подписи нет (не «нет связи») */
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
  const syncAsideBtn = () => el.querySelectorAll<HTMLElement>('[data-b24-chat-aside]').forEach((b) => { const o = String(handle.isAsideOpen()); b.setAttribute('aria-pressed', o); b.setAttribute('aria-expanded', o); });
  if (layoutOptions.asideOpen === false) el.classList.add('is-aside-collapsed');
  narrow.addEventListener('change', syncAsideBtn);
  el.addEventListener('click', onClick, true);
  el.addEventListener('keydown', onKey);
  /* шапка диалога: кнопки действий, не поместившиеся рядом с названием, уходят в меню «⋯» (кнопка панели остаётся на виду) */
  const headCleanups: Array<() => void> = [];
  el.querySelectorAll<HTMLElement>('.b24-chat__head').forEach((head) => {
    const TITLE_MIN = 140;
    const more = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--icon b24-chat__head-more', 'aria-haspopup': 'menu', 'aria-label': t('Ещё'), title: t('Ещё'), hidden: '' }, html(icon('more', { size: 20 }))) as HTMLButtonElement;
    const actionsOf = () => Array.from(head.children).filter((c): c is HTMLButtonElement => c instanceof HTMLButtonElement && c !== more && !c.matches('[data-b24-chat-back], [data-b24-chat-aside]') && (!c.hidden || c.dataset.b24Collapsed === '1'));
    const labelOf = (b: HTMLElement) => (b.textContent ?? '').trim() || b.getAttribute('aria-label') || b.title || '';
    let busy = false;
    const fitHead = () => {
      if (busy) return;
      busy = true;
      mo.disconnect();
      const acts = actionsOf();
      acts.forEach((b) => { b.hidden = false; delete b.dataset.b24Collapsed; });
      more.hidden = true;
      const title = head.querySelector<HTMLElement>('.b24-chat__head-title');
      if (title && head.clientWidth) {
        const squeezed = () => title.clientWidth < TITLE_MIN;
        if (squeezed()) {
          if (!more.parentElement) head.insertBefore(more, head.querySelector('[data-b24-chat-aside]'));
          more.hidden = false;
          for (let i = acts.length - 1; i >= 0 && squeezed(); i--) { acts[i].hidden = true; acts[i].dataset.b24Collapsed = '1'; }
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
    headCleanups.push(() => { cancelAnimationFrame(raf); ro?.disconnect(); mo.disconnect(); more.remove(); actionsOf().forEach((b) => { b.hidden = false; delete b.dataset.b24Collapsed; }); });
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
    destroy() { headCleanups.forEach((f) => f()); resizeCleanups.forEach((f) => f()); narrow.removeEventListener('change', syncAsideBtn); el.removeEventListener('click', onClick, true); el.removeEventListener('keydown', onKey); },
  };
  syncAsideBtn();
  return handle;
}
