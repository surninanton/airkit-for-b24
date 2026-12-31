import { icon } from '../icons';
import { h, html } from './dom';
import { t } from './i18n';
import { modal } from './modal';
import { createCombobox, selectField, type ComboItem, type CreateComboboxHandle } from './combobox';
import { createSortable, type SortableHandle } from './sortable';
import { datepicker } from './calendar';
import { timepicker, parseTime, formatTime } from './timepicker';
import { formatDate, parseDate, startOfDay, addDays, formatDayMonth } from './date';
import { popover, createColors } from './controls';
import { avatarHtml } from './avatar';
import { openSidePanel } from './sidepanel';
import { openMenuUnder } from './context-menu';
import { taskBadge, type TaskBadge, type TaskLink } from './chat-task';
import { taskLinks, createTaskFieldsInput, type TaskTermMode, type TaskFieldOption, type TaskFieldInputValue, type TaskFieldInput, type TaskPhoto } from './task-slider';

/* ── Форма задачи (taskForm) и редактор шаблона (templateEditor) ──
 * Окно: заголовок, описание, исполнитель (вкладки «Человек | Должность | Кто на смене»), срок (дата + время и быстрые кнопки),
 * переключатели «Срочно», «Нужно фото», «Нужна проверка», «Оплата, ₽» (showPay), пункты чек-листа с перетаскиванием.
 * Шаблон: те же поля + поля ввода в одном списке с пунктами, повтор, «Публиковать в чат».
 */
export interface TaskPersonOption { id: string; name: string; avatar?: string; caption?: string }
/** исполнитель: человек, должность или «кто на смене» (любой — без id) */
export type TaskAssignee =
  | { type: 'user'; id: string; name: string; avatar?: string; fromShift?: boolean }
  | { type: 'position'; id: string; name: string }
  /** «Любой на смене»; с shiftPositions — смена должности: id и name должности */
  | { type: 'shift'; id?: string | null; name?: string };
export interface TaskFormItem { id?: string; text: string; required?: boolean; needPhoto?: boolean }
/** поле ввода задачи (результат, который исполнитель заполнит в слайдере); select — options, term — modes */
export interface TaskFormField { code: string; label: string; type: TaskTemplateFieldType; required?: boolean; options?: TaskFieldOption[]; modes?: TaskTermMode[]; /** значение (fieldsMode: 'fill'): value варианта, { mode, date? }, число, строка, { url } или File */ value?: TaskFieldInputValue | null; placeholder?: string }
/** правило согласования в шаблоне: значение поля (число / сумма / список) больше gt → задача «На согласовании» у должностей groups (id из positions / approvalGroups) */
export interface TaskApprovalRule { field: string; gt: number; groups: Array<string | number> }
export interface TaskFormData {
  title: string;
  description: string;
  assignee: TaskAssignee | null;
  /** срок, unix ms; null — без срока */
  deadline: number | null;
  urgent: boolean;
  needPhoto: boolean;
  needReview: boolean;
  /** оплата, ₽ (showPay); null — не задана */
  pay: number | null;
  checklist: TaskFormItem[];
  /** поля ввода (блок «Поля ввода» в быстрой и полной форме; приходят из шаблона — loadTemplate) */
  fields?: TaskFormField[];
  /** шаблон, из которого заполнена форма */
  templateId?: string | null;
  /** бейдж (из шаблона или value) — рядом с названием; возвращается как есть */
  badge?: TaskBadge | null;
  /** связи с заказом / диалогом / звонком и телефон клиента — в форме только показ (value), возвращаются как есть */
  links?: TaskLink[];
  clientPhone?: string | null;
}
export interface TaskTemplateRef { id: string; name: string; /** готовые данные — без loadTemplate */ data?: Partial<TaskFormData> }
interface CommonFormOptions {
  /** поиск людей для вкладки «Человек» */
  people?: (query: string) => Promise<TaskPersonOption[]>;
  /** должности (вкладка «Должность»; без них вкладки нет) */
  positions?: Array<{ id: string; name: string }>;
  /** кто сейчас на смене (вкладка «Кто на смене»; без него вкладки нет): массив или загрузка */
  shift?: TaskPersonOption[] | (() => Promise<TaskPersonOption[]>);
  /** должности для «Любой на смене»: во вкладке «Кто на смене» по пункту на должность («Любой на смене · Оператор») → { type: 'shift', id, name } */
  shiftPositions?: Array<{ id: string; name: string }>;
  /** поле «Оплата, ₽» */
  showPay?: boolean;
  /** исполнитель обязателен (по умолчанию да) */
  requireAssignee?: boolean;
  title?: string;
  submitText?: string;
  /** блок «Поля ввода»: 'fill' — заполнение значений полей шаблона (структуру не правят), 'edit' — редактор полей. По умолчанию 'fill', если задача из шаблона (value.templateId или выбран шаблон), иначе 'edit' */
  fieldsMode?: 'edit' | 'fill';
  /** загрузка фото в поле-фото при заполнении (fill); без неё значением остаётся File */
  uploadPhoto?: (file: File, field: TaskFieldInput) => void | TaskPhoto | Promise<void | TaskPhoto>;
}
export interface TaskFormOptions extends CommonFormOptions {
  value?: Partial<TaskFormData>;
  /** шаблоны: кнопка «Из шаблона ▾» сверху заполняет форму */
  templates?: TaskTemplateRef[];
  loadTemplate?: (id: string) => Promise<Partial<TaskFormData>>;
  /** конец смены, unix ms — быстрая кнопка «До конца смены» */
  shiftEnd?: number | null;
  /** время для «Сегодня» и «Завтра» (по умолчанию 18:00 и 10:00; «Сегодня» после этого времени — через час) */
  todayAt?: string;
  tomorrowAt?: string;
  /** проверка перед закрытием: строка — ошибка под формой, false — не закрывать */
  onSubmit?: (data: TaskFormData) => void | boolean | string | Promise<void | boolean | string>;
}

/* ── общие части ── */
const field = (label: string | Node, control: Node, opts: { required?: boolean; id?: string; hint?: string } = {}) =>
  h('div', { class: 'b24-field' }, h('label', { class: 'b24-field__label', ...(opts.id ? { for: opts.id } : {}) }, label, ...(opts.required ? [h('span', { class: 'b24-task__req', 'aria-hidden': 'true' }, '*')] : [])), control, ...(opts.hint ? [h('div', { class: 'b24-field__hint' }, opts.hint)] : []));
const sw = (label: string, on = false) => {
  const input = h('input', { type: 'checkbox', role: 'switch' }) as HTMLInputElement;
  input.checked = on;
  return { input, el: h('label', { class: 'b24-switch b24-task-form__switch' }, input, h('span', {}, label)) };
};
const uid = () => Math.random().toString(36).slice(2, 9);

/** Название задачи: по смыслу одна строка (Enter не вставляет перенос, переносы из буфера — пробелы),
 * но длинное не обрезается — textarea в одну строку, высота по содержимому (и при изменении ширины). */
