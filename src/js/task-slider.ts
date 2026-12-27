import { icon, type IconName } from '../icons';
import { h, html } from './dom';
import { t } from './i18n';
import { openSidePanel, type SidePanelHandle } from './sidepanel';
import { renderMarkup } from './chat-markup';
import { openLightbox } from './site';
import { createChatFeed, createChatComposer, type ChatFeedOptions, type ChatFeedHandle, type ChatComposerOptions, type ChatComposerHandle } from './chat';
import { formatTaskDeadline, taskOverdue, taskStatusBadge, taskClosed, taskProgress, taskBadge, type ChatTask, type ChatTaskPerson, type TaskBadge, type TaskLink } from './chat-task';
import { formatMoney } from './editor';
import { avatarHtml } from './avatar';
import { openMenuUnder } from './context-menu';
import { plural } from './i18n';
import { formatClock } from './format';
import { formatPhone } from './phone';
import { datepicker } from './calendar';
import { selectField } from './combobox';
import { formatDate, parseDate, startOfDay } from './date';

/* ── Слайдер задачи ───────────────────────────────────────────
 * openSidePanel({ air: true }) с .b24-entity: шапка (заголовок, «Срочно», статус, срок, исполнитель / должность, «Взял», автор),
 * слева карточки «Описание», «Чек-лист», «Поля», «Фото результата», справа вкладки «Хронология | Обсуждение».
 * Внизу — действия по actions. На телефоне панель на весь экран.
 */
/** approve / reject — согласование («Согласовать» / «Не согласовать», причину спросите сами, как у decline) */
export type TaskAction = 'take' | 'done' | 'review' | 'accept' | 'return' | 'decline' | 'cancel' | 'edit' | 'approve' | 'reject';
export interface TaskPhoto { url: string; thumb?: string; name?: string }
/** значение поля «Срок действия»: до даты (YYYY-MM-DD) или до использования */
export type TaskTermValue = { mode: 'until_used' } | { mode: 'date'; date: string };
export type TaskTermMode = TaskTermValue['mode'];
export interface TaskFieldOption { value: string; label: string }
/** правило согласования и его исход: «{поле} > {gt} — согласует: {groups}»; approvedBy / rejectedBy — кто и когда решил */
export interface TaskApproval {
  /** код поля-числа / суммы / списка */
  field: string;
  gt: number;
  /** должности (группы) согласующих: id (имя — из groupNames или options.positions) или { id, name } */
  groups: Array<string | number | { id?: string | number; name: string }>;
  /** имена групп в том же порядке, что groups */
  groupNames?: string[];
  approvedBy?: ChatTaskPerson | string | null;
  approvedAt?: number | null;
  rejectedBy?: ChatTaskPerson | string | null;
  rejectedAt?: number | null;
  /** причина отказа */
  reason?: string | null;
  /** ждёт решения (по умолчанию — status === 'approval') */
  pending?: boolean;
  /** текущий пользователь может согласовать (кнопки approve / reject всё равно приходят в actions) */
  canApprove?: boolean;
}
export interface TaskChecklistItem {
  id: string;
  text: string;
  done?: boolean;
  /** обязательный пункт: «*», без него «Выполнено» неактивна */
  required?: boolean;
  /** нужно фото: кнопка «Фото» (камера на телефоне), миниатюра; обязательный пункт с фото считается выполненным только с фото */
  needPhoto?: boolean;
  photo?: TaskPhoto | null;
  /** кто отметил: «Иван, 14:20» — мелко под пунктом */
  doneBy?: string;
  /** пункт нельзя менять (задача закрыта / нет прав) */
  disabled?: boolean;
}
export type TaskFieldType = 'text' | 'number' | 'money' | 'photo' | 'select' | 'term';
export interface TaskField {
  code: string;
  label: string;
  type: TaskFieldType;
  required?: boolean;
  /** text / number / money — строка или число; photo — TaskPhoto; select — value варианта; term — { mode, date? } */
  value?: string | number | TaskPhoto | TaskTermValue | null;
  placeholder?: string;
  error?: string | null;
  disabled?: boolean;
  /** select: варианты (≤ 4 — сегменты, больше — выпадающий список) */
  options?: TaskFieldOption[];
  /** term: разрешённые режимы (по умолчанию оба) */
  modes?: TaskTermMode[];
}
export interface TaskHistoryItem {
  /** created — создал, taken — взял, done — выполнил, review — отправил на проверку, accepted — принял, returned — вернул, declined — отклонил, cancelled — отменил, edited — изменил; своё — строкой с text */
  type: 'created' | 'taken' | 'done' | 'review' | 'accepted' | 'returned' | 'declined' | 'cancelled' | 'edited' | (string & {});
  at: number;
  by?: string;
  /** своя подпись вместо стандартной / причина возврата */
  text?: string;
  comment?: string;
}
export interface TaskSliderTask extends ChatTask {
  /** описание (разметка чата: **жирный**, списки, ссылки) */
  description?: string;
  author?: ChatTaskPerson;
  createdAt?: number;
  checklist?: TaskChecklistItem[];
  fields?: TaskField[];
  /** нужно фото результата (карточка «Фото результата», без фото «Выполнено» неактивна) */
  needPhoto?: boolean;
  resultPhotos?: TaskPhoto[];
  /** нужна проверка: «Выполнено» отправляет на проверку — подпись в шапке */
  needReview?: boolean;
  /** оплата за задачу, ₽ */
  pay?: number | null;
  history?: TaskHistoryItem[];
  /** связи: заказ, диалог, звонок — карточка «Связано», клик → onLinkClick */
  links?: TaskLink[];
  /** телефон клиента — чип со ссылкой tel: (или onPhoneClick) */
  clientPhone?: string | null;
  /** правило согласования и кто согласовал — карточка «Согласование» */
  approval?: TaskApproval | null;
}
export interface TaskSliderOptions {
  task: TaskSliderTask;
  /** кнопки внизу, в этом порядке */
  actions?: TaskAction[];
  /** клик по кнопке действия; Promise — кнопка неактивна, пока выполняется */
  onAction?: (action: TaskAction, task: TaskSliderTask) => void | Promise<unknown>;
  /** false — «Выполнено» и «На проверку» неактивны (по умолчанию кит считает сам: обязательные пункты, поля, фото) */
  canDone?: boolean;
  /** подсказка у неактивной «Выполнено» (по умолчанию — что не сделано) */
  doneHint?: string;
  /** автор может править заголовок (карандаш у заголовка) */
  canEditTitle?: boolean;
  onTitleChange?: (title: string) => void;
  onItemToggle?: (id: string, done: boolean) => void;
  /** выбрано фото пункта; вернёт { url } — миниатюра заменит локальную */
  onItemPhoto?: (id: string, file: File) => void | TaskPhoto | Promise<void | TaskPhoto>;
  /** поле изменено (text / number / money — с задержкой 600 мс, photo — сразу File, select — value варианта, term — { mode, date? }) */
  onFieldChange?: (code: string, value: string | number | null | File | TaskTermValue) => void;
  /** клик по чипу связи («Связано»): заказ, диалог, звонок */
  onLinkClick?: (link: TaskLink, task: TaskSliderTask) => void;
  /** клик по телефону клиента; без обработчика — ссылка tel: */
  onPhoneClick?: (phone: string, task: TaskSliderTask) => void;
  /** должности — имена групп согласующих по id из approval.groups */
  positions?: Array<{ id: string; name: string }>;
  /** фото результата добавлено / удалено */
  onResultPhoto?: (file: File) => void | TaskPhoto | Promise<void | TaskPhoto>;
  onResultPhotoRemove?: (index: number, photo: TaskPhoto) => void;
  /** обсуждение задачи: лента и поле ответа (как у треда); вкладка «Обсуждение N» */
  discussion?: { count?: number; feed?: ChatFeedOptions; composer?: ChatComposerOptions };
  /** вкладка «Обсуждение» открыта впервые — подгрузите сообщения в handle.feed */
  onDiscussionOpen?: () => void;
  /** какую вкладку справа открыть сразу */
  sideTab?: 'history' | 'discussion';
  /** ширина панели (по умолчанию 1280) */
  width?: number;
  title?: string;
  onClose?: () => void;
}
export interface TaskSliderHandle {
  panel: SidePanelHandle;
  element: HTMLElement;
  /** обновить задачу (частично): шапка, карточки и кнопки перерисовываются, набранное в полях не теряется */
  setTask(patch: Partial<TaskSliderTask>): void;
  getTask(): TaskSliderTask;
  updateItem(id: string, patch: Partial<TaskChecklistItem>): void;
  setFieldError(code: string, error: string | null): void;
  setFieldValue(code: string, value: TaskField['value']): void;
  setActions(actions: TaskAction[]): void;
  setCanDone(can: boolean | null, hint?: string | null): void;
  /** «Выполнено» можно нажать (расчёт кита или canDone) */
  canDone(): boolean;
  setDiscussionCount(n: number): void;
  feed: ChatFeedHandle | null;
  composer: ChatComposerHandle | null;
  close(): Promise<void>;
}

