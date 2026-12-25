import { icon, type IconName } from '../icons';
import { h, html } from './dom';
import { t } from './i18n';
import { MONTHS_GENITIVE, addDays, isSameDay, formatDayMonth } from './date';
import { formatClock } from './format';
import { openMenuUnder, type ContextMenuItem } from './context-menu';
import { formatCount99 } from './format';
import { fitOverflow } from './overflow';

/* ── Задачи: общие типы и отрисовка (плашка в ленте, строка списка, группы) ── */

/** статусы задачи; свои — строкой с statusLabel. approval — «На согласовании» (рекламации: значение поля выше порога) */
export type ChatTaskStatus = 'new' | 'progress' | 'review' | 'approval' | 'done' | 'declined' | 'cancelled' | (string & {});
export interface ChatTaskPerson { id?: string; name: string; avatar?: string }
/** бейдж шаблона / задачи рядом с названием: текст и цвет — hex (#e5483f) или тон кита (primary, success, warning, danger, violet, purple, gray) */
export interface TaskBadge { text: string; color?: string | null }
/** связь задачи с заказом, диалогом или звонком: чип в карточке, клик → onLinkClick(link) */
export interface TaskLink { type: 'order' | 'dialog' | 'call' | (string & {}); id: string; title: string; icon?: IconName }
export interface ChatTask {
  id: string;
  title: string;
  /** бейдж рядом с названием (в карточке, строке списка и плашке) */
  badge?: TaskBadge | null;
  /** срочная — красная (danger), обычная — голубая (primary) */
  urgent?: boolean;
  status: ChatTaskStatus;
  /** своя подпись статуса (по умолчанию — Новая / В работе / На проверке / Выполнена / Отклонена / Отменена) */
  statusLabel?: string;
  /** исполнитель-человек; null — поставлена на должность (assigneeLabel) */
  assignee?: ChatTaskPerson | null;
  /** должность / смена: «Оператор», «Кто на смене» */
  assigneeLabel?: string;
  /** кто взял задачу, поставленную на должность */
  takenBy?: { name: string; avatar?: string } | null;
  /** срок, unix ms */
  deadline?: number | null;
  /** просрочена (по умолчанию — срок прошёл, а задача не выполнена / не отклонена) */
  overdue?: boolean;
  /** прогресс чек-листа «3 из 6» */
  progress?: { done: number; total: number } | null;
  /** постановщик — строка «Постановщик» в плашке */
  author?: ChatTaskPerson | null;
}

const STATUS_LABELS: Record<string, string> = { new: 'Новая', progress: 'В работе', review: 'На проверке', approval: 'На согласовании', done: 'Выполнена', declined: 'Отклонена', cancelled: 'Отменена' };
const STATUS_TONES: Record<string, string> = { new: 'primary', progress: 'warning', review: 'violet', approval: 'purple', done: 'success', declined: 'gray', cancelled: 'gray' };
const BADGE_TONES = ['primary', 'success', 'warning', 'danger', 'violet', 'purple', 'gray'];
/** Бейдж задачи (`task.badge`): тон кита — классом, hex — своими цветами (мягкая подложка и текст цветом) */
export function taskBadge(badge: TaskBadge, size: 'sm' | 'md' = 'sm'): HTMLElement {
  const color = badge.color?.trim() || 'gray';
  const tone = BADGE_TONES.includes(color) ? color : null;
  const el = h('span', { class: `b24-badge${size === 'sm' ? ' b24-badge--sm' : ''}${tone ? ` b24-badge--${tone}` : ''} b24-task-badge`, 'data-badge': badge.text }, badge.text);
  if (!tone) { el.style.setProperty('--_color', color); el.style.setProperty('--_bg', `color-mix(in srgb, ${color} 14%, var(--b24-bg-surface))`); }
  return el;
}
export const taskStatusLabel = (task: Pick<ChatTask, 'status' | 'statusLabel'>): string => task.statusLabel ?? t(STATUS_LABELS[task.status] ?? String(task.status));
export const taskStatusTone = (status: ChatTaskStatus): string => STATUS_TONES[status] ?? 'gray';
/** задача закрыта: выполнена, отклонена или отменена */
export const taskClosed = (task: Pick<ChatTask, 'status'>): boolean => task.status === 'done' || task.status === 'declined' || task.status === 'cancelled';
export const taskOverdue = (task: Pick<ChatTask, 'status' | 'deadline' | 'overdue'>, now = Date.now()): boolean =>
  task.overdue ?? (task.deadline != null && task.deadline < now && !taskClosed(task));

