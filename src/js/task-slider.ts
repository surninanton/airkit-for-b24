import { icon, type IconName } from '../icons';
import { h, html } from './dom';
import { t } from './i18n';
import { openSidePanel, type SidePanelHandle } from './sidepanel';
import { renderMarkup } from './chat-markup';
import { openLightbox } from './site';
import { createChatFeed, createChatComposer, type ChatFeedOptions, type ChatFeedHandle, type ChatComposerOptions, type ChatComposerHandle } from './chat';
import { formatTaskDeadline, taskOverdue, taskStatusBadge, taskClosed, taskProgress, type ChatTask, type ChatTaskPerson } from './chat-task';
import { formatMoney } from './editor';

/* ── Слайдер задачи ───────────────────────────────────────────
 * openSidePanel({ air: true }) с .b24-entity: шапка (заголовок, «Срочно», статус, срок, исполнитель / должность, «Взял», автор),
 * слева карточки «Описание», «Чек-лист», «Поля», «Фото результата», справа вкладки «Хронология | Обсуждение».
 * Внизу — действия по actions. На телефоне панель на весь экран.
 */
export type TaskAction = 'take' | 'done' | 'review' | 'accept' | 'return' | 'decline' | 'cancel' | 'edit';
export interface TaskPhoto { url: string; thumb?: string; name?: string }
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
export type TaskFieldType = 'text' | 'number' | 'money' | 'photo';
export interface TaskField {
  code: string;
  label: string;
  type: TaskFieldType;
  required?: boolean;
  /** text / number / money — строка или число; photo — TaskPhoto */
  value?: string | number | TaskPhoto | null;
  placeholder?: string;
  error?: string | null;
  disabled?: boolean;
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
  /** поле изменено (text / number / money — с задержкой 600 мс, photo — сразу File) */
  onFieldChange?: (code: string, value: string | number | null | File) => void;
  /** фото результата добавлено / удалено */
  onResultPhoto?: (file: File) => void | TaskPhoto | Promise<void | TaskPhoto>;
  onResultPhotoRemove?: (index: number, photo: TaskPhoto) => void;
  /** обсуждение задачи: лента и поле ответа (как у треда); вкладка «Обсуждение N» */
  discussion?: { count?: number; feed?: ChatFeedOptions; composer?: ChatComposerOptions };
  /** вкладка «Обсуждение» открыта впервые — подгрузите сообщения в handle.feed */
  onDiscussionOpen?: () => void;
  /** какую вкладку справа открыть сразу */
  sideTab?: 'history' | 'discussion';
  /** ширина панели (по умолчанию 980) */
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
};

const photoOk = (p?: TaskPhoto | null) => !!p && !!(p.url || p.thumb);
const fieldFilled = (f: TaskField) => (f.type === 'photo' ? photoOk(f.value as TaskPhoto | null) : f.value != null && String(f.value).trim() !== '');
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

const hm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
const dayLabel = (at: number) => formatTaskDeadline(at).replace(/\s\d\d:\d\d$/, '');
const req = () => h('span', { class: 'b24-task__req', 'aria-hidden': 'true', title: t('Обязательно') }, '*');