const ACTIONS: Record<TaskAction, { label: string; cls: string; icon?: IconName }> = {
  take: { label: 'Взять в работу', cls: 'b24-btn--success' },
  done: { label: 'Выполнено', cls: 'b24-btn--success', icon: 'check' },
  review: { label: 'На проверку', cls: 'b24-btn--primary' },
  accept: { label: 'Принять', cls: 'b24-btn--success', icon: 'check' },
  return: { label: 'Вернуть в работу', cls: 'b24-btn--secondary' },
  decline: { label: 'Отклонить', cls: 'b24-btn--secondary' },
  cancel: { label: 'Отменить задачу', cls: 'b24-btn--link' },
  edit: { label: 'Изменить', cls: 'b24-btn--secondary', icon: 'edit' },
  approve: { label: 'Согласовать', cls: 'b24-btn--primary', icon: 'check' },
  reject: { label: 'Не согласовать', cls: 'b24-btn--secondary' },
};
const HISTORY: Record<string, { label: string; icon: IconName; cls: string }> = {
  created: { label: 'Создал задачу', icon: 'plus', cls: '' },
  taken: { label: 'Взял в работу', icon: 'user', cls: '' },
  done: { label: 'Выполнил', icon: 'check', cls: 'b24-timeline__icon--success' },
  review: { label: 'Отправил на проверку', icon: 'eye', cls: 'b24-timeline__icon--violet' },
  accepted: { label: 'Принял', icon: 'checkCircle', cls: 'b24-timeline__icon--success' },
  returned: { label: 'Вернул в работу', icon: 'refresh', cls: 'b24-timeline__icon--warning' },
  declined: { label: 'Отклонил', icon: 'close', cls: 'b24-timeline__icon--gray' },
  cancelled: { label: 'Отменил', icon: 'close', cls: 'b24-timeline__icon--gray' },
  edited: { label: 'Изменил задачу', icon: 'edit', cls: 'b24-timeline__icon--gray' },
  approved: { label: 'Согласовал', icon: 'checkCircle', cls: 'b24-timeline__icon--success' },
  rejected: { label: 'Не согласовал', icon: 'close', cls: 'b24-timeline__icon--warning' },
};
const LINK_ICONS: Record<string, IconName> = { order: 'ticket', dialog: 'chat', call: 'phoneIncoming' };

const photoOk = (p?: TaskPhoto | null) => !!p && !!(p.url || p.thumb);
const isTerm = (v: unknown): v is TaskTermValue => !!v && typeof v === 'object' && 'mode' in (v as object);
/** «до 25.01.2027» / «до использования» / '' — подпись значения поля «Срок действия» */
export function taskTermText(v: TaskTermValue | null | undefined): string {
  if (!isTerm(v)) return '';
  if (v.mode === 'until_used') return t('до использования');
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v.date ?? '');
  return m ? `${t('до')} ${m[3]}.${m[2]}.${m[1]}` : '';
}
const isoDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromIso = (s?: string | null): Date | null => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? ''); return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null; };
/** подпись значения поля для чтения: вариант списка, срок, сумма, фото — имя */
export function taskFieldText(f: TaskField): string {
  if (f.type === 'select') return f.options?.find((o) => o.value === String(f.value ?? ''))?.label ?? (f.value == null ? '' : String(f.value));
  if (f.type === 'term') return taskTermText(f.value as TaskTermValue | null);
  if (f.type === 'photo') return (f.value as TaskPhoto | null)?.name ?? '';
  if (f.type === 'money') return f.value == null || f.value === '' ? '' : formatMoney(Number(f.value));
  return f.value == null ? '' : String(f.value);
}

/* ── «Связано» и «Согласование» — общие для слайдера, панели деталей и форм ── */
/** Чипы связей (заказ / диалог / звонок) и телефон клиента; без onLink — только показ, телефон — ссылка tel: */
export function taskLinks(task: Pick<TaskSliderTask, 'links' | 'clientPhone'>, onLink?: (link: TaskLink, task: TaskSliderTask) => void, onPhone?: (phone: string, task: TaskSliderTask) => void): HTMLElement | null {
  return linksBlock(task as TaskSliderTask, onLink, onPhone);
}
function linksBlock(task: TaskSliderTask, onLink?: (link: TaskLink, task: TaskSliderTask) => void, onPhone?: (phone: string, task: TaskSliderTask) => void): HTMLElement | null {
  const links = task.links ?? [];
  const phone = task.clientPhone?.trim();
  if (!links.length && !phone) return null;
  const box = h('div', { class: 'b24-task__links' });
  for (const l of links) {
    const chip = h(onLink ? 'button' : 'span', { class: 'b24-task__link', 'data-link-type': l.type, 'data-link-id': l.id, ...(onLink ? { type: 'button' } : {}) }, html(icon(l.icon ?? LINK_ICONS[l.type] ?? 'link', { size: 14 })), h('span', {}, l.title));
    if (onLink) chip.addEventListener('click', () => onLink(l, task));
    box.append(chip);
  }
  if (phone) {
    const label = formatPhone(phone) || phone;
    const chip = onPhone
      ? h('button', { type: 'button', class: 'b24-task__link b24-task__link--phone', 'data-link-type': 'phone', 'data-phone': phone }, html(icon('phone', { size: 14 })), h('span', {}, label))
      : h('a', { class: 'b24-task__link b24-task__link--phone', 'data-link-type': 'phone', 'data-phone': phone, href: `tel:${phone.replace(/[^\d+]/g, '')}` }, html(icon('phone', { size: 14 })), h('span', {}, label));
    if (onPhone) chip.addEventListener('click', () => onPhone(phone, task));
    box.append(chip);
  }
  return box;
}
const personName = (p: ChatTaskPerson | string | null | undefined) => (typeof p === 'string' ? p : p?.name ?? '');
/** «Скидка > 10% — согласует: Администратор, Управляющий» и исход */
function approvalBlock(task: TaskSliderTask, positions?: Array<{ id: string; name: string }>): HTMLElement | null {
  const a = task.approval;
  if (!a) return null;
  const f = (task.fields ?? []).find((x) => x.code === a.field);
  const label = f?.label ?? a.field;
  const opt = f?.type === 'select' ? f.options?.find((o) => o.value === String(a.gt)) : null;
  const threshold = opt ? opt.label : f?.type === 'money' ? formatMoney(a.gt) : String(a.gt);
  const groups = a.groups.map((g, i) => a.groupNames?.[i] ?? (typeof g === 'object' ? g.name : positions?.find((p) => String(p.id) === String(g))?.name ?? String(g))).filter(Boolean);
  const rule = h('div', { class: 'b24-task__approval-rule' }, h('span', { class: 'b24-task__approval-cond' }, `${label} > ${threshold}`), h('span', { class: 'b24-task__muted' }, ` — ${t('согласует')}: `), h('span', {}, groups.join(', ')));
  const pending = a.pending ?? task.status === 'approval';
  const box = h('div', { class: 'b24-task__approval', 'data-approval': a.approvedAt ? 'approved' : a.rejectedAt ? 'rejected' : pending ? 'pending' : 'none' }, rule);
  if (a.approvedAt || (a.approvedBy && !a.rejectedAt)) {
    box.append(h('div', { class: 'b24-task__approval-state is-approved' }, html(icon('checkCircle', { size: 16 })), h('span', {}, `${t('Согласовал')}: ${personName(a.approvedBy) || t('—')}${a.approvedAt ? `, ${formatTaskDeadline(a.approvedAt)}` : ''}`)));
  } else if (a.rejectedAt || a.rejectedBy) {
    box.append(h('div', { class: 'b24-task__approval-state is-rejected' }, html(icon('close', { size: 16 })), h('span', {}, `${t('Не согласовал')}: ${personName(a.rejectedBy) || t('—')}${a.rejectedAt ? `, ${formatTaskDeadline(a.rejectedAt)}` : ''}${a.reason ? ` — ${a.reason}` : ''}`)));
  } else if (pending) {
    box.append(h('div', { class: 'b24-task__approval-state is-pending' }, html(icon('clock', { size: 16 })), h('span', {}, t('Ждёт согласования'))));
  }
  return box;
}