/** «сегодня 18:00», «завтра 10:00», «вчера 18:00», «24 декабря 18:00» (другой год — с годом) */
export function formatTaskDeadline(at: number | Date, now = new Date()): string {
  const d = new Date(at);
  const hm = formatClock(d);
  if (isSameDay(d, now)) return `${t('сегодня')} ${hm}`;
  if (isSameDay(d, addDays(now, 1))) return `${t('завтра')} ${hm}`;
  if (isSameDay(d, addDays(now, -1))) return `${t('вчера')} ${hm}`;
  return `${formatDayMonth(d, now)} ${hm}`;
}
/** коротко для списка: «18:00» сегодня, «завтра», «24 дек.», «вчера» */
export function formatTaskDeadlineShort(at: number | Date, now = new Date()): string {
  const d = new Date(at);
  if (isSameDay(d, now)) return formatClock(d);
  if (isSameDay(d, addDays(now, 1))) return t('завтра');
  if (isSameDay(d, addDays(now, -1))) return t('вчера');
  return `${d.getDate()} ${MONTHS_GENITIVE[d.getMonth()].slice(0, 3)}.${d.getFullYear() !== now.getFullYear() ? ` ${d.getFullYear()}` : ''}`;
}

/** «Исполнитель: Имя» или «Должность: Оператор · Взял: Имя» */
export function taskWhoText(task: ChatTask, short = false): string {
  if (task.assignee) return short ? task.assignee.name : `${t('Исполнитель')}: ${task.assignee.name}`;
  if (task.assigneeLabel) {
    const pos = short ? task.assigneeLabel : `${t('Должность')}: ${task.assigneeLabel}`;
    return task.takenBy ? `${pos} · ${t('Взял')}: ${task.takenBy.name}` : pos;
  }
  return t('Исполнитель не назначен');
}

export const taskStatusBadge = (task: ChatTask): HTMLElement =>
  h('span', { class: `b24-badge b24-badge--sm b24-badge--${taskStatusTone(task.status)} b24-task-status`, 'data-status': String(task.status) }, taskStatusLabel(task));

/** Полоса прогресса «3 из 6» */
export function taskProgress(p: { done: number; total: number }, short = false): HTMLElement {
  const pct = p.total > 0 ? Math.round((Math.min(p.done, p.total) / p.total) * 100) : 0;
  return h('span', { class: `b24-task-progress${p.total > 0 && p.done >= p.total ? ' is-full' : ''}`, role: 'img', 'aria-label': t('Выполнено {done} из {total}', { done: p.done, total: p.total }) },
    h('span', { class: 'b24-task-progress__track' }, h('span', { class: 'b24-task-progress__bar', style: `width:${pct}%` })),
    h('span', { class: 'b24-task-progress__text' }, short ? `${p.done}/${p.total}` : t('{done} из {total}', { done: p.done, total: p.total })));
}