export function openTaskSlider(options: TaskSliderOptions): TaskSliderHandle {
  let task: TaskSliderTask = { ...options.task };
  let actions = [...(options.actions ?? [])];
  let canDoneOpt: boolean | null = options.canDone ?? null;
  let doneHintOpt: string | null = options.doneHint ?? null;
  const pending = new Set<TaskAction>();
  const localPhotos = new Map<string, string>(); // id пункта / 'field:code' / 'result:N' → objectURL на время загрузки
  const fieldTimers = new Map<string, number>();
  const fieldDraft = new Map<string, string>();

  const head = h('div', { class: 'b24-entity__head b24-task__head' });
  const main = h('div', { class: 'b24-entity__main' });
  const sideTabs = h('div', { class: 'b24-tabs b24-tabs--pills b24-tabs--glass b24-task__sidetabs', role: 'tablist' });
  const historyBox = h('div', { class: 'b24-task__history', role: 'tabpanel' });
  const discBox = h('div', { class: 'b24-card b24-task__discussion', role: 'tabpanel', hidden: '' });
  const side = h('div', { class: 'b24-entity__side' }, sideTabs, historyBox, discBox);
  const root = h('div', { class: 'b24-entity b24-task', 'data-task-id': task.id }, head, h('div', { class: 'b24-entity__cols' }, main, side));

  /* ── шапка ── */
  let editingTitle = false;
  const renderHead = () => {
    const overdue = taskOverdue(task);
    const markCls = `b24-task__mark${task.urgent ? ' is-urgent' : ''}${taskClosed(task) ? ' is-closed' : ''}`;
    const titleEl: HTMLElement = editingTitle
      ? (() => {
        const inp = h('input', { class: 'b24-input b24-task__title-input', value: task.title, 'aria-label': t('Заголовок задачи'), maxlength: '255' }) as HTMLInputElement;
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
        queueMicrotask(() => { inp.focus(); inp.select(); });
        return inp;
      })()
      : h('h3', { class: 'b24-entity__name b24-task__title' }, task.title);
    const titleRow = h('div', { class: 'b24-task__titlerow' }, titleEl);
    if (options.canEditTitle && !editingTitle) {
      const pen = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--icon b24-btn--sm b24-task__title-edit', 'aria-label': t('Изменить заголовок'), title: t('Изменить заголовок') }, html(icon('edit', { size: 16 })));
      pen.addEventListener('click', () => { editingTitle = true; renderHead(); });
      titleRow.append(pen);
    }
    const badges = h('div', { class: 'b24-entity__sub' },
      ...(task.urgent ? [h('span', { class: 'b24-badge b24-badge--danger b24-badge--filled' }, t('Срочно'))] : []),
      taskStatusBadge(task),
      ...(task.needReview ? [h('span', { class: 'b24-badge b24-badge--gray' }, t('С проверкой'))] : []),
      ...(task.deadline != null ? [h('span', { class: `b24-task__deadline${overdue ? ' is-overdue' : ''}` }, html(icon('clock', { size: 14 })), h('span', {}, `${t('Срок')}: ${formatTaskDeadline(task.deadline)}${overdue ? ` · ${t('просрочена')}` : ''}`))] : []));
    const who = h('div', { class: 'b24-entity__sub b24-task__who' });
    if (task.assignee) who.append(h('span', {}, `${t('Исполнитель')}: ${task.assignee.name}`));
    else if (task.assigneeLabel) who.append(h('span', {}, `${t('Должность')}: ${task.assigneeLabel}`));
    else who.append(h('span', {}, t('Исполнитель не назначен')));
    if (!task.assignee && task.takenBy) who.append(h('span', {}, `${t('Взял')}: ${task.takenBy.name}`));
    if (task.pay != null) who.append(h('span', {}, `${t('Оплата')}: ${formatMoney(task.pay)}`));
    const by = task.author || task.createdAt ? h('div', { class: 'b24-entity__sub b24-task__author' }, h('span', {}, [task.author ? `${t('Поставил')}: ${task.author.name}` : '', task.createdAt ? formatTaskDeadline(task.createdAt) : ''].filter(Boolean).join(' · '))) : null;
    head.replaceChildren(h('span', { class: markCls, 'aria-hidden': 'true' }, html(icon(taskClosed(task) ? 'checkCircle' : 'tasks', { size: 26 }))),
      h('div', { class: 'b24-entity__ident' }, titleRow, badges, who, ...(by ? [by] : [])));
  };

  /* ── фото: миниатюра, лайтбокс, выбор файла (камера на телефоне) ── */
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
    renderMain();
    try {
      const r = await cb?.(file);
      if (r && r.url) apply(r);
    } catch {
      apply(null);
    } finally {
      localPhotos.delete(key);
      renderMain();
      renderFooter();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    }
  };

  /* ── левая колонка ── */
  const card = (title: Node | string, body: Node, extra?: Node): HTMLElement => h('section', { class: 'b24-card' }, h('div', { class: 'b24-card__header' }, h('h3', { class: 'b24-card__title' }, title), ...(extra ? [extra] : [])), h('div', { class: 'b24-card__body' }, body));
  const renderMain = () => {
    // фокус в поле ввода — вернуть после перерисовки
    const act = document.activeElement as HTMLElement | null;
    const focusCode = act && main.contains(act) ? act.dataset.code ?? null : null;
    const sel = act instanceof HTMLInputElement ? [act.selectionStart, act.selectionEnd] : null;
    const out: HTMLElement[] = [];
    if (task.description?.trim()) out.push(card(t('Описание'), h('div', { class: 'b24-task__desc' }, renderMarkup(task.description))));
    const items = task.checklist ?? [];
    if (items.length) {
      const done = items.filter((x) => x.done).length;
      const list = h('ul', { class: 'b24-task__checklist' });
      for (const it of items) {
        const cb = h('input', { type: 'checkbox', 'data-item': it.id }) as HTMLInputElement;
        cb.checked = !!it.done;
        cb.disabled = !!it.disabled;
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
    if (!out.length) out.push(card(t('Описание'), h('div', { class: 'b24-task__muted' }, t('Без описания'))));
    main.replaceChildren(...out);
    if (focusCode) {
      const el = main.querySelector<HTMLInputElement>(`input[data-code="${CSS.escape(focusCode)}"]`);
      if (el) { el.focus(); if (sel && sel[0] != null) el.setSelectionRange(sel[0], sel[1]); }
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
  let tab: 'history' | 'discussion' = options.sideTab === 'discussion' && disc ? 'discussion' : 'history';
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
    sideTabs.replaceChildren(mk('history', t('Хронология')), mk('discussion', t('Обсуждение'), discCount));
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
  const footer = h('div', { class: 'b24-task__footer' });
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
    if (!btns.length) { panel.setFooter(null); return; }
    const showHint = bl.length > 0 && actions.some((a) => a === 'done' || a === 'review');
    const frag = document.createDocumentFragment();
    frag.append(...btns, ...(showHint ? [h('span', { class: 'b24-task__hint', id: `b24-task-hint-${task.id}`, 'data-b24-footer-note': '' }, html(icon('info', { size: 14 })), h('span', {}, hint))] : []));
    panel.setFooter(frag);
  };

  const panel = openSidePanel({ title: options.title ?? (task.urgent ? t('Срочная задача') : t('Задача')), air: true, width: options.width ?? 980, content: root, footerKeep: 2, onClose: () => { fieldTimers.forEach((x) => clearTimeout(x)); options.onClose?.(); } });
  panel.element.classList.add('b24-task-panel', 'b24-sidepanel--full-mobile');

  const handle: TaskSliderHandle = {
    panel,
    element: root,
    feed: null,
    composer: null,
    setTask(patch) {
      task = { ...task, ...patch };
      if (patch.fields) for (const f of patch.fields) if (!fieldTimers.has(f.code)) fieldDraft.delete(f.code);
      renderHead(); renderMain(); renderHistory(); renderFooter();
      panel.setTitle(options.title ?? (task.urgent ? t('Срочная задача') : t('Задача')));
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
      fieldDraft.delete(code); clearTimeout(fieldTimers.get(code)); fieldTimers.delete(code);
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