/* ── фото: миниатюра с лайтбоксом, выбор файла (камера на телефоне), загрузка с локальным превью ──
 * Общие для слайдера задачи и панели деталей (createTaskDetails). */
function photoTools(localPhotos: Map<string, string>, rerender: () => void) {
  const thumb = (p: TaskPhoto, all: TaskPhoto[], idx: number, onRemove?: () => void, busy = false): HTMLElement => {
    const b = h('button', { type: 'button', class: `b24-task__thumb${busy ? ' is-busy' : ''}`, 'aria-label': t('Открыть фото') }, h('img', { src: p.thumb ?? p.url, alt: p.name ?? t('Фото'), loading: 'lazy' }));
    b.addEventListener('click', () => openLightbox(all.map((x) => ({ src: x.url || x.thumb || '', caption: x.name ?? '', alt: x.name ?? t('Фото') })), idx, { label: t('Просмотр изображения') }));
    if (!onRemove) return b;
    const x = h('button', { type: 'button', class: 'b24-task__thumb-x', 'aria-label': t('Удалить фото'), title: t('Удалить фото') }, html(icon('close', { size: 12 })));
    x.addEventListener('click', onRemove);
    return h('span', { class: 'b24-task__thumbwrap' }, b, x);
  };
  const pickPhoto = (onFile: (f: File) => void, label = t('Фото'), disabled = false): HTMLElement => {
    const inp = h('input', { type: 'file', accept: 'image/*', capture: 'environment', hidden: '' }) as HTMLInputElement;
    const b = h('button', { type: 'button', class: 'b24-btn b24-btn--secondary b24-btn--xs b24-task__photo-btn', disabled }, html(icon('image', { size: 14 })), h('span', {}, label)) as HTMLButtonElement;
    b.addEventListener('click', () => inp.click());
    inp.addEventListener('change', () => { const f = inp.files?.[0]; inp.value = ''; if (f) onFile(f); });
    return h('span', { class: 'b24-task__photo-pick' }, b, inp);
  };
  const upload = async (key: string, file: File, cb: ((f: File) => void | TaskPhoto | Promise<void | TaskPhoto>) | undefined, apply: (p: TaskPhoto | null) => void) => {
    const url = URL.createObjectURL(file);
    localPhotos.set(key, url);
    apply({ url, thumb: url, name: file.name });
    rerender();
    try {
      const r = await cb?.(file);
      if (r && r.url) apply(r);
    } catch {
      apply(null);
    } finally {
      localPhotos.delete(key);
      rerender();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    }
  };
  return { thumb, pickPhoto, upload };
}
/** пункт чек-листа: обязательный с «нужно фото» без фото отметить нельзя — сначала фото */
const itemBlocked = (it: TaskChecklistItem) => !!it.required && !!it.needPhoto && !photoOk(it.photo);
const fieldFilled = (f: TaskField) => (f.type === 'photo' ? photoOk(f.value as TaskPhoto | null)
  : f.type === 'term' ? isTerm(f.value) && (f.value.mode === 'until_used' || !!f.value.date)
  : f.value != null && !isTerm(f.value) && String(f.value).trim() !== '');
/** Что мешает «Выполнено»: пустой список — можно. */
export function taskDoneBlockers(task: TaskSliderTask): string[] {
  const out: string[] = [];
  const items = (task.checklist ?? []).filter((x) => x.required && (!x.done || (x.needPhoto && !photoOk(x.photo))));
  if (items.length) out.push(t('обязательные пункты: {n}', { n: items.length }));
  const fields = (task.fields ?? []).filter((f) => (f.required && !fieldFilled(f)) || f.error);
  if (fields.length) out.push(t('поля: {list}', { list: fields.map((f) => f.label).join(', ') }));
  if (task.needPhoto && !(task.resultPhotos ?? []).some(photoOk)) out.push(t('фото результата'));
  return out;
}

/* ── Заполнение полей задачи в форме постановки (fieldsMode: 'fill') ──
 * Поля шаблона — сразу ввод значений: select — сегменты / список, term — «До даты / До использования», text / number / money — инпут,
 * photo — загрузка (можно прикрепить позже). Структуру полей тут не правят — для этого templateEditor.
 */