/** Плашка задачи в ленте: цветная полоса слева и фон (срочная — danger, обычная — primary); клик — onOpen(id) */
export function taskCard(task: ChatTask, onOpen?: (id: string) => void, now = new Date()): HTMLElement {
  const overdue = taskOverdue(task, now.getTime());
  const el = h(onOpen ? 'button' : 'div', {
    class: `b24-chat-att b24-chat-att--task b24-task-card${task.urgent ? ' is-urgent' : ''}${taskClosed(task) ? ' is-closed' : ''}${overdue ? ' is-overdue' : ''}`,
    'data-task-id': task.id, ...(onOpen ? { type: 'button', 'aria-label': `${t('Задача')}: ${task.title}` } : {}),
  });
  // как карточка задачи в чате Б24: заголовок-ссылка со значком, ниже строки «Статус / Постановщик / Исполнитель / Крайний срок»
  const head = h('span', { class: 'b24-task-card__head' }, h('span', { class: 'b24-task-card__ico', 'aria-hidden': 'true' }, html(icon(overdue ? 'warning' : taskClosed(task) ? 'check' : 'tasks', { size: 14 }))),
    h('span', { class: 'b24-task-card__title' }, task.title), ...(task.badge?.text ? [taskBadge(task.badge)] : []), ...(task.urgent ? [h('span', { class: 'b24-badge b24-badge--danger b24-badge--sm b24-task-card__urgent' }, t('Срочно'))] : []));
  const grid = h('span', { class: 'b24-task-card__props' });
  const prop = (label: string, value: Node | string, cls = '') => { grid.append(h('span', { class: 'b24-task-card__label' }, `${label}:`), h('span', { class: `b24-task-card__value${cls}` }, value)); };
  prop(t('Статус'), taskStatusLabel(task));
  if (task.author) prop(t('Постановщик'), task.author.name);
  if (task.assignee) prop(t('Исполнитель'), task.assignee.name);
  else if (task.assigneeLabel) { prop(t('Должность'), task.assigneeLabel); if (task.takenBy) prop(t('Взял'), task.takenBy.name); } // «Взял» — отдельной строкой, как в taskInfoCard
  if (task.deadline != null) prop(t('Крайний срок'), `${formatTaskDeadline(task.deadline, now)}${overdue ? ` · ${t('просрочена')}` : ''}`, overdue ? ' is-overdue' : '');
  const rows: Node[] = [head, grid];
  if (task.progress && task.progress.total > 0) rows.push(taskProgress(task.progress));
  el.append(...rows);
  if (onOpen) el.addEventListener('click', (e) => { e.stopPropagation(); onOpen(task.id); });
  return el;
}