export type TitleArea = HTMLTextAreaElement & { fit: () => void };
function titleArea(attrs: Record<string, string | undefined>, value: string): TitleArea {
  const el = h('textarea', { rows: '1', maxlength: '255', autocomplete: 'off', ...attrs }) as TitleArea;
  el.value = value;
  // box-sizing: border-box — к высоте содержимого добавляем рамку (offsetHeight − clientHeight)
  const fit = () => { if (!el.isConnected) return; el.style.height = 'auto'; el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`; };
  el.fit = fit;
  el.addEventListener('input', () => {
    if (/[\r\n]/.test(el.value)) { const p = el.selectionStart; el.value = el.value.replace(/\s*[\r\n]+\s*/g, ' '); el.setSelectionRange(p, p); }
    fit();
  });
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) e.preventDefault(); });
  // первая отрисовка и смена ширины (слайдер, поворот телефона) — пересчитать высоту
  if (typeof ResizeObserver !== 'undefined') {
    let w = -1;
    new ResizeObserver((en) => { const cw = en[0]?.contentRect.width ?? 0; if (cw !== w) { w = cw; fit(); } }).observe(el);
  }
  return el;
}
const num = (v: string): number | null => { const s = v.replace(/\s/g, '').replace(',', '.'); if (!s) return null; const n = Number(s); return Number.isFinite(n) ? n : NaN; };

/** Вкладки исполнителя + выбор */
function assigneePicker(o: CommonFormOptions, value: TaskAssignee | null, onPick?: (v: TaskAssignee | null) => void) {
  type Tab = 'user' | 'position' | 'shift';
  const tabs: Array<[Tab, string]> = [['user', t('Человек')]];
  if (o.positions?.length) tabs.push(['position', t('Должность')]);
  const hasShift = !!o.shift || !!o.shiftPositions?.length;
  if (hasShift) tabs.push(['shift', t('Кто на смене')]);
  let tab: Tab = value?.type === 'position' && o.positions?.length ? 'position' : (value?.type === 'shift' || (value?.type === 'user' && value.fromShift)) && hasShift ? 'shift' : 'user';
  let cur: TaskAssignee | null = value ?? null;
  const bar = h('div', { class: 'b24-tabs b24-tabs--pills b24-task-form__tabs', role: 'tablist', 'aria-label': t('Кому') });
  const box = h('div', { class: 'b24-task-form__assignee' });
  const root = h('div', { class: 'b24-task-form__who' }, ...(tabs.length > 1 ? [bar] : []), box);
  let combo: CreateComboboxHandle | null = null;
  const known = new Map<string, TaskPersonOption>();
  if (value?.type === 'user') known.set(value.id, { id: value.id, name: value.name, avatar: value.avatar });
  const toItem = (p: TaskPersonOption): ComboItem => ({ value: p.id, label: p.name, avatar: p.avatar, subtitle: p.caption });
  let shiftList: TaskPersonOption[] | null = Array.isArray(o.shift) ? o.shift : o.shift ? null : [];
  const renderBox = () => {
    combo?.destroy(); combo = null;
    box.replaceChildren();
    if (tab === 'user') {
      combo = createCombobox(box, {
        display: 'chip', searchable: true, placeholder: t('Найти сотрудника'), ariaLabel: t('Исполнитель'),
        items: cur?.type === 'user' && !cur.fromShift ? [toItem({ id: cur.id, name: cur.name, avatar: cur.avatar })] : [],
        value: cur?.type === 'user' && !cur.fromShift ? cur.id : null,
        ...(o.people ? { load: async (q: string) => { const r = await o.people!(q); r.forEach((p) => known.set(p.id, p)); return r.map(toItem); } } : {}),
        emptyText: t('Никого не нашли'),
        onChange: (v) => { const p = typeof v === 'string' ? known.get(v) : null; cur = p ? { type: 'user', id: p.id, name: p.name, avatar: p.avatar } : null; onPick?.(cur); },
      });
    } else if (tab === 'position') {
      combo = createCombobox(box, {
        searchable: (o.positions?.length ?? 0) > 7, placeholder: t('Выберите должность'), ariaLabel: t('Должность'),
        items: (o.positions ?? []).map((p) => ({ value: p.id, label: p.name })),
        value: cur?.type === 'position' ? cur.id : null,
        onChange: (v) => { const p = o.positions?.find((x) => x.id === v); cur = p ? { type: 'position', id: p.id, name: p.name } : null; onPick?.(cur); },
      });
    } else {
      const list = h('div', { class: 'b24-task-form__shift', role: 'radiogroup', 'aria-label': t('Кто на смене') });
      box.append(list);
      const anyOpts: Array<{ id: string; name: string } | null> = o.shiftPositions?.length ? o.shiftPositions : [null];
      const paint = (people: TaskPersonOption[]) => {
        const anyBtns = anyOpts.map((pos) => {
          const on = cur?.type === 'shift' && (cur.id ?? null) === (pos?.id ?? null);
          const b = h('button', { type: 'button', role: 'radio', class: `b24-task-form__chip is-any${on ? ' is-active' : ''}`, 'aria-checked': String(on), 'data-person': '', 'data-shift-position': pos?.id ?? '' }, pos ? `${t('Любой на смене')} · ${pos.name}` : t('Любой на смене'));
          b.addEventListener('click', () => { cur = pos ? { type: 'shift', id: pos.id, name: pos.name } : { type: 'shift' }; paint(people); onPick?.(cur); });
          return b;
        });
        const peopleBtns = people.map((p) => {
          const on = cur?.type === 'user' && cur.id === p.id;
          const b = h('button', { type: 'button', role: 'radio', class: `b24-task-form__chip${on ? ' is-active' : ''}`, 'aria-checked': String(on), 'data-person': p.id }, p.name, ...(p.caption ? [h('span', { class: 'b24-task-form__chipsub' }, p.caption)] : []));
          b.addEventListener('click', () => { cur = { type: 'user', id: p.id, name: p.name, avatar: p.avatar, fromShift: true }; paint(people); onPick?.(cur); });
          return b;
        });
        list.replaceChildren(...anyBtns, ...peopleBtns);
      };
      if (shiftList) paint(shiftList);
      else { list.append(h('span', { class: 'b24-task__muted' }, t('Загрузка…'))); void (o.shift as () => Promise<TaskPersonOption[]>)().then((r) => { shiftList = r; if (tab === 'shift') paint(r); }).catch(() => list.replaceChildren(h('span', { class: 'b24-task__muted' }, t('Не удалось загрузить')))); }
    }
  };
  const paintTabs = () => bar.replaceChildren(...tabs.map(([id, label]) => {
    const on = id === tab;
    const b = h('button', { type: 'button', role: 'tab', class: `b24-tabs__item${on ? ' is-active' : ''}`, 'aria-selected': String(on), 'data-tab': id }, label);
    b.addEventListener('click', () => { if (tab === id) return; tab = id; cur = null; paintTabs(); renderBox(); });
    return b;
  }));
  paintTabs(); renderBox();
  return {
    element: root,
    get: () => cur,
    set(v: TaskAssignee | null) {
      cur = v;
      if (v?.type === 'user') known.set(v.id, { id: v.id, name: v.name, avatar: v.avatar });
      tab = v?.type === 'position' && o.positions?.length ? 'position' : (v?.type === 'shift' || (v?.type === 'user' && v.fromShift)) && hasShift ? 'shift' : 'user';
      paintTabs(); renderBox();
    },
    destroy() { combo?.destroy(); },
  };
}

/** Список пунктов (и полей шаблона) с перетаскиванием */
export type TaskTemplateFieldType = 'text' | 'number' | 'money' | 'photo' | 'select' | 'term';
export type TaskTemplateStep =
  | { kind: 'item'; id?: string; text: string; required?: boolean; needPhoto?: boolean }
  | { kind: 'field'; id?: string; label: string; type: TaskTemplateFieldType; required?: boolean; code?: string; /** select: варианты */ options?: TaskFieldOption[]; /** term: разрешённые режимы */ modes?: TaskTermMode[] };
type Step = TaskTemplateStep & { key: string };
type FieldStep = Extract<Step, { kind: 'field' }>;
/** свой экземпляр шага: варианты и режимы копируются, чтобы редактор не менял массивы вызывающего (шаблон, value) */
const toStep = (s: TaskTemplateStep): Step => ({ ...s, ...(s.kind === 'field' && s.options ? { options: s.options.map((o) => ({ ...o })) } : {}), ...(s.kind === 'field' && s.modes ? { modes: [...s.modes] } : {}), key: uid() } as Step);
/** варианты списка на выход: пустые строки долой, значение без подписи — подпись, подпись без значения — значение */
const cleanOptions = (opts?: TaskFieldOption[]): TaskFieldOption[] => (opts ?? []).map((o) => ({ value: (o.value || o.label).trim(), label: (o.label || o.value).trim() })).filter((o) => o.value);
/** поле на выход (форма и шаблон): options только у select, modes только у term */
const fieldOut = <T extends { type: TaskTemplateFieldType; options?: TaskFieldOption[]; modes?: TaskTermMode[] }>(x: T): T => {
  const { options: _o, modes: _m, ...rest } = x;
  return { ...rest, ...(x.type === 'select' ? { options: cleanOptions(x.options) } : {}), ...(x.type === 'term' && x.modes?.length ? { modes: [...x.modes] } : {}) } as T;
};
const TERM_MODES: Array<[TaskTermMode, string]> = [['date', 'До даты'], ['until_used', 'До использования']];
/** mode: false — только пункты, true — пункты и поля одним списком (шаблон), 'fields' — только поля ввода */
function stepsEditor(initial: TaskTemplateStep[], mode: boolean | 'fields', onChange?: () => void) {
  const withFields = mode === true;
  const fieldsOnly = mode === 'fields';
  let steps: Step[] = initial.map(toStep);
  const host = h('div', { class: 'b24-task-form__steps' });
  const empty = h('div', { class: 'b24-task__muted b24-task-form__empty' }, withFields ? t('Пунктов и полей пока нет') : fieldsOnly ? t('Полей пока нет') : t('Пунктов пока нет'));
  const types: Array<[TaskTemplateFieldType, string]> = [['text', t('Текст')], ['number', t('Число')], ['money', t('Сумма, ₽')], ['photo', t('Фото')], ['select', t('Список')], ['term', t('Срок действия')]];
  let focusKey: string | null = null;
  const iconBtn = (label: string, icn: Parameters<typeof icon>[0], onClick: () => void, disabled = false) => {
    const b = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--icon b24-btn--xs', 'aria-label': label, title: label, disabled }, html(icon(icn, { size: 14 })));
    b.addEventListener('click', onClick);
    return b;
  };
  /** варианты списка: подпись, значение, порядок (↑ ↓), удалить, «+ Вариант» */
  const optionsEditor = (s: FieldStep) => {
    const opts = (s.options ??= []);
    if (!opts.length) opts.push({ value: '', label: '' });
    const rows = h('div', { class: 'b24-task-form__optrows' });
    let focusIdx: number | null = null;
    const paint = () => {
      rows.replaceChildren(...opts.map((o, i) => {
        const lab = h('input', { type: 'text', class: 'b24-input b24-input--sm', value: o.label, placeholder: t('Подпись варианта'), 'aria-label': t('Подпись варианта'), maxlength: '80' }) as HTMLInputElement;
        lab.addEventListener('input', () => { o.label = lab.value; onChange?.(); });
        lab.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); if (lab.value.trim()) add(); } });
        const val = h('input', { type: 'text', class: 'b24-input b24-input--sm b24-task-form__code', value: o.value, placeholder: t('значение'), 'aria-label': t('Значение варианта'), maxlength: '40', spellcheck: 'false' }) as HTMLInputElement;
        val.addEventListener('input', () => { o.value = val.value.trim(); onChange?.(); });
        const move = (to: number) => { const [x] = opts.splice(i, 1); opts.splice(to, 0, x); paint(); onChange?.(); };
        return h('div', { class: 'b24-task-form__opt' }, h('span', { class: 'b24-task-form__optnum', 'aria-hidden': 'true' }, `${i + 1}.`), lab, val,
          h('span', { class: 'b24-task-form__flags' },
            iconBtn(t('Выше'), 'chevronUp', () => move(i - 1), i === 0), iconBtn(t('Ниже'), 'chevronDown', () => move(i + 1), i === opts.length - 1),
            iconBtn(t('Удалить вариант'), 'close', () => { opts.splice(i, 1); paint(); onChange?.(); })));
      }));
      if (focusIdx != null) { rows.querySelectorAll<HTMLInputElement>('.b24-task-form__opt input[aria-label]')[focusIdx * 2]?.focus(); focusIdx = null; }
    };
    const add = () => { opts.push({ value: '', label: '' }); focusIdx = opts.length - 1; paint(); };
    const addBtn = h('button', { type: 'button', class: 'b24-btn b24-btn--link b24-btn--sm' }, html(icon('plus', { size: 14 })), t('Вариант'));
    addBtn.addEventListener('click', add);
    paint();
    return h('div', { class: 'b24-task-form__opts', role: 'group', 'aria-label': t('Варианты') }, rows, addBtn);
  };
  /** режимы срока действия: «До даты», «До использования» — хотя бы один */
  const modesEditor = (s: FieldStep) => {
    const cur = new Set<TaskTermMode>(s.modes?.length ? s.modes : TERM_MODES.map(([m]) => m));
    s.modes = TERM_MODES.map(([m]) => m).filter((m) => cur.has(m));
    const box = h('div', { class: 'b24-task-form__modes', role: 'group', 'aria-label': t('Режимы срока') });
    for (const [m, label] of TERM_MODES) {
      const cb = h('input', { type: 'checkbox', value: m }) as HTMLInputElement;
      cb.checked = cur.has(m);
      cb.addEventListener('change', () => {
        if (!cb.checked && cur.size === 1) { cb.checked = true; return; }
        if (cb.checked) cur.add(m); else cur.delete(m);
        s.modes = TERM_MODES.map(([x]) => x).filter((x) => cur.has(x));
      });
      box.append(h('label', { class: 'b24-check b24-task-form__mode' }, cb, h('span', {}, t(label))));
    }
    return box;
  };
  const toggle = (label: string, on: boolean, cb: (v: boolean) => void, icn: Parameters<typeof icon>[0]) => {
    const b = h('button', { type: 'button', class: `b24-task-form__flag${on ? ' is-on' : ''}`, 'aria-pressed': String(on), title: label, 'aria-label': label }, html(icon(icn, { size: 14 })), h('span', {}, label)) as HTMLButtonElement;
    b.addEventListener('click', () => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(v)); b.classList.toggle('is-on', v); cb(v); });
    return b;
  };
  const sortable: SortableHandle = createSortable(host, {
    items: [],
    label: withFields ? t('Пункты и поля') : fieldsOnly ? t('Поля ввода') : t('Пункты чек-листа'),
    renderItem: (it, content) => {
      const s = steps.find((x) => x.key === it.id);
      if (!s) return;
      const rm = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--icon b24-btn--xs b24-task-form__rm', 'aria-label': t('Удалить'), title: t('Удалить') }, html(icon('close', { size: 14 })));
      rm.addEventListener('click', () => { steps = steps.filter((x) => x.key !== s.key); sync(); });
      if (s.kind === 'item') {
        const inp = h('input', { type: 'text', class: 'b24-input b24-input--sm', value: s.text, placeholder: t('Что сделать'), 'aria-label': t('Пункт'), 'data-key': s.key, maxlength: '255' }) as HTMLInputElement;
        inp.addEventListener('input', () => { s.text = inp.value; });
        inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); if (inp.value.trim()) add('item'); } });
        content.append(h('div', { class: 'b24-task-form__step' },
          h('span', { class: 'b24-task-form__kind', title: t('Пункт') }, html(icon('checkCircle', { size: 16 }))), inp,
          h('span', { class: 'b24-task-form__flags' }, toggle(t('Обязательный пункт'), !!s.required, (v) => { s.required = v; }, 'warning'), toggle(t('Нужно фото'), !!s.needPhoto, (v) => { s.needPhoto = v; }, 'image')), rm));
      } else {
        const inp = h('input', { type: 'text', class: 'b24-input b24-input--sm', value: s.label, placeholder: t('Подпись поля'), 'aria-label': t('Подпись поля'), 'data-key': s.key, maxlength: '120' }) as HTMLInputElement;
        inp.addEventListener('input', () => { s.label = inp.value; onChange?.(); });
        const sel = h('select', { class: 'b24-select b24-select--sm', 'aria-label': t('Тип поля') }, ...types.map(([v, l]) => h('option', { value: v, ...(v === s.type ? { selected: '' } : {}) }, l))) as HTMLSelectElement;
        // список и срок действия — настройка под строкой: варианты / режимы
        const extra = h('div', { class: 'b24-task-form__fieldextra' });
        const paintExtra = () => {
          extra.replaceChildren(...(s.type === 'select' ? [optionsEditor(s)] : s.type === 'term' ? [modesEditor(s)] : []));
          extra.hidden = !extra.childElementCount;
        };
        sel.addEventListener('change', () => { s.type = sel.value as TaskTemplateFieldType; paintExtra(); onChange?.(); });
        const code = h('input', { type: 'text', class: 'b24-input b24-input--sm b24-task-form__code', value: s.code ?? '', placeholder: t('код'), 'aria-label': t('Код поля'), maxlength: '40', spellcheck: 'false' }) as HTMLInputElement;
        code.addEventListener('input', () => { s.code = code.value.trim(); onChange?.(); });
        paintExtra();
        content.append(h('div', { class: 'b24-task-form__stepwrap' }, h('div', { class: 'b24-task-form__step is-field' },
          h('span', { class: 'b24-task-form__kind', title: t('Поле ввода') }, html(icon('edit', { size: 16 }))), inp, selectField(sel), code,
          h('span', { class: 'b24-task-form__flags' }, toggle(t('Обязательное поле'), !!s.required, (v) => { s.required = v; }, 'warning')), rm), extra));
      }
    },
    onReorder: (ids) => { steps = ids.map((k) => steps.find((x) => x.key === k)!).filter(Boolean); onChange?.(); },
  });
  const sync = () => {
    sortable.setItems(steps.map((s) => ({ id: s.key, title: s.kind === 'item' ? s.text || t('Пункт') : s.label || t('Поле') })));
    empty.hidden = steps.length > 0;
    if (focusKey) { host.querySelector<HTMLInputElement>(`input[data-key="${focusKey}"]`)?.focus(); focusKey = null; }
    onChange?.();
  };
  const add = (kind: 'item' | 'field') => {
    const s: Step = kind === 'item' ? { kind, text: '', key: uid() } : { kind, label: '', type: 'text', key: uid() };
    steps.push(s);
    focusKey = s.key;
    sync();
  };
  const addItem = h('button', { type: 'button', class: 'b24-btn b24-btn--link b24-btn--sm' }, html(icon('plus', { size: 14 })), t('Пункт'));
  addItem.addEventListener('click', () => add('item'));
  const btns = h('div', { class: 'b24-task-form__add' }, ...(fieldsOnly ? [] : [addItem]));
  if (withFields || fieldsOnly) {
    const addField = h('button', { type: 'button', class: 'b24-btn b24-btn--link b24-btn--sm' }, html(icon('plus', { size: 14 })), t('Поле ввода'));
    addField.addEventListener('click', () => add('field'));
    btns.append(addField);
  }
  const element = h('div', { class: 'b24-task-form__list' }, empty, host, btns);
  sync();
  return {
    element,
    get: (): TaskTemplateStep[] => steps.map(({ key: _k, ...rest }) => (rest.kind === 'field' ? fieldOut(rest) : rest) as TaskTemplateStep),
    /** поля как есть (с ключами и незачищенными вариантами) — для списка полей согласования */
    raw: (): Step[] => steps,
    set(next: TaskTemplateStep[]) { steps = next.map(toStep); sync(); },
    destroy() { sortable.destroy(); },
  };
}

/** Общая часть формы: заголовок, описание, исполнитель, переключатели, оплата, пункты */
function baseForm(o: CommonFormOptions, v: Partial<TaskFormData>, withFields: boolean, steps: TaskTemplateStep[], onStepsChange?: () => void) {
  const titleIn = titleArea({ class: 'b24-input b24-taskform__title-in', id: `b24-tf-title-${uid()}`, placeholder: t('Что нужно сделать') }, v.title ?? '');
  const descIn = h('textarea', { class: 'b24-textarea', rows: '3', placeholder: t('Подробности, ссылки, адрес') }) as HTMLTextAreaElement;
  descIn.value = v.description ?? '';
  const who = assigneePicker(o, v.assignee ?? null);
  const urgent = sw(t('Срочно'), !!v.urgent);
  const photo = sw(t('Нужно фото'), !!v.needPhoto);
  const review = sw(t('Нужна проверка'), !!v.needReview);
  const payIn = h('input', { type: 'text', inputmode: 'decimal', class: 'b24-input', placeholder: '0', value: v.pay != null ? String(v.pay) : '' }) as HTMLInputElement;
  const list = stepsEditor(steps, withFields, onStepsChange);
  const fill = (d: Partial<TaskFormData>) => {
    if (d.title != null) { titleIn.value = d.title; titleIn.fit(); }
    if (d.description != null) descIn.value = d.description;
    if (d.assignee !== undefined) who.set(d.assignee);
    if (d.urgent != null) urgent.input.checked = d.urgent;
    if (d.needPhoto != null) photo.input.checked = d.needPhoto;
    if (d.needReview != null) review.input.checked = d.needReview;
    if (d.pay !== undefined) payIn.value = d.pay != null ? String(d.pay) : '';
    if (d.checklist) list.set(d.checklist.map((x) => ({ kind: 'item', ...x })));
  };
  return { titleIn, descIn, who, urgent, photo, review, payIn, list, fill };
}

const PERIOD_ERR = () => t('Введите сумму числом');

function deadlineBox(o: TaskFormOptions, init: number | null) {
  const dateIn = h('input', { type: 'text', class: 'b24-input', 'aria-label': t('Дата'), autocomplete: 'off', placeholder: t('дд.мм.гггг') }) as HTMLInputElement;
  const timeIn = h('input', { type: 'text', class: 'b24-input b24-task-form__time', 'aria-label': t('Время'), autocomplete: 'off', placeholder: 'чч:мм' }) as HTMLInputElement;
  const set = (at: number | null) => {
    if (at == null) { dateIn.value = ''; timeIn.value = ''; paint(); return; }
    const d = new Date(at);
    dateIn.value = formatDate(d); timeIn.value = formatTime(d.getHours() * 60 + d.getMinutes()); paint();
  };
  const get = (): number | null | undefined => {
    if (!dateIn.value.trim() && !timeIn.value.trim()) return null;
    const d = parseDate(dateIn.value);
    if (!d) return undefined;
    const m = parseTime(timeIn.value) ?? 23 * 60 + 59;
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(m / 60), m % 60).getTime();
  };
  const at = (base: Date, hhmm: string) => { const m = parseTime(hhmm) ?? 0; return new Date(base.getFullYear(), base.getMonth(), base.getDate(), Math.floor(m / 60), m % 60).getTime(); };
  const quick: Array<[string, string, () => number | null]> = [
    ['1h', t('Через 1 ч'), () => Math.ceil((Date.now() + 3600e3) / 300e3) * 300e3],
    ...(o.shiftEnd ? [['shift', t('До конца смены'), () => o.shiftEnd ?? null] as [string, string, () => number | null]] : []),
    ['today', t('Сегодня'), () => { const x = at(new Date(), o.todayAt ?? '18:00'); return x > Date.now() ? x : Math.ceil((Date.now() + 3600e3) / 300e3) * 300e3; }],
    ['tomorrow', t('Завтра'), () => at(addDays(new Date(), 1), o.tomorrowAt ?? '10:00')],
    ['none', t('Без срока'), () => null],
  ];
  const qBox = h('div', { class: 'b24-task-form__quick', role: 'group', 'aria-label': t('Быстрый выбор срока') });
  const qBtns = quick.map(([id, label, fn]) => {
    const b = h('button', { type: 'button', class: 'b24-task-form__chip', 'data-quick': id, 'aria-pressed': 'false' }, label);
    b.addEventListener('click', () => { const v = fn(); set(v); b.setAttribute('aria-pressed', 'true'); b.classList.add('is-active'); });
    qBox.append(b);
    return b;
  });
  const paint = () => qBtns.forEach((b) => { b.setAttribute('aria-pressed', 'false'); b.classList.remove('is-active'); });
  const dp = datepicker(dateIn, { min: startOfDay(new Date()), onChange: paint });
  const tp = timepicker(timeIn, { step: 15, strict: false, onChange: paint });
  dateIn.addEventListener('input', paint); timeIn.addEventListener('input', paint);
  set(init);
  const element = h('div', { class: 'b24-task-form__deadline' }, h('div', { class: 'b24-task-form__dt' }, dateIn, timeIn), qBox);
  return { element, get, set, destroy() { dp.destroy(); tp.destroy(); } };
}

function templateMenu(btn: HTMLElement, list: TaskTemplateRef[], pick: (tpl: TaskTemplateRef) => void) {
  openMenuUnder(btn, list.length ? list.map((x) => ({ label: x.name, icon: 'file' as const, onClick: () => pick(x) })) : [{ label: t('Шаблонов нет'), disabled: true }]);
}

/** Окно новой задачи (или правки: value). Результат — данные формы или null. */
export function taskForm(options: TaskFormOptions = {}): Promise<TaskFormData | null> {
  const v = options.value ?? {};
  const f = baseForm(options, v, false, (v.checklist ?? []).map((x) => ({ kind: 'item', ...x })));
  const dl = deadlineBox(options, v.deadline ?? null);
  const error = h('div', { class: 'b24-task-form__error', role: 'alert', hidden: '' });
  let templateId: string | null = v.templateId ?? null;
  // поля шаблона — заполнение значений (редактора полей в этом окне нет)
  const fieldsFill = createTaskFieldsInput(null, { fields: v.fields ?? [], uploadPhoto: options.uploadPhoto });
  const isFill = () => (options.fieldsMode ?? (templateId ? 'fill' : 'edit')) === 'fill';
  const fieldsField = field(t('Поля ввода'), fieldsFill.element);
  const syncFields = () => { fieldsField.hidden = !isFill() || !fieldsFill.get().length; };
  syncFields();
  const top: HTMLElement[] = [];
  if (options.templates) {
    const tb = h('button', { type: 'button', class: 'b24-btn b24-btn--secondary b24-btn--sm b24-task-form__tpl', 'aria-haspopup': 'menu' }, html(icon('file', { size: 14 })), h('span', {}, t('Из шаблона')), html(icon('chevronDown', { size: 14 })));
    tb.addEventListener('click', () => templateMenu(tb, options.templates!, async (tpl) => {
      try {
        const data = tpl.data ?? (options.loadTemplate ? await options.loadTemplate(tpl.id) : {});
        f.fill(data);
        if (data.deadline !== undefined) dl.set(data.deadline ?? null);
        if (data.fields) fieldsFill.setFields(data.fields);
        templateId = tpl.id;
        syncFields();
        tb.querySelector('span')!.textContent = tpl.name;
      } catch { error.textContent = t('Не удалось загрузить шаблон'); error.hidden = false; }
    }));
    top.push(h('div', { class: 'b24-task-form__top' }, tb));
  }
  const body = h('div', { class: 'b24-task-form' },
    ...top,
    field(t('Задача'), f.titleIn, { required: true, id: f.titleIn.id }),
    field(t('Описание'), f.descIn),
    field(t('Кому'), f.who.element, { required: options.requireAssignee !== false }),
    field(t('Срок'), dl.element),
    ...(v.links?.length || v.clientPhone ? [field(t('Связано'), taskLinks(v)!)] : []),
    h('div', { class: 'b24-task-form__switches' }, f.urgent.el, f.photo.el, f.review.el),
    ...(options.showPay ? [field(t('Оплата, ₽'), f.payIn)] : []),
    field(t('Чек-лист'), f.list.element),
    fieldsField,
    error);
  return new Promise((resolve) => {
    const fail = (msg: string, focus?: HTMLElement) => { error.textContent = msg; error.hidden = false; focus?.focus(); return false; };
    let busy = false;
    const m = modal({
      title: options.title ?? (v.title ? t('Задача') : t('Новая задача')),
      content: body,
      size: 'lg',
      buttons: [
        {
          text: options.submitText ?? (v.title ? t('Сохранить') : t('Поставить задачу')), variant: 'success', closes: false,
          onClick: (ctx) => {
            if (busy) return false;
            error.hidden = true;
            const title = f.titleIn.value.trim();
            if (!title) return fail(t('Введите задачу'), f.titleIn);
            const assignee = f.who.get();
            if (!assignee && options.requireAssignee !== false) return fail(t('Выберите, кому поставить задачу'));
            const deadline = dl.get();
            if (deadline === undefined) return fail(t('Проверьте дату срока'));
            const pay = options.showPay ? num(f.payIn.value) : null;
            if (pay != null && Number.isNaN(pay)) return fail(PERIOD_ERR(), f.payIn);
            if (!fieldsField.hidden && !fieldsFill.validate()) return fail(t('Заполните обязательные поля'));
            const data: TaskFormData = {
              title, description: f.descIn.value.trim(), assignee, deadline, urgent: f.urgent.input.checked, needPhoto: f.photo.input.checked, needReview: f.review.input.checked,
              pay: pay ?? null, checklist: f.list.get().filter((s): s is Extract<TaskTemplateStep, { kind: 'item' }> => s.kind === 'item' && !!s.text.trim()).map(({ kind: _k, ...x }) => ({ ...x, text: x.text.trim() })),
              templateId,
              ...(!fieldsField.hidden ? { fields: fieldsFill.get() as TaskFormField[] } : v.fields !== undefined ? { fields: v.fields } : {}),
              ...(v.badge !== undefined ? { badge: v.badge } : {}), ...(v.links !== undefined ? { links: v.links } : {}), ...(v.clientPhone !== undefined ? { clientPhone: v.clientPhone } : {}),
            };
            const done = (r: void | boolean | string) => { if (typeof r === 'string') return fail(r); if (r === false) return false; void ctx.close(data); return false; };
            const r = options.onSubmit?.(data);
            if (r && typeof (r as Promise<unknown>).then === 'function') {
              busy = true;
              void (r as Promise<void | boolean | string>).then(done, () => fail(t('Не удалось сохранить'))).finally(() => { busy = false; });
              return false;
            }
            return done(r as void | boolean | string);
          },
        },
        { text: t('Отмена'), variant: 'link' },
      ],
    });
    m.element.classList.add('b24-task-form-modal');
    queueMicrotask(() => { if (!v.title) f.titleIn.focus(); });
    void m.result.then((res) => { dl.destroy(); f.who.destroy(); f.list.destroy(); fieldsFill.destroy(); resolve((res as TaskFormData | undefined) ?? null); });
  });
}

/* ── Редактор шаблона ── */
export type TaskRepeat =
  | { type: 'none' }
  | { type: 'shiftStart'; positionId?: string | null }
  | { type: 'shiftEnd'; positionId?: string | null }
  | { type: 'daily'; time: string }
  | { type: 'weekdays'; days: number[]; time: string }
  | { type: 'weekly'; day: number; time: string }
  | { type: 'monthly'; day: number; time: string };
/** срок в шаблоне — относительный */
export type TaskTemplateDeadline = { type: 'none' } | { type: 'hours'; hours: number } | { type: 'shiftEnd' } | { type: 'time'; time: string };
export interface TaskTemplateData {
  name: string;
  title: string;
  description: string;
  assignee: TaskAssignee | null;
  deadline: TaskTemplateDeadline;
  urgent: boolean;
  needPhoto: boolean;
  needReview: boolean;
  pay: number | null;
  /** пункты и поля ввода в одном порядке */
  steps: TaskTemplateStep[];
  repeat: TaskRepeat;
  /** публиковать задачу в чат при создании по шаблону */
  publishToChat: boolean;
  /** бейдж задач по шаблону: текст и цвет */
  badge?: TaskBadge | null;
  /** согласование: поле (код) больше gt → согласуют должности groups */
  approval?: TaskApprovalRule | null;
  /** где показывать шаблон: значения из options.places (секция «Где показывать»); есть только при заданных places */
  places?: string[];
  /** отдельной вкладкой в карточке (рядом с «Задача» в ленте); только вместе с непустым places */
  tab?: boolean;
  /** настройки приложения, кит не трогает: вернутся как пришли в value */
  behavior?: unknown;
}
export interface TemplateEditorOptions extends CommonFormOptions {
  value?: Partial<TaskTemplateData>;
  /** кто может согласовывать (секция «Согласование»); по умолчанию — positions */
  approvalGroups?: Array<{ id: string; name: string }>;
  /** палитра цветов бейджа (#rrggbb) */
  badgeColors?: string[];
  /** секция «Где показывать»: карточки, в которых предлагать шаблон ({ value: 'order', label: 'Карточка заказа' }); без опции секции нет */
  places?: Array<{ value: string; label: string }>;
  onSubmit?: (data: TaskTemplateData) => void | boolean | string | Promise<void | boolean | string>;
  /** кнопка «Удалить шаблон» (только при правке); вернуть false — не закрывать */
  onDelete?: () => void | boolean | Promise<void | boolean>;
}
/** Результат: данные шаблона, null — закрыли, 'deleted' — удалили (onDelete) */
export function templateEditor(options: TemplateEditorOptions = {}): Promise<TaskTemplateData | 'deleted' | null> {
  const v = options.value ?? {};
  let onSteps: (() => void) | null = null;
  const f = baseForm(options, { ...v, deadline: null, checklist: undefined }, true, v.steps ?? [], () => onSteps?.());
  const nameIn = h('input', { type: 'text', class: 'b24-input', id: `b24-te-name-${uid()}`, maxlength: '120', placeholder: t('Например, «Закрытие смены»'), value: v.name ?? '' }) as HTMLInputElement;
  const error = h('div', { class: 'b24-task-form__error', role: 'alert', hidden: '' });
  /* бейдж: текст и цвет из палитры, рядом — как будет выглядеть */
  const BADGE_COLORS = options.badgeColors ?? ['#e5483f', '#faa72c', '#2fc6a7', '#2fc6f6', '#853af5', '#ff5ba6', '#828b95'];
  const badgeText = h('input', { type: 'text', class: 'b24-input b24-task-form__badgetext', maxlength: '40', placeholder: t('Например, «Рекламация»'), 'aria-label': t('Текст бейджа'), value: v.badge?.text ?? '' }) as HTMLInputElement;
  const badgeColorsHost = h('div', { class: 'b24-task-form__badgecolors' });
  const badgePreview = h('span', { class: 'b24-task-form__badgepreview', 'aria-hidden': 'true' });
  const paintBadge = () => { const text = badgeText.value.trim(); badgePreview.replaceChildren(...(text ? [taskBadge({ text, color: colors.getValue() }, 'md')] : [])); };
  const colors = createColors(badgeColorsHost, { colors: BADGE_COLORS, value: v.badge?.color ?? BADGE_COLORS[0], ariaLabel: t('Цвет бейджа'), onChange: () => paintBadge() });
  badgeText.addEventListener('input', paintBadge);
  paintBadge();
  /* согласование: поле (число / сумма / список) больше порога → согласуют должности */
  const appr0 = v.approval ?? null;
  const apprOn = sw(t('Нужно согласование'), !!appr0);
  const apprField = h('select', { class: 'b24-select', 'aria-label': t('Поле для согласования') }) as HTMLSelectElement;
  const apprGt = h('input', { type: 'text', inputmode: 'decimal', class: 'b24-input b24-task-form__short', 'aria-label': t('Порог'), placeholder: '10', value: appr0 ? String(appr0.gt) : '' }) as HTMLInputElement;
  const apprGroupsHost = h('div', { class: 'b24-task-form__apprgroups' });
  const groupsList = options.approvalGroups ?? options.positions ?? [];
  const apprGroups = createCombobox(apprGroupsHost, { multiple: true, items: groupsList.map((g) => ({ value: String(g.id), label: g.name })), value: (appr0?.groups ?? []).map(String), placeholder: t('Должности'), ariaLabel: t('Согласуют'), searchable: groupsList.length > 7, emptyText: t('Должностей нет') });
  // id групп наружу — того же типа, что пришли в positions / approvalGroups (число остаётся числом)
  const groupId = (s: string): string | number => { const g = groupsList.find((x) => String(x.id) === s); return g ? (g.id as string | number) : s; };
  let apprInit: string = appr0?.field ?? '';
  const apprFields = () => f.list.raw().filter((s): s is FieldStep => s.kind === 'field' && (s.type === 'number' || s.type === 'money' || s.type === 'select'));
  const refreshApproval = () => {
    const fields = apprFields();
    const cur = apprField.value || apprInit;
    apprInit = '';
    apprField.replaceChildren(h('option', { value: '' }, fields.length ? t('Выберите поле') : t('Добавьте поле: число, сумма или список')), ...fields.map((s) => h('option', { value: s.key }, `${s.label || t('Поле')}${s.code ? ` (${s.code})` : ''}`)));
    apprField.value = fields.find((s) => s.key === cur || (!!cur && s.code === cur))?.key ?? '';
  };
  const apprBox = h('div', { class: 'b24-task-form__approval' },
    h('label', { class: 'b24-task-form__inline' }, h('span', {}, t('Поле')), selectField(apprField)),
    h('label', { class: 'b24-task-form__inline' }, h('span', {}, t('больше')), apprGt),
    h('div', { class: 'b24-task-form__inline b24-task-form__inline--grow' }, h('span', {}, t('согласуют')), apprGroupsHost));
  const syncAppr = () => { apprBox.hidden = !apprOn.input.checked; if (!apprBox.hidden) refreshApproval(); };
  apprOn.input.addEventListener('change', syncAppr); syncAppr();
  onSteps = () => { if (!apprBox.hidden) refreshApproval(); };
  /* где показывать: чекбоксы карточек и переключатель «Отдельной вкладкой» (активен, когда отмечено хоть одно место) */
  const placesList = options.places ?? [];
  const placeCbs = placesList.map((pl) => {
    const cb = h('input', { type: 'checkbox', value: pl.value }) as HTMLInputElement;
    cb.checked = (v.places ?? []).includes(pl.value);
    return { cb, el: h('label', { class: 'b24-check b24-task-form__place' }, cb, h('span', {}, pl.label)) };
  });
  const tabOn = sw(t('Отдельной вкладкой в карточке'), !!v.tab);
  const placesChecked = () => placeCbs.filter((x) => x.cb.checked).map((x) => x.cb.value);
  const syncPlaces = () => { const any = placesChecked().length > 0; tabOn.input.disabled = !any; if (!any) tabOn.input.checked = false; };
  placeCbs.forEach((x) => x.cb.addEventListener('change', syncPlaces)); syncPlaces();
  const placesSec = placesList.length
    ? field(t('Где показывать'), h('div', { class: 'b24-task-form__places' },
      h('div', { class: 'b24-task-form__places-row', role: 'group', 'aria-label': t('Показывать в карточке') }, h('span', { class: 'b24-task-form__places-label' }, t('Показывать в карточке:')), ...placeCbs.map((x) => x.el)),
      h('div', { class: 'b24-task-form__places-tab' }, tabOn.el, h('div', { class: 'b24-field__hint' }, t('Вкладка рядом с «Задача» в ленте карточки; если таких шаблонов несколько — вкладкой будет первый по порядку, остальные — в «Шаблоны ▾»')))),
      { hint: t('В каких карточках предлагать этот шаблон') })
    : null;
  /* срок */
  const dlSel = h('select', { class: 'b24-select', 'aria-label': t('Срок') },
    h('option', { value: 'none' }, t('Без срока')), h('option', { value: 'hours' }, t('Через … ч после создания')), h('option', { value: 'shiftEnd' }, t('До конца смены')), h('option', { value: 'time' }, t('К времени'))) as HTMLSelectElement;
  const dlHours = h('input', { type: 'number', class: 'b24-input b24-task-form__short', min: '1', max: '720', step: '1', 'aria-label': t('Часов'), value: '2' }) as HTMLInputElement;
  const dlTime = h('input', { type: 'text', class: 'b24-input b24-task-form__time', 'aria-label': t('Время'), placeholder: 'чч:мм', value: '18:00' }) as HTMLInputElement;
  const dl0 = v.deadline ?? { type: 'none' };
  dlSel.value = dl0.type;
  if (dl0.type === 'hours') dlHours.value = String(dl0.hours);
  if (dl0.type === 'time') dlTime.value = dl0.time;
  const tpDl = timepicker(dlTime, { step: 15, strict: false });
  const syncDl = () => { dlHours.hidden = dlSel.value !== 'hours'; dlTime.hidden = dlSel.value !== 'time'; };
  dlSel.addEventListener('change', syncDl); syncDl();
  /* повтор */
  const rep0: TaskRepeat = v.repeat ?? { type: 'none' };
  const repSel = h('select', { class: 'b24-select', 'aria-label': t('Повтор') },
    ...([['none', t('Не повторять')], ['shiftStart', t('В начале смены')], ['shiftEnd', t('В конце смены')], ['daily', t('Каждый день в…')], ['weekdays', t('По дням недели…')], ['weekly', t('Раз в неделю')], ['monthly', t('Раз в месяц')]] as Array<[string, string]>)
      .map(([val, l]) => h('option', { value: val }, l))) as HTMLSelectElement;
  repSel.value = rep0.type;
  const repTime = h('input', { type: 'text', class: 'b24-input b24-task-form__time', 'aria-label': t('Время повтора'), placeholder: 'чч:мм', value: 'time' in rep0 ? rep0.time : '09:00' }) as HTMLInputElement;
  const tpRep = timepicker(repTime, { step: 15, strict: false });
  const WD = [t('Пн'), t('Вт'), t('Ср'), t('Чт'), t('Пт'), t('Сб'), t('Вс')];
  const days = new Set<number>(rep0.type === 'weekdays' ? rep0.days : rep0.type === 'weekly' ? [rep0.day] : [1, 2, 3, 4, 5]);
  const dayBox = h('div', { class: 'b24-task-form__days', role: 'group', 'aria-label': t('Дни недели') });
  const paintDays = () => dayBox.replaceChildren(...WD.map((l, i) => {
    const d = i + 1;
    const on = days.has(d);
    const b = h('button', { type: 'button', class: `b24-task-form__chip b24-task-form__day${on ? ' is-active' : ''}`, 'aria-pressed': String(on), 'data-day': String(d) }, l);
    b.addEventListener('click', () => {
      if (repSel.value === 'weekly') { days.clear(); days.add(d); } else if (days.has(d)) { if (days.size > 1) days.delete(d); } else days.add(d);
      paintDays();
    });
    return b;
  }));
  const monthDay = h('select', { class: 'b24-select b24-task-form__short', 'aria-label': t('День месяца') }, ...Array.from({ length: 31 }, (_, i) => h('option', { value: String(i + 1) }, String(i + 1)))) as HTMLSelectElement;
  monthDay.value = String(rep0.type === 'monthly' ? rep0.day : 1);
  const posSel = h('select', { class: 'b24-select', 'aria-label': t('Смена должности') }, h('option', { value: '' }, t('Любая смена')), ...(options.positions ?? []).map((p) => h('option', { value: p.id }, p.name))) as HTMLSelectElement;
  posSel.value = (rep0.type === 'shiftStart' || rep0.type === 'shiftEnd') && rep0.positionId ? rep0.positionId : '';
  const monthDayField = selectField(monthDay);
  const posField = selectField(posSel);
  const repExtra = h('div', { class: 'b24-task-form__repeat-extra' });
  const syncRep = () => {
    const r = repSel.value;
    if (r === 'weekly' && days.size > 1) { const first = Math.min(...days); days.clear(); days.add(first); }
    if (r === 'weekly' || r === 'weekdays') paintDays();
    const parts: HTMLElement[] = [];
    if (r === 'shiftStart' || r === 'shiftEnd') { if (options.positions?.length) parts.push(h('label', { class: 'b24-task-form__inline' }, h('span', {}, t('Смена')), posField)); }
    else if (r === 'weekdays' || r === 'weekly') parts.push(dayBox, h('label', { class: 'b24-task-form__inline' }, h('span', {}, t('в')), repTime));
    else if (r === 'monthly') parts.push(h('label', { class: 'b24-task-form__inline' }, h('span', {}, t('числа')), monthDayField), h('label', { class: 'b24-task-form__inline' }, h('span', {}, t('в')), repTime));
    else if (r === 'daily') parts.push(h('label', { class: 'b24-task-form__inline' }, h('span', {}, t('в')), repTime));
    repExtra.replaceChildren(...parts);
    repExtra.hidden = !parts.length;
  };
  repSel.addEventListener('change', syncRep); syncRep();
  const publish = sw(t('Публиковать в чат'), v.publishToChat !== false);
  const body = h('div', { class: 'b24-task-form b24-task-form--template' },
    field(t('Название шаблона'), nameIn, { required: true, id: nameIn.id }),
    field(t('Бейдж'), h('div', { class: 'b24-task-form__badge' }, badgeText, badgeColorsHost, badgePreview), { hint: t('Показывается рядом с названием задачи в списке и карточке') }),
    field(t('Задача'), f.titleIn, { required: true, id: f.titleIn.id }),
    field(t('Описание'), f.descIn),
    field(t('Кому'), f.who.element),
    h('div', { class: 'b24-task-form__row' },
      field(t('Срок'), h('div', { class: 'b24-task-form__dt' }, selectField(dlSel), dlHours, dlTime)),
      field(t('Повтор'), h('div', { class: 'b24-task-form__repeat' }, selectField(repSel), repExtra))),
    h('div', { class: 'b24-task-form__switches' }, f.urgent.el, f.photo.el, f.review.el, publish.el),
    ...(options.showPay ? [field(t('Оплата, ₽'), f.payIn)] : []),
    field(t('Пункты и поля ввода'), f.list.element, { hint: t('Перетащите, чтобы поменять порядок. Поля заполняет исполнитель: текст, число, сумма, фото, список вариантов или срок действия.') }),
    field(t('Согласование'), h('div', { class: 'b24-task-form__apprsec' }, apprOn.el, apprBox), { hint: t('Значение поля больше порога — задача уходит на согласование выбранным должностям') }),
    ...(placesSec ? [placesSec] : []),
    error);
  return new Promise((resolve) => {
    const fail = (msg: string, focus?: HTMLElement) => { error.textContent = msg; error.hidden = false; focus?.focus(); return false; };
    let busy = false;
    const buttons: Parameters<typeof modal>[0]['buttons'] = [
      {
        text: options.submitText ?? t('Сохранить шаблон'), variant: 'success', closes: false,
        onClick: (ctx) => {
          if (busy) return false;
          error.hidden = true;
          const name = nameIn.value.trim();
          if (!name) return fail(t('Введите название шаблона'), nameIn);
          const title = f.titleIn.value.trim();
          if (!title) return fail(t('Введите задачу'), f.titleIn);
          const assignee = f.who.get();
          if (!assignee && options.requireAssignee === true) return fail(t('Выберите, кому ставить задачу'));
          const pay = options.showPay ? num(f.payIn.value) : null;
          if (pay != null && Number.isNaN(pay)) return fail(PERIOD_ERR(), f.payIn);
          const steps = f.list.get().filter((s) => (s.kind === 'item' ? s.text.trim() : s.label.trim()));
          const codes = steps.filter((s): s is Extract<TaskTemplateStep, { kind: 'field' }> => s.kind === 'field').map((s) => s.code).filter(Boolean);
          if (new Set(codes).size !== codes.length) return fail(t('Коды полей не должны повторяться'));
          for (const s of steps) {
            if (s.kind !== 'field' || s.type !== 'select') continue;
            const vals = (s.options ?? []).map((o) => o.value);
            if (!vals.length) return fail(t('У поля «{label}» добавьте варианты', { label: s.label }));
            if (new Set(vals).size !== vals.length) return fail(t('Значения вариантов поля «{label}» не должны повторяться', { label: s.label }));
          }
          let approval: TaskApprovalRule | null = null;
          if (apprOn.input.checked) {
            const s = apprFields().find((x) => x.key === apprField.value);
            if (!s) return fail(t('Выберите поле для согласования'), apprField);
            if (!s.code?.trim()) return fail(t('Укажите код у поля «{label}»: по нему проверяется согласование', { label: s.label || t('Поле') }));
            const gt = num(apprGt.value);
            if (gt == null || Number.isNaN(gt)) return fail(t('Укажите порог числом'), apprGt);
            const groups = (apprGroups.getValue() as string[] | null) ?? [];
            if (!groups.length) return fail(t('Выберите, кто согласует'));
            approval = { field: s.code.trim(), gt, groups: groups.map(groupId) };
          }
          const badgeTxt = badgeText.value.trim();
          const time = (inp: HTMLInputElement) => { const m = parseTime(inp.value); return m == null ? null : formatTime(m); };
          let deadline: TaskTemplateDeadline = { type: 'none' };
          if (dlSel.value === 'hours') { const n = Number(dlHours.value); if (!(n >= 1)) return fail(t('Укажите, через сколько часов срок'), dlHours); deadline = { type: 'hours', hours: Math.round(n) }; }
          else if (dlSel.value === 'shiftEnd') deadline = { type: 'shiftEnd' };
          else if (dlSel.value === 'time') { const tm = time(dlTime); if (!tm) return fail(t('Проверьте время срока'), dlTime); deadline = { type: 'time', time: tm }; }
          let repeat: TaskRepeat = { type: 'none' };
          const r = repSel.value;
          if (r === 'shiftStart' || r === 'shiftEnd') repeat = { type: r, positionId: posSel.value || null };
          else if (r !== 'none') {
            const tm = time(repTime);
            if (!tm) return fail(t('Проверьте время повтора'), repTime);
            if (r === 'daily') repeat = { type: 'daily', time: tm };
            else if (r === 'weekdays') repeat = { type: 'weekdays', days: [...days].sort((a, b) => a - b), time: tm };
            else if (r === 'weekly') repeat = { type: 'weekly', day: [...days][0] ?? 1, time: tm };
            else if (r === 'monthly') repeat = { type: 'monthly', day: Number(monthDay.value), time: tm };
          }
          const data: TaskTemplateData = {
            name, title, description: f.descIn.value.trim(), assignee, deadline, urgent: f.urgent.input.checked, needPhoto: f.photo.input.checked, needReview: f.review.input.checked,
            pay: pay ?? null, steps: steps.map((s) => (s.kind === 'item' ? { ...s, text: s.text.trim() } : { ...s, label: s.label.trim() })), repeat, publishToChat: publish.input.checked,
            badge: badgeTxt ? { text: badgeTxt, color: colors.getValue() } : null, approval,
            ...(placesList.length ? { places: placesChecked(), tab: placesChecked().length > 0 && tabOn.input.checked } : {}),
            ...(v.behavior !== undefined ? { behavior: v.behavior } : {}),
          };
          const done = (res: void | boolean | string) => { if (typeof res === 'string') return fail(res); if (res === false) return false; void ctx.close(data); return false; };
          const res = options.onSubmit?.(data);
          if (res && typeof (res as Promise<unknown>).then === 'function') {
            busy = true;
            void (res as Promise<void | boolean | string>).then(done, () => fail(t('Не удалось сохранить'))).finally(() => { busy = false; });
            return false;
          }
          return done(res as void | boolean | string);
        },
      },
      { text: t('Отмена'), variant: 'link' },
    ];
    if (options.onDelete && v.name) buttons.push({
      text: t('Удалить шаблон'), variant: 'link', closes: false,
      onClick: (ctx) => {
        const r = options.onDelete!();
        const fin = (x: void | boolean) => { if (x !== false) void ctx.close('deleted'); };
        if (r && typeof (r as Promise<unknown>).then === 'function') void (r as Promise<void | boolean>).then(fin); else fin(r as void | boolean);
        return false;
      },
    });
    const m = modal({ title: options.title ?? (v.name ? t('Шаблон задачи') : t('Новый шаблон задачи')), content: body, size: 'lg', buttons });
    m.element.classList.add('b24-task-form-modal');
    queueMicrotask(() => { if (!v.name) nameIn.focus(); });
    void m.result.then((res) => { tpDl.destroy(); tpRep.destroy(); f.who.destroy(); f.list.destroy(); colors.destroy(); apprGroups.destroy(); resolve((res as TaskTemplateData | 'deleted' | undefined) ?? null); });
  });
}

/* ── Черновик задачи: поля и выборы, общие для быстрой формы и формы в слайдере ── */
function taskDraft(options: TaskFormOptions, v: Partial<TaskFormData>) {
  let assignee: TaskAssignee | null = v.assignee ?? null;
  let deadline: number | null = v.deadline ?? null;
  let urgent = !!v.urgent;
  let needPhoto = !!v.needPhoto;
  let needReview = !!v.needReview;
  let templateId: string | null = v.templateId ?? null;
  /* бейдж, связи и телефон клиента — приходят в value (открытие формы с карточки заказа) или из шаблона; в форме только показ, наружу как есть */
  let badge: TaskBadge | null | undefined = v.badge;
  let links: TaskLink[] | undefined = v.links;
  let clientPhone: string | null | undefined = v.clientPhone;
  const badgeEl = h('span', { class: 'b24-quicktask__badge' });
  const linksBox = h('span', { class: 'b24-quicktask__static' });
  const linksRow = h('div', { class: 'b24-quicktask__row b24-quicktask__linksrow' }, h('span', { class: 'b24-quicktask__label' }, t('Связано')), linksBox);
  const paintMeta = () => {
    badgeEl.replaceChildren(...(badge?.text ? [taskBadge(badge, 'md')] : []));
    badgeEl.hidden = !badge?.text;
    const box = taskLinks({ links, clientPhone });
    linksBox.replaceChildren(...(box ? [box] : []));
    linksRow.hidden = !box;
  };
  paintMeta();
  const titleIn = titleArea({ class: 'b24-quicktask__title', placeholder: t('Название задачи'), 'aria-label': t('Название задачи') }, v.title ?? '');
  const descIn = h('textarea', { class: 'b24-quicktask__desc', rows: '1', placeholder: t('Описание'), 'aria-label': t('Описание') }) as HTMLTextAreaElement;
  descIn.value = v.description ?? '';
  const fitDesc = (max = 200) => { descIn.style.height = 'auto'; descIn.style.height = `${Math.min(max, descIn.scrollHeight)}px`; };
  descIn.addEventListener('input', () => fitDesc());
  const fire = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--icon b24-quicktask__urgent', 'aria-pressed': String(urgent), 'aria-label': t('Срочно'), title: t('Срочно') }, html(icon('flame', { size: 20 }))) as HTMLButtonElement;
  fire.addEventListener('click', () => { urgent = !urgent; fire.setAttribute('aria-pressed', String(urgent)); });

  /* «Исполнитель» и «Крайний срок»: значение — кнопка, выбор — во всплывающем окне */
  const whoBtn = h('button', { type: 'button', class: 'b24-quicktask__value', 'data-row': 'assignee' }) as HTMLButtonElement;
  const dlBtn = h('button', { type: 'button', class: 'b24-quicktask__value', 'data-row': 'deadline' }) as HTMLButtonElement;
  const paintWho = () => {
    const a = assignee;
    const label = !a ? t('Выбрать') : a.type === 'user' ? a.name : a.type === 'position' ? `${t('Должность')}: ${a.name}` : a.name ? `${t('Любой на смене')} · ${a.name}` : t('Любой на смене');
    whoBtn.classList.toggle('is-empty', !a);
    whoBtn.replaceChildren(...(a?.type === 'user' ? [html(avatarHtml(a.name, a.avatar, 'xs')).firstElementChild!] : [html(icon(a ? 'users' : 'userPlus', { size: 16 }))]), h('span', {}, label));
  };
  const paintDl = () => {
    dlBtn.classList.toggle('is-empty', deadline == null);
    const d = deadline != null ? new Date(deadline) : null;
    dlBtn.replaceChildren(html(icon('calendar', { size: 16 })), h('span', {}, d ? `${formatDayMonth(d)} ${formatTime(d.getHours() * 60 + d.getMinutes())}` : t('Без срока')));
  };
  paintWho(); paintDl();
  let pop: { handle: ReturnType<typeof popover>; anchor: HTMLElement } | null = null;
  const closePop = () => { const p = pop; pop = null; p?.handle.close(); };
  const openPop = (anchor: HTMLElement, content: HTMLElement, done?: () => void) => {
    if (pop?.anchor === anchor) { closePop(); return; }
    closePop();
    const handle = popover(anchor, { content, width: 380, placement: 'bottom', closeOnOutside: false, closable: false, className: 'b24-quicktask__pop', onClose: () => { done?.(); if (pop?.handle === handle) pop = null; } });
    pop = { handle, anchor };
  };
  let picker: ReturnType<typeof assigneePicker> | null = null;
  whoBtn.addEventListener('click', () => {
    picker?.destroy();
    picker = assigneePicker(options, assignee, (a) => { assignee = a; paintWho(); if (a) closePop(); });
    openPop(whoBtn, picker.element);
  });
  let dl: ReturnType<typeof deadlineBox> | null = null;
  dlBtn.addEventListener('click', () => {
    dl?.destroy();
    dl = deadlineBox(options, deadline);
    const apply = () => { const x = dl?.get(); if (x !== undefined) { deadline = x; paintDl(); } };
    dl.element.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('[data-quick]')) { apply(); closePop(); } });
    dl.element.addEventListener('change', apply);
    const ok = h('button', { type: 'button', class: 'b24-btn b24-btn--primary b24-btn--sm' }, t('Готово'));
    ok.addEventListener('click', () => { apply(); closePop(); });
    openPop(dlBtn, h('div', { class: 'b24-quicktask__dlpop' }, dl.element, h('div', { class: 'b24-quicktask__popfoot' }, ok)), apply);
  });

  /* блоки по кнопкам: чек-лист, фото, проверка, оплата */
  const steps = stepsEditor((v.checklist ?? []).map((x) => ({ kind: 'item', ...x })), false);
  const listBox = h('div', { class: 'b24-quicktask__block', hidden: v.checklist?.length ? undefined : '' }, h('div', { class: 'b24-quicktask__blocktitle' }, t('Чек-лист')), steps.element);
  const fieldSteps = stepsEditor((v.fields ?? []).map(({ value: _v, ...x }) => ({ kind: 'field', ...x })), 'fields');
  // из шаблона — поля заполняют, а не правят: значения сразу, структура только в templateEditor
  const fieldsFill = createTaskFieldsInput(null, { fields: v.fields ?? [], idPrefix: `b24-tf-${uid()}`, uploadPhoto: options.uploadPhoto });
  const isFill = () => (options.fieldsMode ?? (templateId ? 'fill' : 'edit')) === 'fill';
  const fieldsBox = h('div', { class: 'b24-quicktask__block b24-quicktask__fields', hidden: v.fields?.length ? undefined : '' }, h('div', { class: 'b24-quicktask__blocktitle' }, t('Поля ввода')), fieldSteps.element, fieldsFill.element);
  const modeWatchers: Array<(fill: boolean) => void> = [];
  const syncFieldsMode = () => {
    const fill = isFill();
    fieldsBox.classList.toggle('is-fill', fill);
    // в блоке живёт только нужный вариант: редактор структуры или заполнение
    const want = fill ? fieldsFill.element : fieldSteps.element;
    const drop = fill ? fieldSteps.element : fieldsFill.element;
    drop.remove();
    if (!want.isConnected) fieldsBox.append(want);
    fieldsFill.element.hidden = !fieldsFill.get().length;
    if (fill) fieldsBox.hidden = !fieldsFill.get().length;
    modeWatchers.forEach((cb) => cb(fill));
  };
  const payIn = h('input', { type: 'text', inputmode: 'decimal', class: 'b24-input b24-input--sm b24-quicktask__pay', placeholder: '0', 'aria-label': t('Оплата, ₽'), value: v.pay != null ? String(v.pay) : '' }) as HTMLInputElement;
  const payBox = h('div', { class: 'b24-quicktask__row', hidden: v.pay != null ? undefined : '' }, h('span', { class: 'b24-quicktask__label' }, t('Оплата, ₽')), payIn);
  const press = (b: HTMLButtonElement, on: boolean) => { b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); };
  const chip = (label: string, ic: Parameters<typeof icon>[0], on: boolean, cb: (btn: HTMLButtonElement) => void, key: string) => {
    const b = h('button', { type: 'button', class: `b24-quicktask__chip${on ? ' is-on' : ''}`, 'aria-pressed': String(on), 'data-block': key }, html(icon(ic, { size: 14 })), h('span', {}, label)) as HTMLButtonElement;
    b.addEventListener('click', () => cb(b));
    return b;
  };
  const toggleList = (b?: HTMLButtonElement | null) => {
    listBox.hidden = !listBox.hidden;
    if (b) press(b, !listBox.hidden);
    if (!listBox.hidden && !steps.get().length) (steps.element.querySelector('.b24-task-form__add .b24-btn') as HTMLButtonElement | null)?.click();
  };
  const toggleFields = (b?: HTMLButtonElement | null) => {
    if (isFill()) return;
    fieldsBox.hidden = !fieldsBox.hidden;
    if (b) press(b, !fieldsBox.hidden);
    if (!fieldsBox.hidden && !fieldSteps.get().length) (fieldSteps.element.querySelector('.b24-task-form__add .b24-btn') as HTMLButtonElement | null)?.click();
  };
  const chips = h('div', { class: 'b24-quicktask__chips' },
    chip(t('Чек-лист'), 'list', !listBox.hidden, (b) => toggleList(b), 'checklist'),
    chip(t('Поля ввода'), 'edit', !fieldsBox.hidden, (b) => toggleFields(b), 'fields'),
    chip(t('Нужно фото'), 'image', needPhoto, (b) => { needPhoto = !needPhoto; press(b, needPhoto); }, 'photo'),
    chip(t('Нужна проверка'), 'eye', needReview, (b) => { needReview = !needReview; press(b, needReview); }, 'review'),
    ...(options.showPay ? [chip(t('Оплата'), 'ticket', !payBox.hidden, (b) => { payBox.hidden = !payBox.hidden; press(b, !payBox.hidden); if (!payBox.hidden) payIn.focus(); }, 'pay')] : []));
  modeWatchers.push((fill) => { const b = chips.querySelector<HTMLButtonElement>('[data-block="fields"]'); if (b) b.hidden = fill; });
  syncFieldsMode();
  const error = h('div', { class: 'b24-task-form__error', role: 'alert', hidden: '' });
  const collect = (): TaskFormData => ({
    title: titleIn.value.trim(), description: descIn.value.trim(), assignee, deadline, urgent, needPhoto, needReview,
    pay: payBox.hidden ? null : (() => { const n = num(payIn.value); return n == null || Number.isNaN(n) ? null : n; })(),
    checklist: listBox.hidden ? [] : steps.get().filter((s): s is Extract<TaskTemplateStep, { kind: 'item' }> => s.kind === 'item' && !!s.text.trim()).map(({ kind: _k, ...x }) => ({ ...x, text: x.text.trim() })),
    // код поля: из шаблона или свой; без кода — f1, f2… по порядку
    fields: isFill() ? fieldsFill.get() as TaskFormField[] : fieldsBox.hidden ? [] : fieldSteps.get().filter((s): s is Extract<TaskTemplateStep, { kind: 'field' }> => s.kind === 'field' && !!s.label.trim()).map(({ kind: _k, id: _i, ...x }, i) => ({ code: x.code?.trim() || `f${i + 1}`, label: x.label.trim(), type: x.type, ...(x.required ? { required: true } : {}), ...(x.options ? { options: x.options } : {}), ...(x.modes ? { modes: x.modes } : {}) })),
    templateId,
    ...(badge !== undefined ? { badge } : {}), ...(links !== undefined ? { links } : {}), ...(clientPhone !== undefined ? { clientPhone } : {}),
  });
  const fail = (msg: string, focus?: HTMLElement) => { error.textContent = msg; error.hidden = false; focus?.focus(); };
  /** проверка и onSubmit: данные, если можно закрывать, иначе null (ошибка уже показана) */
  const submit = async (btn: HTMLButtonElement): Promise<TaskFormData | null> => {
    error.hidden = true;
    const data = collect();
    if (!data.title) { fail(t('Введите название задачи'), titleIn); return null; }
    if (!data.assignee && options.requireAssignee !== false) { fail(t('Выберите исполнителя'), whoBtn); return null; }
    if (options.showPay && !payBox.hidden && Number.isNaN(num(payIn.value) as number)) { fail(t('Введите сумму числом'), payIn); return null; }
    if (isFill() && !fieldsFill.validate()) { fail(t('Заполните обязательные поля')); return null; }
    const r = options.onSubmit?.(data);
    let res: void | boolean | string = r as void | boolean | string;
    if (r && typeof (r as Promise<unknown>).then === 'function') {
      btn.classList.add('is-loading'); btn.disabled = true;
      try { res = await (r as Promise<void | boolean | string>); } catch { res = t('Не удалось сохранить'); } finally { btn.classList.remove('is-loading'); btn.disabled = false; }
    }
    if (typeof res === 'string') { fail(res); return null; }
    if (res === false) return null;
    return data;
  };
  /** заполнить из шаблона */
  const fill = (d: Partial<TaskFormData>) => {
    if (d.title != null) { titleIn.value = d.title; titleIn.fit(); }
    if (d.description != null) { descIn.value = d.description; fitDesc(); }
    if (d.assignee !== undefined) { assignee = d.assignee; paintWho(); }
    if (d.deadline !== undefined) { deadline = d.deadline; paintDl(); }
    if (d.urgent != null) { urgent = d.urgent; fire.setAttribute('aria-pressed', String(urgent)); }
    const chipOf = (k: string) => chips.querySelector<HTMLButtonElement>(`[data-block="${k}"]`);
    if (d.needPhoto != null) { needPhoto = d.needPhoto; const b = chipOf('photo'); if (b) press(b, needPhoto); }
    if (d.needReview != null) { needReview = d.needReview; const b = chipOf('review'); if (b) press(b, needReview); }
    if (d.pay !== undefined) { payIn.value = d.pay != null ? String(d.pay) : ''; payBox.hidden = d.pay == null; const b = chipOf('pay'); if (b) press(b, !payBox.hidden); }
    if (d.checklist) { steps.set(d.checklist.map((x) => ({ kind: 'item', ...x }))); listBox.hidden = !d.checklist.length; const b = chipOf('checklist'); if (b) press(b, !listBox.hidden); }
    if (d.fields) { fieldSteps.set(d.fields.map(({ value: _v, ...x }) => ({ kind: 'field', ...x }))); fieldsFill.setFields(d.fields); fieldsBox.hidden = !d.fields.length; const b = chipOf('fields'); if (b) press(b, !fieldsBox.hidden); }
    if (d.templateId !== undefined) templateId = d.templateId ?? null;
    syncFieldsMode();
    if (d.badge !== undefined) badge = d.badge;
    if (d.links !== undefined) links = d.links;
    if (d.clientPhone !== undefined) clientPhone = d.clientPhone;
    paintMeta();
  };
  const destroy = () => { closePop(); picker?.destroy(); dl?.destroy(); steps.destroy(); fieldSteps.destroy(); fieldsFill.destroy(); };
  /** кнопка «Из шаблона ▾» / «Шаблоны ▾»: меню шаблонов, выбранный заполняет форму */
  const templateButton = (cls: string, label: string) => {
    if (!options.templates?.length && !options.loadTemplate) return null;
    const tb = h('button', { type: 'button', class: cls, 'aria-haspopup': 'menu', 'data-tpl': '' }, html(icon('file', { size: 14 })), h('span', {}, label), html(icon('chevronDown', { size: 14 })));
    tb.addEventListener('click', () => templateMenu(tb, options.templates ?? [], async (tpl) => {
      try {
        const data = tpl.data ?? (options.loadTemplate ? await options.loadTemplate(tpl.id) : {});
        templateId = tpl.id;
        fill(data);
        tb.querySelector('span')!.textContent = tpl.name;
      } catch { error.textContent = t('Не удалось загрузить шаблон'); error.hidden = false; }
    }));
    return tb;
  };
  return { titleIn, descIn, fitDesc, fire, badgeEl, linksRow, isFill, watchFieldsMode: (cb: (fill: boolean) => void) => { modeWatchers.push(cb); cb(isFill()); }, whoBtn, dlBtn, listBox, fieldsBox, payBox, payIn, chips, error, collect, submit, fill, toggleList, toggleFields, templateButton, closePop, hasPop: () => pop, setTemplate: (id: string | null) => { templateId = id; }, destroy };
}

/* ── Быстрая форма задачи (как «+» в чатах задач Б24) ──
 * Окно без шапки: крупное «Название задачи», огонёк «Срочно», ×; «Описание»; строки «Исполнитель» и «Крайний срок» (клик — выбор во всплывающем окне);
 * кнопки-блоки «Чек-лист», «Нужно фото», «Нужна проверка», «Оплата»; внизу «Создать», «Отмена» и справа «Полная форма» — открывает форму в слайдере (openTaskForm) с набранным.
 */
export interface QuickTaskFormOptions extends OpenTaskFormOptions {
  /** подпись ссылки «Полная форма»; false — без неё */
  fullFormText?: string | false;
  /** «Полная форма» открывает окно taskForm вместо слайдера openTaskForm */
  fullForm?: 'slider' | 'modal';
}
export function quickTaskForm(options: QuickTaskFormOptions = {}): Promise<TaskFormData | null> {
  const v = options.value ?? {};
  const d = taskDraft(options, v);
  const closeX = h('button', { type: 'button', class: 'b24-close b24-quicktask__close', 'aria-label': t('Закрыть') }, html(icon('close')));
  const createBtn = h('button', { type: 'button', class: 'b24-btn b24-btn--primary' }, options.submitText ?? t('Создать')) as HTMLButtonElement;
  const cancelBtn = h('button', { type: 'button', class: 'b24-btn b24-btn--plain' }, t('Отмена'));
  const fullBtn = options.fullFormText === false ? null : h('button', { type: 'button', class: 'b24-btn b24-btn--link b24-btn--sm b24-quicktask__full' }, options.fullFormText ?? t('Полная форма'));
  const tplBtn = d.templateButton('b24-btn b24-btn--plain b24-btn--sm b24-quicktask__tpl', t('Из шаблона'));
  const body = h('div', { class: 'b24-quicktask' },
    h('div', { class: 'b24-quicktask__head' }, d.titleIn, d.badgeEl, d.fire, closeX),
    d.descIn,
    h('div', { class: 'b24-quicktask__rows' },
      h('div', { class: 'b24-quicktask__row' }, h('span', { class: 'b24-quicktask__label' }, t('Исполнитель')), d.whoBtn),
      h('div', { class: 'b24-quicktask__row' }, h('span', { class: 'b24-quicktask__label' }, t('Крайний срок')), d.dlBtn),
      d.linksRow,
      d.payBox),
    d.listBox,
    d.fieldsBox,
    h('hr', { class: 'b24-quicktask__sep' }),
    d.chips,
    d.error,
    h('div', { class: 'b24-quicktask__foot' }, createBtn, cancelBtn, ...(tplBtn ? [tplBtn] : []), ...(fullBtn ? [fullBtn] : [])));
  return new Promise((resolve) => {
    let full = false;
    const m = modal({ content: body, size: 'sm', width: 580 });
    m.element.classList.add('b24-quicktask-modal');
    let busy = false;
    createBtn.addEventListener('click', async () => {
      if (busy) return;
      busy = true;
      const data = await d.submit(createBtn);
      busy = false;
      if (data) void m.close(data);
    });
    cancelBtn.addEventListener('click', () => void m.close(undefined));
    closeX.addEventListener('click', () => void m.close(undefined));
    fullBtn?.addEventListener('click', () => { full = true; void m.close(d.collect()); });
    d.titleIn.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); createBtn.click(); } });
    // клик по окну мимо всплывающего выбора — закрыть его
    const onDown = (e: MouseEvent) => { const tg = e.target as HTMLElement; const p = d.hasPop(); if (p && m.element.contains(tg) && !p.anchor.contains(tg)) d.closePop(); };
    document.addEventListener('mousedown', onDown, true);
    queueMicrotask(() => { d.titleIn.focus(); d.titleIn.fit(); d.fitDesc(); });
    void m.result.then((res) => {
      document.removeEventListener('mousedown', onDown, true);
      d.destroy();
      if (full) {
        const { fullFormText: _f, fullForm, ...rest } = options;
        const value = { ...v, ...(res as TaskFormData) };
        if (rest.editing === undefined) rest.editing = !!v.title; // «Полная форма» из быстрой — всё ещё создание
        resolve(fullForm === 'modal' ? taskForm({ ...rest, value }) : openTaskForm({ ...rest, value }));
        return;
      }
      resolve((res as TaskFormData | undefined) ?? null);
    });
  });
}

/* ── Полная форма задачи в слайдере (как «Новая задача» в Б24) ──
 * Слева: «Название задачи» и огонёк, описание с кнопкой «Чек-лист», сведения «Постановщик / Исполнитель / Крайний срок / Оплата», чек-лист,
 * кнопки-блоки; внизу «Поставить задачу» (при правке — «Сохранить»), «Отмена», справа «Шаблоны ▾». Справа — заглушка «Здесь будет чат задачи» или свой side.
 */
export interface OpenTaskFormOptions extends TaskFormOptions {
  /** постановщик — строка «Постановщик» (обычно текущий пользователь): { id, name, avatar } или просто имя */
  author?: TaskPersonOption | string | null;
  /** своё содержимое правой колонки вместо заглушки «Здесь будет чат задачи» (при правке — например обсуждение) */
  side?: Node | null;
  /** ширина панели (по умолчанию 1280) */
  width?: number;
  /** правка существующей задачи («Сохранить»); по умолчанию — есть value.title. Для новой задачи с заполненным названием (с карточки заказа) передайте false */
  editing?: boolean;
}
export function openTaskForm(options: OpenTaskFormOptions = {}): Promise<TaskFormData | null> {
  const v = options.value ?? {};
  const editing = options.editing ?? !!v.title;
  const d = taskDraft(options, v);
  d.titleIn.className = 'b24-taskform__title';
  d.descIn.className = 'b24-taskform__desc';
  d.descIn.rows = 4;
  const descTools = h('div', { class: 'b24-taskform__desctools' });
  const listTool = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--sm b24-taskform__tool' }, html(icon('list', { size: 16 })), h('span', {}, t('Чек-лист')));
  listTool.addEventListener('click', () => d.toggleList(d.chips.querySelector<HTMLButtonElement>('[data-block="checklist"]')));
  const fieldsTool = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--sm b24-taskform__tool' }, html(icon('edit', { size: 16 })), h('span', {}, t('Поля ввода')));
  fieldsTool.addEventListener('click', () => d.toggleFields(d.chips.querySelector<HTMLButtonElement>('[data-block="fields"]')));
  d.watchFieldsMode((fill) => { fieldsTool.hidden = fill; });
  descTools.append(listTool, fieldsTool);
  const row = (label: string, value: Node) => h('div', { class: 'b24-quicktask__row' }, h('span', { class: 'b24-quicktask__label' }, label), value);
  const author = typeof options.author === 'string' ? (options.author.trim() ? { id: '', name: options.author.trim() } : null) : options.author ?? null;
  const authorEl = author?.name ? h('span', { class: 'b24-user b24-taskform__author' }, html(avatarHtml(author.name, author.avatar, 'xs')).firstElementChild!, h('span', { class: 'b24-user__name' }, author.name)) : null;
  const card = (cls: string, ...kids: Node[]) => h('section', { class: `b24-card b24-taskform__card ${cls}` }, h('div', { class: 'b24-card__body' }, ...kids));
  d.listBox.classList.add('b24-card', 'b24-taskform__card');
  d.fieldsBox.classList.add('b24-card', 'b24-taskform__card');
  const submitBtn = h('button', { type: 'button', class: 'b24-btn b24-btn--primary' }, options.submitText ?? (editing ? t('Сохранить') : t('Поставить задачу'))) as HTMLButtonElement;
  const cancelBtn = h('button', { type: 'button', class: 'b24-btn b24-btn--plain' }, t('Отмена'));
  const foot = h('div', { class: 'b24-task__foot' }, h('div', { class: 'b24-task__buttons' }, submitBtn, cancelBtn));
  const tplBtn = d.templateButton('b24-btn b24-btn--plain b24-btn--sm b24-taskform__tpl', t('Шаблоны'));
  if (tplBtn) foot.firstElementChild!.append(tplBtn);
  const placeholder = h('div', { class: 'b24-taskform__chat' },
    h('div', { class: 'b24-card b24-taskform__chatcard' },
      h('div', { class: 'b24-taskform__chattitle' }, t('Здесь будет чат задачи')),
      h('ul', { class: 'b24-taskform__chatlist' },
        ...([['chat', 'Обсуждайте задачу с исполнителем'], ['image', 'Обменивайтесь фото и файлами'], ['checkCircle', 'Отмечайте пункты и результат работы'], ['clock', 'Следите за изменениями в задаче']] as Array<[Parameters<typeof icon>[0], string]>)
          .map(([ic, text]) => h('li', {}, html(icon(ic, { size: 16 })), h('span', {}, t(text)))))));
  const left = h('div', { class: 'b24-task__left' },
    h('div', { class: 'b24-task__header b24-taskform__header' }, d.titleIn, d.badgeEl, d.fire),
    h('div', { class: 'b24-task__scroll' }, h('div', { class: 'b24-entity__main' },
      card('b24-taskform__desccard', d.descIn, descTools),
      card('b24-taskform__info', h('div', { class: 'b24-quicktask__rows' }, ...(authorEl ? [row(t('Постановщик'), authorEl)] : []), row(t('Исполнитель'), d.whoBtn), row(t('Крайний срок'), d.dlBtn), d.linksRow, d.payBox)),
      d.listBox,
      d.fieldsBox,
      d.chips,
      d.error)),
    foot);
  const side = h('div', { class: 'b24-task__side b24-taskform__side' }, options.side ?? placeholder);
  const root = h('div', { class: 'b24-task b24-taskform' }, left, side);
  return new Promise((resolve) => {
    let result: TaskFormData | null = null;
    const panel = openSidePanel({ width: options.width ?? 1280, content: root, onClose: () => { document.removeEventListener('mousedown', onDown, true); d.destroy(); resolve(result); } });
    panel.element.classList.add('b24-task-panel', 'b24-sidepanel--full-mobile');
    panel.element.setAttribute('aria-label', editing ? t('Задача') : t('Новая задача'));
    let busy = false;
    submitBtn.addEventListener('click', async () => {
      if (busy) return;
      busy = true;
      const data = await d.submit(submitBtn);
      busy = false;
      if (data) { result = data; void panel.close(); }
    });
    cancelBtn.addEventListener('click', () => void panel.close());
    d.titleIn.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); d.descIn.focus(); } });
    const onDown = (e: MouseEvent) => { const tg = e.target as HTMLElement; const p = d.hasPop(); if (p && panel.element.contains(tg) && !p.anchor.contains(tg)) d.closePop(); };
    document.addEventListener('mousedown', onDown, true);
    queueMicrotask(() => { if (!editing) d.titleIn.focus(); d.titleIn.fit(); d.fitDesc(400); });
  });
}