export type TaskFieldInputValue = TaskField['value'] | File;
export type TaskFieldInput = Omit<TaskField, 'value'> & { value?: TaskFieldInputValue | null };
export interface TaskFieldsInputOptions {
  fields: TaskFieldInput[];
  idPrefix?: string;
  onChange?: (code: string, value: TaskFieldInputValue | null) => void;
  /** загрузка фото: верните { url } — значением станет оно; без обработчика значение поля-фото — File */
  uploadPhoto?: (file: File, field: TaskFieldInput) => void | TaskPhoto | Promise<void | TaskPhoto>;
  /** обязательное фото не блокирует отправку — подсказка «можно прикрепить позже» (по умолчанию да) */
  photoLater?: boolean;
}
export interface TaskFieldsInputHandle {
  element: HTMLElement;
  /** поля с value: select — value варианта, term — { mode, date? }, number / money — число, text — строка, photo — { url } или File; пустое — null */
  get(): Array<Omit<TaskField, 'value'> & { value: TaskFieldInputValue | null }>;
  /** подсветить незаполненные обязательные и числа с ошибкой; true — можно отправлять */
  validate(): boolean;
  setError(code: string, error: string | null): void;
  setFields(fields: TaskFieldInput[]): void;
  destroy(): void;
}
export function createTaskFieldsInput(host: HTMLElement | null, o: TaskFieldsInputOptions): TaskFieldsInputHandle {
  type F = TaskFieldInput & { error?: string | null };
  let fields: F[] = o.fields.map((f) => ({ ...f }));
  const raw = new Map<string, string>();           // текст / число как набрано
  const termMode = new Map<string, TaskTermMode>();
  const preview = new Map<string, TaskPhoto>();    // миниатюра фото (локальная или с сервера)
  const busy = new Set<string>();
  const pickers: Array<{ destroy(): void }> = [];
  const prefix = o.idPrefix ?? `b24-tfi-${Math.random().toString(36).slice(2, 7)}`;
  const root = h('div', { class: 'b24-task__fields b24-task-fields-input' });
  host?.append(root);
  const { thumb, pickPhoto } = photoTools(new Map(), () => {});
  const parseNum = (s: string): number | null => { const x = s.replace(/\s/g, '').replace(',', '.'); if (!x) return null; const n = Number(x); return Number.isFinite(n) ? n : NaN; };
  const filled = (f: F) => (f.type === 'photo' ? !!f.value : fieldFilled(f as TaskField));
  const fieldEl = (code: string) => root.querySelector<HTMLElement>(`.b24-field[data-code="${CSS.escape(code)}"]`);
  const paintError = (f: F) => {
    const el = fieldEl(f.code);
    if (!el) return;
    el.classList.toggle('b24-field--error', !!f.error);
    el.querySelector(':scope > .b24-field__error')?.remove();
    el.querySelectorAll('input, select').forEach((x) => { if (f.error) x.setAttribute('aria-invalid', 'true'); else x.removeAttribute('aria-invalid'); });
    if (f.error) el.append(h('div', { class: 'b24-field__error', role: 'alert' }, f.error));
  };
  const setVal = (f: F, v: TaskFieldInputValue | null, error: string | null = null) => { f.value = v; f.error = error; paintError(f); if (!error) o.onChange?.(f.code, v); };
  const renderField = (f: F): HTMLElement => {
    const id = `${prefix}-${f.code}`;
    const label = h('label', { class: 'b24-field__label', for: id }, f.label, f.type === 'money' ? ', ₽' : '', ...(f.required ? [req()] : []));
    const field = h('div', { class: `b24-field${f.error ? ' b24-field--error' : ''}`, 'data-code': f.code, 'data-type': f.type }, label);
    if (f.type === 'select') {
      const opts = f.options ?? [];
      const cur = f.value == null || isTerm(f.value) || f.value instanceof File ? '' : String(f.value);
      if (opts.length <= 4) {
        const name = `${id}-sel`;
        field.append(h('div', { class: 'b24-segmented b24-task__select', role: 'radiogroup', 'aria-label': f.label, id }, ...opts.map((op) => {
          const inp = h('input', { type: 'radio', name, value: op.value, 'data-code': f.code }) as HTMLInputElement;
          inp.checked = op.value === cur;
          inp.addEventListener('change', () => { if (inp.checked) setVal(f, op.value); });
          return h('label', {}, inp, h('span', {}, op.label));
        })));
      } else {
        const sel = h('select', { class: 'b24-select', id, 'data-code': f.code }, h('option', { value: '' }, f.placeholder ?? t('Не выбрано')), ...opts.map((op) => h('option', { value: op.value, ...(op.value === cur ? { selected: '' } : {}) }, op.label))) as HTMLSelectElement;
        sel.addEventListener('change', () => setVal(f, sel.value || null));
        field.append(selectField(sel));
      }
    } else if (f.type === 'term') {
      const modes = (f.modes?.length ? f.modes : ['date', 'until_used']) as TaskTermMode[];
      const cur = isTerm(f.value) ? f.value : null;
      const mode = termMode.get(f.code) ?? cur?.mode ?? null;
      const dateIn = h('input', { type: 'text', class: 'b24-input b24-task__termdate', 'data-code': f.code, 'aria-label': t('Дата'), autocomplete: 'off', placeholder: t('дд.мм.гггг'), value: cur?.mode === 'date' && fromIso(cur.date) ? formatDate(fromIso(cur.date)) : '' }) as HTMLInputElement;
      dateIn.hidden = mode !== 'date';
      const apply = () => { const d = parseDate(dateIn.value); setVal(f, d ? { mode: 'date', date: isoDate(d) } : null, !d && dateIn.value.trim() ? t('Проверьте дату') : null); };
      pickers.push(datepicker(dateIn, { min: startOfDay(new Date()), onChange: apply }));
      dateIn.addEventListener('change', apply);
      const name = `${id}-mode`;
      const seg = h('div', { class: 'b24-segmented b24-task__select b24-task__termmode', role: 'radiogroup', 'aria-label': f.label, id }, ...modes.map((m) => {
        const inp = h('input', { type: 'radio', name, value: m }) as HTMLInputElement;
        inp.checked = m === mode;
        inp.addEventListener('change', () => {
          if (!inp.checked) return;
          termMode.set(f.code, m);
          if (m === 'until_used') setVal(f, { mode: 'until_used' }); else apply();
          dateIn.hidden = m !== 'date';
          if (m === 'date') dateIn.focus();
        });
        return h('label', {}, inp, h('span', {}, m === 'date' ? t('До даты') : t('До использования')));
      }));
      field.append(h('div', { class: 'b24-task__term' }, seg, dateIn));
    } else if (f.type === 'photo') {
      const box = h('div', { class: 'b24-task__item-extra', id });
      const p = preview.get(f.code);
      if (p) box.append(thumb(p, [p], 0, () => { preview.delete(f.code); setVal(f, null); render(); }, busy.has(f.code)));
      box.append(pickPhoto((file) => void onPick(f, file), p ? t('Переснять') : t('Фото')));
      if (!p && o.photoLater !== false) box.append(h('span', { class: 'b24-task__muted' }, t('Можно прикрепить позже, в задаче')));
      field.append(box);
    } else {
      const value = raw.get(f.code) ?? (f.value == null || typeof f.value === 'object' ? '' : String(f.value));
      const inp = h('input', { class: 'b24-input', id, 'data-code': f.code, value, placeholder: f.placeholder ?? '', ...(f.type === 'text' ? { type: 'text' } : { type: 'text', inputmode: 'decimal', autocomplete: 'off' }) }) as HTMLInputElement;
      inp.addEventListener('input', () => {
        let v = inp.value;
        if (f.type !== 'text') { const c = v.replace(/[^\d.,\-\s]/g, ''); if (c !== v) { v = c; inp.value = c; } }
        raw.set(f.code, v);
        if (f.type === 'text') setVal(f, v.trim() || null);
        else { const n = parseNum(v); setVal(f, Number.isNaN(n) ? null : n, Number.isNaN(n) ? t('Введите число') : null); }
      });
      field.append(f.type === 'money' ? h('div', { class: 'b24-task__money' }, inp, h('span', { class: 'b24-task__suffix', 'aria-hidden': 'true' }, '₽')) : inp);
    }
    if (f.error) field.append(h('div', { class: 'b24-field__error', role: 'alert' }, f.error));
    return field;
  };
  const onPick = async (f: F, file: File) => {
    const url = URL.createObjectURL(file);
    preview.set(f.code, { url, thumb: url, name: file.name });
    busy.add(f.code);
    f.value = file; f.error = null;
    render();
    try {
      const r = await o.uploadPhoto?.(file, f);
      if (r && r.url) { f.value = r; preview.set(f.code, r); }
    } catch {
      f.value = null; preview.delete(f.code); f.error = t('Не удалось загрузить фото');
    } finally {
      busy.delete(f.code);
      render();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    }
    o.onChange?.(f.code, f.value ?? null);
  };
  const render = () => {
    const act = document.activeElement as HTMLElement | null;
    const focusCode = act && root.contains(act) ? act.dataset.code ?? null : null;
    pickers.splice(0).forEach((p) => p.destroy());
    root.replaceChildren(...fields.map(renderField));
    root.hidden = !fields.length;
    if (focusCode) root.querySelector<HTMLElement>(`[data-code="${CSS.escape(focusCode)}"]:is(input, select)`)?.focus();
  };
  render();
  return {
    element: root,
    get: () => fields.map(({ error: _e, ...f }) => ({ ...f, value: f.value ?? null })),
    validate() {
      let first: F | null = null;
      for (const f of fields) {
        if (f.error && f.type !== 'photo' && !(f.required && !filled(f))) { first ??= f; continue; } // ошибка числа / даты
        if (f.required && !filled(f) && !(f.type === 'photo' && o.photoLater !== false)) { f.error = t('Заполните поле'); first ??= f; }
        paintError(f);
      }
      if (first) { const el = fieldEl(first.code); el?.scrollIntoView({ block: 'center' }); el?.querySelector<HTMLElement>('input:not([hidden]), select')?.focus(); }
      return !first;
    },
    setError(code, error) { const f = fields.find((x) => x.code === code); if (f) { f.error = error; paintError(f); } },
    setFields(next) { fields = next.map((f) => ({ ...f })); raw.clear(); termMode.clear(); preview.clear(); busy.clear(); for (const f of fields) if (f.type === 'photo' && f.value && !(f.value instanceof File) && photoOk(f.value as TaskPhoto)) preview.set(f.code, f.value as TaskPhoto); render(); },
    destroy() { pickers.splice(0).forEach((p) => p.destroy()); root.remove(); },
  };
}

const hm = formatClock;
const dayLabel = (at: number) => formatTaskDeadline(at).replace(/\s\d\d:\d\d$/, '');
const req = () => h('span', { class: 'b24-task__req', 'aria-hidden': 'true', title: t('Обязательно') }, '*');

/** «2 часа», «3 дня», «1 месяц» — насколько просрочена */
export function overdueFor(ms: number): string {
  const m = Math.max(1, Math.floor(ms / 60000));
  if (m < 60) return `${m} ${t(plural(m, ['минуту', 'минуты', 'минут']))}`;
  const hh = Math.floor(m / 60);
  if (hh < 24) return `${hh} ${t(plural(hh, ['час', 'часа', 'часов']))}`;
  const d = Math.floor(hh / 24);
  if (d < 30) return `${d} ${t(plural(d, ['день', 'дня', 'дней']))}`;
  const mo = Math.floor(d / 30);
  if (mo < 12) return `${mo} ${t(plural(mo, ['месяц', 'месяца', 'месяцев']))}`;
  const y = Math.floor(mo / 12);
  return `${y} ${t(plural(y, ['год', 'года', 'лет']))}`;
}