/** Строка задачи в списке чатов (ChatListItem.task): метка, заголовок, исполнитель, срок, прогресс, статус */
/** Чат задачи в списке чатов: последнее сообщение вместо исполнителя и прогресса */
export interface TaskRowChat { time?: string; preview?: string; previewOut?: boolean; typing?: boolean | string; draft?: string; muted?: boolean }
export function fillTaskRow(row: HTMLElement, task: Omit<ChatTask, 'id'> & { id?: string }, opts: { active?: boolean; unread?: number; now?: Date; chat?: TaskRowChat | null } = {}): void {
  const now = opts.now ?? new Date();
  const overdue = taskOverdue(task, now.getTime());
  const chat = opts.chat;
  row.className = `b24-chat-list__item is-task${chat ? ' is-taskchat' : ''}${task.urgent ? ' is-urgent' : ''}${task.status === 'approval' ? ' is-approval' : ''}${taskClosed(task) ? ' is-closed' : ''}${overdue ? ' is-overdue' : ''}${opts.active ? ' is-active' : ''}${opts.unread ? ' is-unread' : ''}${chat?.muted ? ' is-muted' : ''}`;
  const badge = task.badge?.text ? [taskBadge(task.badge)] : [];
  row.setAttribute('aria-selected', String(!!opts.active));
  row.removeAttribute('title');
  const mark = h('span', { class: 'b24-chat-list__taskmark', 'aria-hidden': 'true' }, html(icon(chat && overdue ? 'warning' : taskClosed(task) ? 'checkCircle' : 'tasks', { size: chat ? 20 : 18 })));
  if (chat) {
    // чат задачи: заголовок задачи, время последнего сообщения; ниже — последнее сообщение и счётчик
    const top = h('span', { class: 'b24-chat-list__top' }, h('span', { class: 'b24-chat-list__name b24-chat-list__tasktitle' }, task.title), ...badge, ...(chat.time ? [h('span', { class: 'b24-chat-list__time' }, chat.time)] : []));
    const preview = chat.typing
      ? h('span', { class: 'b24-chat-list__preview b24-chat-list__typing' }, typeof chat.typing === 'string' ? chat.typing : t('печатает…'))
      : chat.draft
      ? h('span', { class: 'b24-chat-list__preview b24-chat-list__draftline' }, h('span', { class: 'b24-chat-list__draft' }, `${t('Черновик')}: `), chat.draft.replace(/\s+/g, ' '))
      : h('span', { class: 'b24-chat-list__preview' }, chat.previewOut ? h('span', { class: 'b24-chat-list__you' }, `${t('Вы')}: `) : '', chat.preview ?? '');
    const bottom = h('span', { class: 'b24-chat-list__bottom' }, preview);
    if (overdue) bottom.append(h('span', { class: 'b24-chat-list__taskflag is-overdue', title: `${t('Срок')}: ${formatTaskDeadline(task.deadline!, now)}` }, t('просрочена')));
    else if (taskClosed(task)) bottom.append(h('span', { class: 'b24-chat-list__taskstatus' }, taskStatusLabel(task)));
    if (opts.unread) bottom.append(h('span', { class: 'b24-counter' }, formatCount99(opts.unread)));
    row.replaceChildren(mark, h('span', { class: 'b24-chat-list__body' }, top, bottom));
    row.setAttribute('aria-label', [t('Чат задачи'), task.title, chat.preview ?? '', overdue ? t('просрочена') : '', opts.unread ? t('непрочитанных: {n}', { n: opts.unread }) : ''].filter(Boolean).join('. '));
    return;
  }
  const right: Node[] = [];
  if (task.deadline != null) right.push(h('span', { class: `b24-chat-list__time b24-chat-list__deadline${overdue ? ' is-overdue' : ''}`, title: formatTaskDeadline(task.deadline, now) }, formatTaskDeadlineShort(task.deadline, now)));
  const top = h('span', { class: 'b24-chat-list__top' }, h('span', { class: 'b24-chat-list__name b24-chat-list__tasktitle' }, task.title), ...badge, ...right);
  const bottom = h('span', { class: 'b24-chat-list__bottom' }, h('span', { class: 'b24-chat-list__preview' }, taskWhoText(task as ChatTask, true)));
  if (task.progress && task.progress.total > 0) bottom.append(taskProgress(task.progress, true));
  bottom.append(h('span', { class: 'b24-chat-list__taskstatus' }, taskStatusLabel(task)));
  if (opts.unread) bottom.append(h('span', { class: 'b24-counter' }, formatCount99(opts.unread)));
  row.replaceChildren(mark, h('span', { class: 'b24-chat-list__body' }, top, bottom));
  row.setAttribute('aria-label', [task.urgent ? t('Срочная задача') : t('Задача'), task.title, task.badge?.text ?? '', taskWhoText(task as ChatTask), task.deadline != null ? `${t('Срок')}: ${formatTaskDeadline(task.deadline, now)}` : '', overdue ? t('просрочена') : '', taskStatusLabel(task)].filter(Boolean).join('. '));
}

/** группа задачи в списке: Просрочено / Сегодня / Позже / Без срока / Выполненные */
export type ChatTaskGroup = 'overdue' | 'today' | 'later' | 'nodate' | 'closed';
export const TASK_GROUP_LABELS: Record<ChatTaskGroup, string> = { overdue: 'Просрочено', today: 'Сегодня', later: 'Позже', nodate: 'Без срока', closed: 'Выполненные' };
export function taskGroup(task: Pick<ChatTask, 'status' | 'deadline' | 'overdue'>, now = new Date()): ChatTaskGroup {
  if (taskClosed(task)) return 'closed';
  if (taskOverdue(task, now.getTime())) return 'overdue';
  if (task.deadline == null) return 'nodate';
  return isSameDay(new Date(task.deadline), now) ? 'today' : 'later';
}
/**
 * Задачи → строки createChatList: группы (Просрочено, Сегодня, Позже, Без срока, Выполненные), внутри — срочные первыми, затем по сроку.
 * Подписи групп — t(TASK_GROUP_LABELS[…]); «Выполненные» свернуть — createChatList({ groups: { collapsed: ['Выполненные'] } }).
 */
export function taskListItems<T extends ChatTask>(tasks: T[], opts: { now?: Date; unread?: (task: T) => number | undefined } = {}): Array<{ id: string; name: string; group: string; task: T; unread?: number }> {
  const now = opts.now ?? new Date();
  const order: ChatTaskGroup[] = ['overdue', 'today', 'later', 'nodate', 'closed'];
  const withG = tasks.map((task) => ({ task, g: taskGroup(task, now) }));
  withG.sort((a, b) => order.indexOf(a.g) - order.indexOf(b.g)
    || (a.g === 'closed' ? (b.task.deadline ?? 0) - (a.task.deadline ?? 0) : 0)
    || Number(!!b.task.urgent) - Number(!!a.task.urgent)
    || (a.task.deadline ?? Infinity) - (b.task.deadline ?? Infinity));
  return withG.map(({ task, g }) => ({ id: task.id, name: task.title, group: t(TASK_GROUP_LABELS[g]), task, ...(opts.unread?.(task) ? { unread: opts.unread(task) } : {}) }));
}

/* ── Панель над списком задач: фильтр-чипы и «Новая задача ▾» ── */
export interface TaskFilterChip { id: string; label: string; count?: number }
export interface TaskListBarOptions {
  /** чипы фильтра (по умолчанию — Мои / Должности / Я поставил / Смена / Все) */
  filters?: TaskFilterChip[];
  value?: string;
  onChange?: (id: string) => void;
  /** «Новая задача»: клик по кнопке; menu — шеврон с вариантами («Пустая», «Из шаблона…») */
  create?: { label?: string; onClick?: () => void; menu?: Array<{ label: string; icon?: ContextMenuItem['icon']; onClick: () => void }> } | false;
}
export interface TaskListBarHandle { element: HTMLElement; setValue(id: string): void; getValue(): string; setCount(id: string, n: number | null): void; destroy(): void }
export const DEFAULT_TASK_FILTERS = (): TaskFilterChip[] => [
  { id: 'my', label: t('Мои') }, { id: 'positions', label: t('Должности') }, { id: 'created', label: t('Я поставил') }, { id: 'shift', label: t('Смена') }, { id: 'all', label: t('Все') },
];