/* ── сведения о задаче: строки «название — значение», как в карточке задачи Б24 (слайдер и панель деталей) ── */
const person = (name: string, avatar?: string) => h('span', { class: 'b24-user b24-task__person' }, html(avatarHtml(name, avatar, 'xs')).firstElementChild!, h('span', { class: 'b24-user__name' }, name));
const row = (label: string, ...value: Array<Node | string>) => h('div', { class: 'b24-prop' }, h('span', { class: 'b24-prop__label' }, label), h('span', { class: 'b24-prop__value' }, ...value));
/** Карточка сведений: Постановщик, Исполнитель (или Должность и Взял), Крайний срок (Просрочена на …) | Статус, Оплата, Дата создания · ID */
export function taskInfoCard(task: TaskSliderTask): HTMLElement {
  const overdue = taskOverdue(task);
  const people = h('div', { class: 'b24-props b24-props--rows' });
  if (task.author) people.append(row(t('Постановщик'), person(task.author.name, task.author.avatar)));
  if (task.assignee) people.append(row(t('Исполнитель'), person(task.assignee.name, task.assignee.avatar)));
  else if (task.assigneeLabel) {
    people.append(row(t('Должность'), task.assigneeLabel));
    people.append(row(t('Взял'), task.takenBy ? person(task.takenBy.name, task.takenBy.avatar) : h('span', { class: 'b24-task__muted' }, t('пока никто'))));
  } else people.append(row(t('Исполнитель'), h('span', { class: 'b24-task__muted' }, t('не назначен'))));
  const dl = task.deadline != null
    ? h('span', { class: 'b24-task__dl' }, h('span', { class: `b24-task__deadline${overdue ? ' is-overdue' : ''}` }, html(icon('calendar', { size: 16 })), h('span', {}, formatTaskDeadline(task.deadline))),
      ...(overdue ? [h('span', { class: 'b24-task__overdue' }, `${t('Просрочена на')} ${overdueFor(Date.now() - task.deadline)}`)] : []))
    : h('span', { class: 'b24-task__muted' }, t('без срока'));
  people.append(row(t('Крайний срок'), dl));
  const state = h('div', { class: 'b24-props b24-props--rows' },
    row(t('Статус'), h('span', { class: 'b24-task__badges' }, taskStatusBadge(task), ...(task.urgent ? [h('span', { class: 'b24-badge b24-badge--danger' }, t('Срочно'))] : []), ...(task.needReview ? [h('span', { class: 'b24-badge b24-badge--gray' }, t('С проверкой'))] : []))));
  if (task.pay != null) state.append(row(t('Оплата'), formatMoney(task.pay)));
  if (task.createdAt || task.id) state.append(row(t('Дата создания'), h('span', { class: 'b24-task__created' }, ...(task.createdAt ? [formatTaskDeadline(task.createdAt)] : []), ...(task.createdAt && task.id ? [h('span', { class: 'b24-task__muted' }, ' / ')] : []), ...(task.id ? [h('span', { class: 'b24-task__muted' }, `ID: ${task.id}`)] : []))));
  return h('section', { class: 'b24-card b24-task__info' }, h('div', { class: 'b24-card__body' }, people, h('hr', { class: 'b24-task__sep' }), state));
}

/* ── Детали задачи в правой панели чата задачи (раздел «Задачи» в чатах) ──
 * Шапка: значок, название, «Открыть задачу»; сведения; описание; чек-лист с прогрессом; кнопки действий.
 */
export interface TaskDetailsOptions {
  task: TaskSliderTask;
  /** «Открыть задачу» — откройте слайдер (openTaskSlider); без обработчика кнопки нет */
  onOpen?: (task: TaskSliderTask) => void;
  /** кнопки внизу (как в слайдере); onAction может вернуть Promise */
  actions?: TaskAction[];
  onAction?: (action: TaskAction, task: TaskSliderTask) => void | Promise<unknown>;
  /** галочки чек-листа; без обработчика пункты только для чтения */
  onItemToggle?: (id: string, done: boolean) => void;
  /** фото к пункту с needPhoto (кнопка-значок, миниатюра, лайтбокс — как в слайдере): верните { url } или Promise */
  onItemPhoto?: (id: string, file: File) => void | TaskPhoto | Promise<void | TaskPhoto>;
  /** чипы «Связано» и телефон клиента — как в слайдере */
  onLinkClick?: (link: TaskLink, task: TaskSliderTask) => void;
  onPhoneClick?: (phone: string, task: TaskSliderTask) => void;
  /** должности — имена групп согласующих по id */
  positions?: Array<{ id: string; name: string }>;
}
export interface TaskDetailsHandle { element: HTMLElement; setTask(patch: Partial<TaskSliderTask>): void; getTask(): TaskSliderTask; setActions(actions: TaskAction[]): void; destroy(): void }
export function createTaskDetails(host: HTMLElement, options: TaskDetailsOptions): TaskDetailsHandle {
  let task: TaskSliderTask = { ...options.task };
  let actions = [...(options.actions ?? [])];
  const pending = new Set<TaskAction>();
  const localPhotos = new Map<string, string>();
  const root = h('div', { class: 'b24-task-details', 'data-task-id': task.id });
  host.append(root);
  const { thumb, pickPhoto, upload } = photoTools(localPhotos, () => render());
  const setItem = (id: string, patch: Partial<TaskChecklistItem>) => { task = { ...task, checklist: (task.checklist ?? []).map((x) => (x.id === id ? { ...x, ...patch } : x)) }; };
  const render = () => {
    const overdue = taskOverdue(task);
    const mark = h('span', { class: `b24-task-details__mark${task.urgent ? ' is-urgent' : ''}${overdue ? ' is-overdue' : ''}${taskClosed(task) ? ' is-closed' : ''}`, 'aria-hidden': 'true' }, html(icon(overdue ? 'warning' : taskClosed(task) ? 'checkCircle' : 'tasks', { size: 22 })));
    const head = h('div', { class: 'b24-task-details__head' }, mark, h('div', { class: 'b24-task-details__ident' }, h('div', { class: 'b24-task-details__title' }, task.title, ...(task.badge?.text ? [' ', taskBadge(task.badge)] : []))));
    if (options.onOpen) {
      // «Открыть задачу» — кнопка-значок у правого края шапки напротив заголовка
      const open = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--icon b24-btn--sm b24-task-details__open', 'aria-label': t('Открыть задачу'), title: t('Открыть задачу') }, html(icon('externalLink', { size: 18 })));
      open.addEventListener('click', () => options.onOpen!(task));
      head.append(open);
    }
    const parts: Node[] = [head];
    parts.push(taskInfoCard(task));
    const links = linksBlock(task, options.onLinkClick, options.onPhoneClick);
    if (links) parts.push(h('div', { class: 'b24-task-details__block' }, h('div', { class: 'b24-task-details__label' }, t('Связано')), links));
    const approval = approvalBlock(task, options.positions);
    if (approval) parts.push(h('div', { class: 'b24-task-details__block' }, h('div', { class: 'b24-task-details__label' }, t('Согласование')), approval));
    if (task.description?.trim()) parts.push(h('div', { class: 'b24-task-details__block' }, h('div', { class: 'b24-task-details__label' }, t('Описание')), h('div', { class: 'b24-task__desc b24-task-details__desc' }, renderMarkup(task.description))));
    const items = task.checklist ?? [];
    if (items.length) {
      const done = items.filter((x) => x.done).length;
      const list = h('ul', { class: 'b24-task__checklist' });
      for (const it of items) {
        const cb = h('input', { type: 'checkbox', 'data-item': it.id }) as HTMLInputElement;
        cb.checked = !!it.done;
        const blocked = !it.done && itemBlocked(it);
        cb.disabled = !options.onItemToggle || !!it.disabled || blocked;
        if (blocked && options.onItemToggle && !it.disabled) cb.title = t('Сначала добавьте фото');
        cb.addEventListener('change', () => { setItem(it.id, { done: cb.checked }); options.onItemToggle?.(it.id, cb.checked); render(); });
        const row = h('li', { class: `b24-task__item${it.done ? ' is-done' : ''}${it.required && (!it.done || (it.needPhoto && !photoOk(it.photo))) ? ' is-missing' : ''}`, 'data-id': it.id }, h('label', { class: 'b24-check b24-task__check' }, cb, h('span', { class: 'b24-task__item-text' }, it.text, ...(it.required ? [h('span', { class: 'b24-task__req', 'aria-hidden': 'true' }, '*')] : []))));
        if (it.needPhoto || photoOk(it.photo)) {
          const extra = h('div', { class: 'b24-task__item-extra' });
          if (photoOk(it.photo)) extra.append(thumb(it.photo!, [it.photo!], 0, undefined, localPhotos.has(it.id)));
          if (it.needPhoto && options.onItemPhoto && !it.disabled && !taskClosed(task)) extra.append(pickPhoto((f) => { void upload(it.id, f, (file) => options.onItemPhoto!(it.id, file), (p) => setItem(it.id, { photo: p })); }, photoOk(it.photo) ? t('Переснять') : t('Фото')));
          else if (it.needPhoto && !photoOk(it.photo)) extra.append(h('span', { class: 'b24-task__muted' }, t('Нужно фото')));
          if (extra.childElementCount) row.append(extra);
        }
        list.append(row);
      }
      parts.push(h('div', { class: 'b24-task-details__block' }, h('div', { class: 'b24-task-details__label' }, t('Чек-лист')), taskProgress({ done, total: items.length }), list));
    }
    const btns = actions.map((a) => {
      const d = ACTIONS[a];
      if (!d) return null;
      const b = h('button', { type: 'button', class: `b24-btn b24-btn--sm ${d.cls}${pending.has(a) ? ' is-loading' : ''}`, 'data-task-action': a, disabled: pending.has(a) }, t(d.label)) as HTMLButtonElement;
      b.addEventListener('click', async () => {
        const r = options.onAction?.(a, task);
        if (r && typeof (r as Promise<unknown>).then === 'function') { pending.add(a); render(); try { await r; } finally { pending.delete(a); render(); } }
      });
      return b;
    }).filter((x): x is HTMLButtonElement => !!x);
    if (btns.length) parts.push(h('div', { class: 'b24-task-details__actions' }, ...btns));
    root.replaceChildren(...parts);
  };
  render();
  return {
    element: root,
    setTask(patch) { task = { ...task, ...patch }; render(); },
    getTask: () => task,
    setActions(list) { actions = [...list]; render(); },
    destroy() { root.remove(); },
  };
}