export function createTaskListBar(host: HTMLElement, options: TaskListBarOptions = {}): TaskListBarHandle {
  const filters = (options.filters ?? DEFAULT_TASK_FILTERS()).map((x) => ({ ...x }));
  let value = options.value ?? filters[0]?.id ?? '';
  const chips = h('div', { class: 'b24-task-bar__chips', role: 'radiogroup', 'aria-label': t('Фильтр задач') });
  const root = h('div', { class: 'b24-task-bar' });
  if (options.create !== false && options.create) {
    const c = options.create;
    const main = h('button', { type: 'button', class: 'b24-btn b24-btn--success b24-btn--sm b24-task-bar__create' }, html(icon('plus', { size: 16 })), h('span', {}, c.label ?? t('Новая задача')));
    main.addEventListener('click', () => { if (c.onClick) c.onClick(); else if (c.menu?.length) openMenu(); });
    const group = h('div', { class: 'b24-btn-group b24-task-bar__creategroup' }, main);
    const openMenu = () => openMenuUnder(group, (c.menu ?? []).map((m) => ({ label: m.label, icon: m.icon, onClick: m.onClick })));
    if (c.menu?.length && c.onClick) {
      const more = h('button', { type: 'button', class: 'b24-btn b24-btn--success b24-btn--sm b24-btn--icon b24-task-bar__createmore', 'aria-haspopup': 'menu', 'aria-label': t('Варианты создания') }, html(icon('chevronDown', { size: 14 })));
      more.addEventListener('click', openMenu);
      group.append(more);
    }
    root.append(group);
  }
  root.append(chips);
  const paint = () => {
    chips.replaceChildren(...filters.map((f) => {
      const on = f.id === value;
      const b = h('button', { type: 'button', role: 'radio', class: `b24-task-bar__chip${on ? ' is-active' : ''}`, 'aria-checked': String(on), tabindex: on ? '0' : '-1', 'data-filter': f.id },
        h('span', {}, f.label), ...(f.count ? [h('span', { class: 'b24-task-bar__count' }, formatCount99(f.count))] : []));
      b.addEventListener('click', () => { if (f.id === value) return; value = f.id; paint(); options.onChange?.(f.id); });
      return b;
    }), more);
    fit();
  };
  /* не поместившиеся чипы — в «Ещё ▾» (как в topnav); выбранный спрятанный — подписью на «Ещё», кнопка подсвечена */
  const more = h('button', { type: 'button', class: 'b24-task-bar__chip b24-task-bar__more', 'aria-haspopup': 'menu', hidden: '' }) as HTMLButtonElement;
  const hiddenIds = (): string[] => Array.from(chips.querySelectorAll<HTMLElement>('[data-filter]')).filter((x) => x.hidden).map((x) => x.dataset.filter!);
  const paintMore = () => {
    const hid = hiddenIds();
    const sel = hid.includes(value) ? filters.find((x) => x.id === value) : null;
    more.classList.toggle('is-active', !!sel);
    more.setAttribute('aria-label', sel ? `${t('Ещё')}: ${sel.label}` : t('Ещё'));
    more.replaceChildren(h('span', {}, sel ? sel.label : t('Ещё')), html(icon('chevronDown', { size: 14 })));
  };
  const fit = () => {
    const els = Array.from(chips.querySelectorAll<HTMLElement>('[data-filter]'));
    paintMore(); // «Ещё» без подписи — измеряем его базовую ширину
    // выбранный чип здесь не вытаскиваем на виду: спрятанный выбранный показывается подписью на «Ещё»
    fitOverflow({ container: chips, items: els, more });
    paintMore();
    // подпись на «Ещё» длиннее — при нехватке места прячем ещё по одному чипу
    for (let i = els.length - 1; i > 0 && chips.scrollWidth > chips.clientWidth + 1; i--) { if (!els[i].hidden) { els[i].hidden = true; paintMore(); } }
  };
  more.addEventListener('click', () => {
    openMenuUnder(more, hiddenIds().map((id) => {
      const f = filters.find((x) => x.id === id)!;
      return { label: f.count ? `${f.label} · ${formatCount99(f.count)}` : f.label, checked: f.id === value, onClick: () => { if (f.id === value) return; value = f.id; paint(); options.onChange?.(f.id); } };
    }));
  });
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => fit()) : null;
  chips.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = filters.findIndex((x) => x.id === value);
    const n = filters[(i + (e.key === 'ArrowRight' ? 1 : -1) + filters.length) % filters.length];
    if (!n) return;
    e.preventDefault();
    value = n.id; paint(); options.onChange?.(n.id);
    (chips.querySelector<HTMLElement>('[aria-checked=true]:not([hidden])') ?? more).focus();
  });
  host.append(root);
  paint();
  ro?.observe(chips);
  return {
    element: root,
    setValue(id) { if (filters.some((x) => x.id === id)) { value = id; paint(); } },
    getValue: () => value,
    setCount(id, n) { const f = filters.find((x) => x.id === id); if (f) { f.count = n ?? undefined; paint(); } },
    destroy() { ro?.disconnect(); root.remove(); },
  };
}