export function openTaskSlider(options: TaskSliderOptions): TaskSliderHandle {
  let task: TaskSliderTask = { ...options.task };
  let actions = [...(options.actions ?? [])];
  let canDoneOpt: boolean | null = options.canDone ?? null;
  let doneHintOpt: string | null = options.doneHint ?? null;
  const pending = new Set<TaskAction>();
  const localPhotos = new Map<string, string>(); // id пункта / 'field:code' / 'result:N' → objectURL на время загрузки
  const fieldTimers = new Map<string, number>();
  const fieldDraft = new Map<string, string>();
  const termDraft = new Map<string, TaskTermMode>(); // выбранный режим «Срок действия», пока дата не введена
  const termPickers: Array<{ destroy(): void }> = [];

  const main = h('div', { class: 'b24-entity__main' });
  /* раскладка как у задачи в Б24: слева шапка, карточки и кнопки; справа обсуждение (чат) на всю высоту */
  const sideTabs = h('div', { class: 'b24-tabs b24-tabs--pills b24-task__sidetabs', role: 'tablist' });
  const historyBox = h('div', { class: 'b24-task__history', role: 'tabpanel' });
  const discBox = h('div', { class: 'b24-task__discussion', role: 'tabpanel', hidden: '' });
  const titleEl = h('h2', { class: 'b24-task__heading' });
  const headEl = h('div', { class: 'b24-task__header' }, titleEl);
  const foot = h('div', { class: 'b24-task__foot' });
  const left = h('div', { class: 'b24-task__left' }, headEl, h('div', { class: 'b24-task__scroll' }, main), foot);
  const side = h('div', { class: 'b24-task__side' }, h('div', { class: 'b24-task__sidehead' }, sideTabs), historyBox, discBox);
  const root = h('div', { class: 'b24-task', 'data-task-id': task.id }, left, side);

  /* ── шапка панели: «Задача: Название» (правка по карандашу), «Срочно» ── */
  let editingTitle = false;
  const prefix = () => options.title ?? t('Задача');
  let headTools: HTMLElement | null = null;
  const renderHead = () => {
    const header = headEl;
    headTools?.remove();
    headTools = h('span', { class: 'b24-task__head-tools' });
    if (editingTitle) {
      const inp = h('input', { class: 'b24-input b24-task__title-input', value: task.title, 'aria-label': t('Название задачи'), maxlength: '255' }) as HTMLInputElement;
      let done = false;
      const commit = (save: boolean) => {
        if (done) return;
        done = true;
        const v = inp.value.trim();
        editingTitle = false;
        if (save && v && v !== task.title) { task = { ...task, title: v }; options.onTitleChange?.(v); }
        renderHead();
      };
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); commit(true); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); commit(false); } });
      inp.addEventListener('blur', () => commit(true));
      titleEl.replaceChildren(h('span', { class: 'b24-task__prefix' }, `${prefix()}:`), inp);
      queueMicrotask(() => { inp.focus(); inp.select(); });
    } else {
      titleEl.replaceChildren(h('span', { class: 'b24-task__prefix' }, `${prefix()}:`), ' ', h('span', { class: 'b24-task__title' }, task.title), ...(task.badge?.text ? [' ', taskBadge(task.badge, 'md')] : []));
    }
    titleEl.title = `${prefix()}: ${task.title}`;
    panel.element.setAttribute('aria-label', `${prefix()}: ${task.title}`);
    if (options.canEditTitle && !editingTitle) {
      const pen = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--icon b24-btn--sm b24-task__title-edit', 'aria-label': t('Изменить название'), title: t('Изменить название') }, html(icon('edit', { size: 18 })));
      pen.addEventListener('click', () => { editingTitle = true; renderHead(); });
      headTools.append(pen);
    }
    header.append(headTools);
  };

  const infoCard = (): HTMLElement => taskInfoCard(task);

  const { thumb, pickPhoto, upload } = photoTools(localPhotos, () => { renderMain(); renderFooter(); });

  /* ── левая колонка ── */
  const card = (title: Node | string, body: Node, extra?: Node): HTMLElement => h('section', { class: 'b24-card' }, h('div', { class: 'b24-card__header' }, h('h3', { class: 'b24-card__title' }, title), ...(extra ? [extra] : [])), h('div', { class: 'b24-card__body' }, body));
  const renderMain = () => {
    // фокус в поле ввода — вернуть после перерисовки
    const act = document.activeElement as HTMLElement | null;
    const focusCode = act && main.contains(act) ? act.dataset.code ?? null : null;
    const sel = act instanceof HTMLInputElement ? [act.selectionStart, act.selectionEnd] : null;
    const out: HTMLElement[] = [];
    if (task.description?.trim()) out.push(h('section', { class: 'b24-card b24-task__desccard' }, h('div', { class: 'b24-card__body' }, h('div', { class: 'b24-task__desc' }, renderMarkup(task.description)))));
    out.push(infoCard());
    const links = linksBlock(task, options.onLinkClick, options.onPhoneClick);
    if (links) out.push(card(t('Связано'), links));
    const approval = approvalBlock(task, options.positions);
    if (approval) out.push(card(t('Согласование'), approval));
    const items = task.checklist ?? [];
    if (items.length) {
      const done = items.filter((x) => x.done).length;
      const list = h('ul', { class: 'b24-task__checklist' });
      for (const it of items) {
        const cb = h('input', { type: 'checkbox', 'data-item': it.id }) as HTMLInputElement;
        cb.checked = !!it.done;
        cb.disabled = !!it.disabled || (!it.done && itemBlocked(it));
        if (!it.done && itemBlocked(it) && !it.disabled) cb.title = t('Сначала добавьте фото');
        cb.addEventListener('change', () => { handle.updateItem(it.id, { done: cb.checked }); options.onItemToggle?.(it.id, cb.checked); });
        const needPhoto = it.needPhoto && !photoOk(it.photo);
        const row = h('li', { class: `b24-task__item${it.done ? ' is-done' : ''}${it.required && (!it.done || needPhoto) ? ' is-missing' : ''}`, 'data-id': it.id },
          h('label', { class: 'b24-check b24-task__check' }, cb, h('span', { class: 'b24-task__item-text' }, it.text, ...(it.required ? [req()] : []))));
        const extra = h('div', { class: 'b24-task__item-extra' });
        if (it.needPhoto) {
          if (photoOk(it.photo)) extra.append(thumb(it.photo!, [it.photo!], 0, undefined, localPhotos.has(it.id)));
          if (!it.disabled) extra.append(pickPhoto((f) => { void upload(it.id, f, options.onItemPhoto ? (file) => options.onItemPhoto!(it.id, file) : undefined, (p) => { task = { ...task, checklist: (task.checklist ?? []).map((x) => (x.id === it.id ? { ...x, photo: p } : x)) }; }); }, photoOk(it.photo) ? t('Переснять') : t('Фото')));
          else if (!photoOk(it.photo)) extra.append(h('span', { class: 'b24-task__muted' }, t('Нужно фото')));
        }
        if (it.doneBy && it.done) extra.append(h('span', { class: 'b24-task__muted' }, it.doneBy));
        if (extra.childNodes.length) row.append(extra);
        list.append(row);
      }
      out.push(card(t('Чек-лист'), h('div', { class: 'b24-task__checkbody' }, taskProgress({ done, total: items.length }), list)));
    }
    const fields = task.fields ?? [];
    if (fields.length) {
      const form = h('div', { class: 'b24-task__fields' });
      for (const f of fields) {
        const id = `b24-task-f-${task.id}-${f.code}`;
        const label = h('label', { class: 'b24-field__label', for: id }, f.label, f.type === 'money' ? ', ₽' : '', ...(f.required ? [req()] : []));
        const field = h('div', { class: `b24-field${f.error ? ' b24-field--error' : ''}`, 'data-code': f.code }, label);
        if (f.type === 'photo') {
          const v = f.value as TaskPhoto | null | undefined;
          const box = h('div', { class: 'b24-task__item-extra', id });
          if (photoOk(v)) box.append(thumb(v!, [v!], 0, undefined, localPhotos.has(`field:${f.code}`)));
          if (!f.disabled) box.append(pickPhoto((file) => {
            void upload(`field:${f.code}`, file, (fl) => { options.onFieldChange?.(f.code, fl); }, (p) => { task = { ...task, fields: (task.fields ?? []).map((x) => (x.code === f.code ? { ...x, value: p, error: null } : x)) }; });
          }, photoOk(v) ? t('Переснять') : t('Фото')));
          field.append(box);
        } else if (f.type === 'select') {
          // список: до 4 вариантов — сегменты, больше — выпадающий список; значение — value варианта, сразу в onFieldChange
          const opts = f.options ?? [];
          const cur = f.value == null || isTerm(f.value) ? '' : String(f.value);
          const setVal = (v: string | null) => {
            task = { ...task, fields: (task.fields ?? []).map((x) => (x.code === f.code ? { ...x, value: v, error: null } : x)) };
            options.onFieldChange?.(f.code, v);
            renderMain(); renderFooter();
          };
          if (f.disabled) field.append(h('div', { class: 'b24-task__fieldtext', id, 'data-code': f.code }, taskFieldText(f) || '—'));
          else if (opts.length <= 4) {
            const name = `b24-task-sel-${task.id}-${f.code}`;
            field.append(h('div', { class: 'b24-segmented b24-task__select', role: 'radiogroup', 'aria-label': f.label, id, 'data-code': f.code }, ...opts.map((o) => {
              const inp = h('input', { type: 'radio', name, value: o.value, 'data-code': f.code }) as HTMLInputElement;
              inp.checked = o.value === cur;
              inp.addEventListener('change', () => { if (inp.checked) setVal(o.value); });
              return h('label', {}, inp, h('span', {}, o.label));
            })));
          } else {
            const sel = h('select', { class: 'b24-select', id, 'data-code': f.code, ...(f.error ? { 'aria-invalid': 'true' } : {}) },
              h('option', { value: '' }, f.placeholder ?? t('Не выбрано')), ...opts.map((o) => h('option', { value: o.value, ...(o.value === cur ? { selected: '' } : {}) }, o.label))) as HTMLSelectElement;
            sel.addEventListener('change', () => setVal(sel.value || null));
            field.append(selectField(sel));
          }
        } else if (f.type === 'term') {
          // срок действия: «До даты [дата] / До использования»; наружу — { mode: 'until_used' } | { mode: 'date', date: 'YYYY-MM-DD' }
          const modes = (f.modes?.length ? f.modes : ['date', 'until_used']) as TaskTermMode[];
          const cur = isTerm(f.value) ? f.value : null;
          const mode = termDraft.get(f.code) ?? cur?.mode ?? null;
          if (f.disabled) field.append(h('div', { class: 'b24-task__fieldtext', id, 'data-code': f.code }, taskTermText(cur) || '—'));
          else {
            const commit = (v: TaskTermValue | null) => {
              task = { ...task, fields: (task.fields ?? []).map((x) => (x.code === f.code ? { ...x, value: v, error: null } : x)) };
              options.onFieldChange?.(f.code, v);
              renderFooter();
            };
            const dateIn = h('input', { type: 'text', class: 'b24-input b24-task__termdate', 'data-code': f.code, 'aria-label': t('Дата'), autocomplete: 'off', placeholder: t('дд.мм.гггг'), value: cur?.mode === 'date' && fromIso(cur.date) ? formatDate(fromIso(cur.date)) : '' }) as HTMLInputElement;
            dateIn.hidden = mode !== 'date';
            const apply = () => { const d = parseDate(dateIn.value); commit(d ? { mode: 'date', date: isoDate(d) } : null); };
            termPickers.push(datepicker(dateIn, { min: startOfDay(new Date()), onChange: apply }));
            dateIn.addEventListener('change', apply);
            const name = `b24-task-term-${task.id}-${f.code}`;
            const seg = h('div', { class: 'b24-segmented b24-task__select b24-task__termmode', role: 'radiogroup', 'aria-label': f.label, id }, ...modes.map((m) => {
              const inp = h('input', { type: 'radio', name, value: m }) as HTMLInputElement;
              inp.checked = m === mode;
              inp.addEventListener('change', () => {
                if (!inp.checked) return;
                termDraft.set(f.code, m);
                if (m === 'until_used') commit({ mode: 'until_used' }); else apply();
                dateIn.hidden = m !== 'date';
                if (m === 'date') dateIn.focus();
              });
              return h('label', {}, inp, h('span', {}, m === 'date' ? t('До даты') : t('До использования')));
            }));
            field.append(h('div', { class: 'b24-task__term' }, seg, dateIn));
          }
        } else {
          const raw = fieldDraft.get(f.code) ?? (f.value == null ? '' : String(f.value));
          const inp = h('input', {
            class: 'b24-input', id, 'data-code': f.code, value: raw, placeholder: f.placeholder ?? '', disabled: !!f.disabled,
            ...(f.type === 'text' ? { type: 'text' } : { type: 'text', inputmode: 'decimal', autocomplete: 'off' }),
            ...(f.error ? { 'aria-invalid': 'true' } : {}),
          }) as HTMLInputElement;
          const wrap = f.type === 'money' ? h('div', { class: 'b24-task__money' }, inp, h('span', { class: 'b24-task__suffix', 'aria-hidden': 'true' }, '₽')) : inp;
          inp.addEventListener('input', () => {
            let v = inp.value;
            if (f.type !== 'text') { const c = v.replace(/[^\d.,\-\s]/g, ''); if (c !== v) { v = c; inp.value = c; } }
            fieldDraft.set(f.code, v);
            clearTimeout(fieldTimers.get(f.code));
            fieldTimers.set(f.code, window.setTimeout(() => {
              fieldTimers.delete(f.code);
              const val: string | number | null = f.type === 'text' ? v : v.trim() === '' ? null : Number(v.replace(/\s/g, '').replace(',', '.'));
              const bad = typeof val === 'number' && !Number.isFinite(val);
              task = { ...task, fields: (task.fields ?? []).map((x) => (x.code === f.code ? { ...x, value: bad ? x.value : val, ...(bad ? {} : { error: null }) } : x)) };
              if (bad) { handle.setFieldError(f.code, t('Введите число')); return; }
              options.onFieldChange?.(f.code, val);
              renderFooter();
              renderMain();
            }, 600));
          });
          field.append(wrap);
        }
        if (f.error) field.append(h('div', { class: 'b24-field__error', role: 'alert' }, f.error));
        form.append(field);
      }
      out.push(card(t('Результат'), form));
    }
    if (task.needPhoto || (task.resultPhotos ?? []).length) {
      const photos = task.resultPhotos ?? [];
      const box = h('div', { class: 'b24-task__photos' }, ...photos.map((p, i) => thumb(p, photos, i, options.onResultPhotoRemove && !taskClosed(task) ? () => {
        task = { ...task, resultPhotos: photos.filter((_, j) => j !== i) };
        options.onResultPhotoRemove!(i, p);
        renderMain(); renderFooter();
      } : undefined, localPhotos.has(`result:${i}`))));
      if (!taskClosed(task)) box.append(pickPhoto((file) => {
        const i = photos.length;
        void upload(`result:${i}`, file, options.onResultPhoto, (p) => {
          const list = [...(task.resultPhotos ?? [])];
          if (p) list[i] = p; else list.splice(i, 1);
          task = { ...task, resultPhotos: list };
        });
      }, t('Добавить фото')));
      out.push(card(h('span', {}, t('Фото результата'), ...(task.needPhoto ? [req()] : [])), box));
    }
    termPickers.splice(0).forEach((p) => p.destroy());
    main.replaceChildren(...out);
    if (focusCode) {
      const c = CSS.escape(focusCode);
      const el = main.querySelector<HTMLInputElement>(`input[data-code="${c}"]:checked`) ?? main.querySelector<HTMLInputElement>(`input[data-code="${c}"], select[data-code="${c}"]`);
      if (el) { el.focus(); if (sel && sel[0] != null && el instanceof HTMLInputElement && el.type === 'text') el.setSelectionRange(sel[0], sel[1]); }
    }
  };

  /* ── хронология ── */
  const renderHistory = () => {
    const list = [...(task.history ?? [])].sort((a, b) => b.at - a.at);
    if (!list.length) { historyBox.replaceChildren(h('div', { class: 'b24-card b24-task__muted b24-task__empty' }, t('Событий пока нет'))); return; }
    const tl = h('div', { class: 'b24-timeline' });
    let day = '';
    for (const e of list) {
      const dl = dayLabel(e.at);
      if (dl !== day) { day = dl; tl.append(h('div', { class: 'b24-timeline__divider' }, h('span', {}, dl.charAt(0).toUpperCase() + dl.slice(1)))); }
      const k = HISTORY[e.type] ?? { label: e.type, icon: 'info' as IconName, cls: 'b24-timeline__icon--gray' };
      tl.append(h('article', { class: 'b24-timeline__item', 'data-type': e.type },
        h('span', { class: `b24-timeline__icon ${k.cls}` }, html(icon(k.icon))),
        h('div', { class: 'b24-timeline__card' },
          h('header', { class: 'b24-timeline__header' }, h('span', { class: 'b24-timeline__title' }, e.text ?? t(k.label)), h('span', { class: 'b24-timeline__time' }, hm(new Date(e.at)))),
          ...(e.comment ? [h('div', { class: 'b24-timeline__body' }, e.comment)] : []),
          ...(e.by ? [h('div', { class: 'b24-timeline__meta' }, e.by)] : []))));
    }
    historyBox.replaceChildren(tl);
  };

  /* ── вкладки справа ── */
  const disc = options.discussion;
  let discCount = disc?.count ?? disc?.feed?.messages?.length ?? 0;
  let tab: 'history' | 'discussion' = disc && options.sideTab !== 'history' ? 'discussion' : 'history';
  let feed: ChatFeedHandle | null = null;
  let composer: ChatComposerHandle | null = null;
  let discOpened = false;
  const ensureDiscussion = () => {
    if (!disc || feed) return;
    const fb = h('div', { class: 'b24-task__feed' });
    const cb = h('div', { class: 'b24-task__composer' });
    discBox.append(fb, cb);
    feed = createChatFeed(fb, { emptyText: t('Обсуждения пока нет. Напишите первым'), ...(disc.feed ?? {}), messages: disc.feed?.messages ?? [] });
    if (disc.composer) composer = createChatComposer(cb, { placeholder: t('Написать в обсуждение…'), ...disc.composer });
    handle.feed = feed;
    handle.composer = composer;
  };
  const renderTabs = () => {
    if (!disc) { sideTabs.replaceChildren(h('span', { class: 'b24-section-title b24-task__sidetitle' }, t('Хронология'))); sideTabs.removeAttribute('role'); sideTabs.className = 'b24-task__sidetabs'; return; }
    const mk = (id: 'history' | 'discussion', label: string, n?: number) => {
      const on = tab === id;
      const b = h('button', { type: 'button', role: 'tab', class: `b24-tabs__item${on ? ' is-active' : ''}`, 'aria-selected': String(on), 'data-tab': id }, label, ...(n ? [h('span', { class: 'b24-task__tabcount' }, String(n))] : []));
      b.addEventListener('click', () => { if (tab === id) return; tab = id; sync(); });
      return b;
    };
    sideTabs.replaceChildren(mk('discussion', t('Обсуждение'), discCount), mk('history', t('Хронология')));
  };
  const sync = () => {
    renderTabs();
    historyBox.hidden = tab !== 'history';
    discBox.hidden = tab !== 'discussion';
    if (tab === 'discussion') {
      ensureDiscussion();
      if (!discOpened) { discOpened = true; options.onDiscussionOpen?.(); }
    }
  };

  /* ── кнопки ── */
  const blockers = () => (canDoneOpt != null ? (canDoneOpt ? [] : [doneHintOpt ?? t('Выполните обязательные пункты')]) : taskDoneBlockers(task));
  const renderFooter = () => {
    const bl = blockers();
    const hint = bl.length ? (doneHintOpt ?? `${t('Чтобы завершить, заполните')}: ${bl.join('; ')}`) : '';
    const btns = actions.map((a) => {
      const d = ACTIONS[a];
      if (!d) return null;
      const gated = (a === 'done' || a === 'review') && bl.length > 0;
      const b = h('button', { type: 'button', class: `b24-btn ${d.cls}${pending.has(a) ? ' is-loading' : ''}`, 'data-task-action': a, disabled: gated || pending.has(a), ...(gated ? { title: hint, 'aria-describedby': `b24-task-hint-${task.id}` } : {}), ...(a === 'done' || a === 'take' || a === 'accept' ? { 'data-b24-keep': '' } : {}) },
        ...(d.icon ? [html(icon(d.icon, { size: 16 }))] : []), t(d.label)) as HTMLButtonElement;
      b.addEventListener('click', async () => {
        if (b.disabled || !options.onAction) return;
        const r = options.onAction(a, task);
        if (r && typeof (r as Promise<unknown>).then === 'function') {
          pending.add(a); renderFooter();
          try { await r; } finally { pending.delete(a); renderFooter(); }
        }
      });
      return b;
    }).filter((x): x is HTMLButtonElement => !!x);
    // как в Б24: две основные кнопки, остальное — в «•••»
    if (btns.length > 3) {
      const extra = btns.splice(2);
      const more = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--icon b24-task__more', 'aria-haspopup': 'menu', 'aria-label': t('Ещё действия'), title: t('Ещё действия') }, html(icon('more', { size: 20 }))) as HTMLButtonElement;
      more.addEventListener('click', () => openMenuUnder(more, extra.map((b) => ({ label: b.textContent ?? '', disabled: b.disabled, onClick: () => b.click() })), { side: 'top' }));
      btns.push(more);
    }
    foot.hidden = !btns.length;
    const showHint = bl.length > 0 && actions.some((a) => a === 'done' || a === 'review');
    foot.replaceChildren(h('div', { class: 'b24-task__buttons' }, ...btns), ...(showHint ? [h('div', { class: 'b24-task__hint', id: `b24-task-hint-${task.id}` }, html(icon('info', { size: 14 })), h('span', {}, hint))] : []));
  };

  const panel = openSidePanel({ width: options.width ?? 1280, content: root, onClose: () => { fieldTimers.forEach((x) => clearTimeout(x)); termPickers.splice(0).forEach((p) => p.destroy()); feed?.destroy(); composer?.destroy(); options.onClose?.(); } });
  panel.element.classList.add('b24-task-panel', 'b24-sidepanel--full-mobile');

  const handle: TaskSliderHandle = {
    panel,
    element: root,
    feed: null,
    composer: null,
    setTask(patch) {
      task = { ...task, ...patch };
      if (patch.fields) for (const f of patch.fields) if (!fieldTimers.has(f.code)) { fieldDraft.delete(f.code); termDraft.delete(f.code); }
      renderHead(); renderMain(); renderHistory(); renderFooter();
    },
    getTask: () => task,
    updateItem(id, patch) {
      task = { ...task, checklist: (task.checklist ?? []).map((x) => (x.id === id ? { ...x, ...patch } : x)) };
      renderMain(); renderFooter();
    },
    setFieldError(code, error) {
      task = { ...task, fields: (task.fields ?? []).map((x) => (x.code === code ? { ...x, error } : x)) };
      renderMain(); renderFooter();
    },
    setFieldValue(code, value) {
      fieldDraft.delete(code); termDraft.delete(code); clearTimeout(fieldTimers.get(code)); fieldTimers.delete(code);
      task = { ...task, fields: (task.fields ?? []).map((x) => (x.code === code ? { ...x, value } : x)) };
      renderMain(); renderFooter();
    },
    setActions(list) { actions = [...list]; renderFooter(); },
    setCanDone(can, hint) { canDoneOpt = can; if (hint !== undefined) doneHintOpt = hint; renderFooter(); },
    canDone: () => blockers().length === 0,
    setDiscussionCount(n) { discCount = n; renderTabs(); },
    close: () => panel.close(),
  };
  renderHead(); renderMain(); renderHistory(); sync(); renderFooter();
  return handle;
}

