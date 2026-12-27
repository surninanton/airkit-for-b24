/**
 * Редактор условий: строки «[условие] [оператор] [значение]», все условия через И.
 * Для конструкторов правил (доплаты, печать, уведомления): каталог полей с группами и поиском,
 * операторы по типу поля, значения теми же контролами, что в фильтре.
 *
 *   const cb = createConditionBuilder(host, {
 *     fields: [{ id: 'shift_end', label: 'Конец смены', type: 'time', group: 'Смена' }, …],
 *     value: [{ field: 'shift_end', op: 'gte', value: '21:00' }],
 *     onChange: (value) => save(value),
 *   });
 *   cb.validate();   // { ok, errors: [{ index, message }] } — пустые значения подсвечены, ошибка под строкой
 */
import { icon } from '../icons';
import { createCombobox, selectField, type ComboItem, type CreateComboboxHandle } from './combobox';
import { h, html } from './dom';
import { t } from './i18n';
import { formatTime, parseTime, timepicker } from './timepicker';

export type ConditionFieldType = 'time' | 'number' | 'money' | 'text' | 'select' | 'multiselect' | 'boolean' | 'event';
export interface ConditionOption { value: string; label: string }
export interface ConditionOperator {
  id: string;
  label: string;
  /** сколько значений: 0 — без значения, 1 — одно (по умолчанию), 2 — «между» [от, до] */
  arity?: 0 | 1 | 2;
}
export interface ConditionField {
  id: string;
  label: string;
  /** time — HH:MM; number/money — число (money — с единицей «₽»); text; select/multiselect — options; boolean — «да / нет»; event — только факт, без оператора и значения */
  type: ConditionFieldType;
  /** группа в списке выбора */
  group?: string;
  options?: ConditionOption[];
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
  /** подпись единицы после числа (money — «₽») */
  unit?: string;
  /** свои операторы только для этого поля */
  operators?: ConditionOperator[];
}
export type ConditionValue = string | number | boolean | string[] | [string | number, string | number] | null | undefined;
export interface Condition { field: string; op?: string; value?: ConditionValue }
export interface ConditionError { index: number; message: string }

export interface ConditionBuilderOptions {
  fields: ConditionField[];
  value?: Condition[];
  /** переопределить набор или подписи операторов по типу поля */
  operators?: Partial<Record<ConditionFieldType, ConditionOperator[]>>;
  /** предел строк — «Добавить условие» прячется */
  max?: number;
  addLabel?: string;
  emptyText?: string;
  readonly?: boolean;
  /** скрытое поле формы с JSON значения */
  name?: string;
  /** одно поле — не больше одного раза: занятые поля в списке выключены */
  unique?: boolean;
  /** шаг минут у времени (по умолчанию 5) */
  timeStep?: number;
  onChange?: (value: Condition[]) => void;
}

export interface ConditionBuilderHandle {
  element: HTMLElement;
  /** только строки с выбранным полем; числа — числами, время — HH:MM */
  getValue(): Condition[];
  setValue(value: Condition[]): void;
  /** проверка: пустые и неверные значения подсвечены, ошибка под строкой; снимается при правке */
  validate(): { ok: boolean; errors: ConditionError[] };
  /** добавить строку (с полем или пустую — она в getValue не попадает); фокус — в выбор поля */
  add(field?: string): void;
  destroy(): void;
}

const NUMERIC: ConditionFieldType[] = ['number', 'money'];

const defaultOperators = (): Record<ConditionFieldType, ConditionOperator[]> => {
  const numeric: ConditionOperator[] = [{ id: 'gte', label: t('не меньше') }, { id: 'lte', label: t('не больше') }, { id: 'eq', label: t('равно') }, { id: 'between', label: t('между'), arity: 2 }];
  return {
    time: [{ id: 'gte', label: t('не раньше') }, { id: 'lte', label: t('не позже') }, { id: 'between', label: t('между'), arity: 2 }],
    number: numeric,
    money: numeric,
    text: [{ id: 'contains', label: t('содержит') }, { id: 'eq', label: t('равно') }, { id: 'neq', label: t('не равно') }],
    select: [{ id: 'eq', label: t('равно') }, { id: 'neq', label: t('не равно') }],
    multiselect: [{ id: 'in', label: t('любое из') }, { id: 'nin', label: t('ни одно из') }],
    boolean: [{ id: 'eq', label: t('равно') }],
    event: [],
  };
};

const isEmpty = (v: unknown): boolean => v == null || v === '' || (Array.isArray(v) && v.length === 0);
const toNumber = (v: unknown): number | null => {
  if (v == null || v === '') return null;
  const n = Number(String(v).replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

interface Row {
  field: ConditionField | null;
  op: string | undefined;
  value: ConditionValue;
  el: HTMLElement;
  fieldHost: HTMLElement;
  valueHost: HTMLElement;
  combo: CreateComboboxHandle | null;
  valueCombo: CreateComboboxHandle | null;
  inputs: (HTMLInputElement | HTMLSelectElement)[];
  error: string | null;
  cleanup: (() => void)[];
}

export function createConditionBuilder(host: HTMLElement, options: ConditionBuilderOptions): ConditionBuilderHandle {
  const { fields, readonly = false, unique = false, timeStep = 5 } = options;
  const ops = { ...defaultOperators(), ...options.operators };
  const opsFor = (f: ConditionField): ConditionOperator[] => f.operators ?? ops[f.type] ?? [];
  const opOf = (f: ConditionField, id: string | undefined) => opsFor(f).find((o) => o.id === id) ?? opsFor(f)[0];
  const arity = (f: ConditionField, id: string | undefined): 0 | 1 | 2 => (f.type === 'event' ? 0 : f.type === 'boolean' ? 1 : (opOf(f, id)?.arity ?? 1));
  const defaultOp = (f: ConditionField | null) => (f && f.type !== 'event' ? opOf(f, undefined)?.id : undefined);
  const defaultValue = (f: ConditionField | null, op: string | undefined): ConditionValue => {
    if (!f) return undefined;
    if (f.type === 'boolean') return true;
    if (f.type === 'multiselect') return [];
    if (arity(f, op) === 2) return ['', ''];
    return '';
  };
  /** привести значение извне к виду строки: кортеж «между», массив мультивыбора, boolean */
  const normalizeIn = (f: ConditionField | null, op: string | undefined, v: ConditionValue): ConditionValue => {
    if (!f) return undefined;
    if (f.type === 'boolean') return v !== false && v !== 'N' && v !== 'false' && v !== 0;
    if (f.type === 'multiselect') return Array.isArray(v) ? v.map(String) : isEmpty(v) ? [] : [String(v)];
    if (arity(f, op) === 2) { const a = Array.isArray(v) ? v : [v, '']; return [a[0] == null ? '' : String(a[0]), a[1] == null ? '' : String(a[1])]; }
    if (arity(f, op) === 0) return undefined;
    return v == null ? '' : Array.isArray(v) ? String(v[0] ?? '') : String(v);
  };

  const rows: Row[] = [];
  const list = h('div', { class: 'b24-cond__list' });
  const empty = h('div', { class: 'b24-cond__empty' }, options.emptyText ?? t('Условий нет'));
  const addBtn = h('button', { type: 'button', class: 'b24-btn b24-btn--link b24-btn--sm b24-cond__add' }, html(icon('plus', { size: 16 })), options.addLabel ?? t('Добавить условие'));
  const hidden = options.name ? h('input', { type: 'hidden', name: options.name }) : null;
  const root = h('div', { class: `b24-cond${readonly ? ' is-readonly' : ''}` }, list, empty);
  if (!readonly) root.append(addBtn);
  if (hidden) root.append(hidden);
  host.append(root);

  const fieldItems = (row: Row): ComboItem[] => fields.map((f) => ({
    value: f.id, label: f.label, group: f.group,
    disabled: unique && f.id !== row.field?.id && rows.some((r) => r !== row && r.field?.id === f.id),
  }));
  const refreshFieldLists = () => { if (unique) rows.forEach((r) => r.combo?.setItems(fieldItems(r))); };

  const out = (r: Row): Condition => {
    const f = r.field!;
    if (f.type === 'event') return { field: f.id };
    const conv = (v: unknown): string | number => {
      if (NUMERIC.includes(f.type)) { const n = toNumber(v); return n ?? String(v ?? ''); }
      if (f.type === 'time') { const m = parseTime(String(v ?? '')); return m == null ? String(v ?? '') : formatTime(m); }
      return String(v ?? '');
    };
    const c: Condition = { field: f.id, op: r.op };
    const ar = arity(f, r.op);
    if (ar === 0) return c;
    if (f.type === 'boolean') { c.value = r.value !== false; return c; }
    if (f.type === 'multiselect') { c.value = [...((r.value as string[]) ?? [])]; return c; }
    if (ar === 2) { const [a, b] = (r.value as [unknown, unknown]) ?? ['', '']; c.value = [conv(a), conv(b)]; return c; }
    c.value = isEmpty(r.value) ? undefined : conv(r.value);
    return c;
  };
  const getValue = (): Condition[] => rows.filter((r) => r.field).map(out);
  const sync = () => { empty.hidden = rows.length > 0; addBtn.hidden = readonly || (options.max != null && rows.length >= options.max); if (hidden) (hidden as HTMLInputElement).value = JSON.stringify(getValue()); };
  const emit = () => { sync(); options.onChange?.(getValue()); };

  const clearError = (row: Row) => {
    if (!row.error) return;
    row.error = null;
    row.el.classList.remove('is-invalid');
    row.el.querySelector(':scope > .b24-cond__error')?.remove();
    row.inputs.forEach((i) => i.removeAttribute('aria-invalid'));
    row.combo?.setInvalid(false);
    row.valueCombo?.setInvalid(false);
  };
  const setError = (row: Row, message: string | null) => {
    clearError(row);
    if (!message) return;
    row.error = message;
    row.el.classList.add('is-invalid');
    row.el.append(h('div', { class: 'b24-cond__error' }, message));
  };

  const renderValue = (row: Row) => {
    row.valueCombo?.destroy(); row.valueCombo = null;
    row.cleanup.splice(0).forEach((fn) => fn());
    row.inputs = [];
    row.valueHost.textContent = '';
    const f = row.field;
    if (!f) return;
    const ar = arity(f, row.op);
    const change = (v: ConditionValue) => { row.value = v; clearError(row); emit(); };
    const input = (attrs: Record<string, string | boolean | undefined>, get: () => string, set: (v: string) => void, time = false) => {
      const el = h('input', { class: `b24-input${time ? ' b24-cond__time' : ''}`, value: get(), ...attrs }) as HTMLInputElement;
      el.disabled = readonly;
      el.addEventListener('input', () => { set(el.value); clearError(row); emit(); });
      if (time) {
        const tp = timepicker(el, { step: timeStep, strict: false, placeholder: attrs.placeholder as string | undefined });
        el.addEventListener('change', () => { set(el.value); clearError(row); emit(); });
        row.cleanup.push(() => tp.destroy());
      }
      row.inputs.push(el);
      return el;
    };
    const label = (suffix: string) => `${f.label}: ${suffix}`;
    switch (f.type) {
      case 'event': return;
      case 'boolean': {
        const sel = h('select', { class: 'b24-select', 'aria-label': f.label }, h('option', { value: 'Y', selected: row.value !== false }, t('да')), h('option', { value: 'N', selected: row.value === false }, t('нет'))) as HTMLSelectElement;
        sel.disabled = readonly;
        sel.addEventListener('change', () => change(sel.value === 'Y'));
        row.inputs.push(sel);
        row.valueHost.append(selectField(sel));
        return;
      }
      case 'select': {
        const sel = h('select', { class: 'b24-select', 'aria-label': f.label }, h('option', { value: '' }, t('Не выбрано')), ...(f.options ?? []).map((o) => h('option', { value: o.value, selected: o.value === row.value }, o.label))) as HTMLSelectElement;
        sel.disabled = readonly;
        sel.addEventListener('change', () => change(sel.value));
        row.inputs.push(sel);
        row.valueHost.append(selectField(sel));
        return;
      }
      case 'multiselect': {
        row.valueCombo = createCombobox(row.valueHost, {
          items: (f.options ?? []).map((o) => ({ value: o.value, label: o.label })), multiple: true, value: (row.value as string[]) ?? [],
          placeholder: f.placeholder ?? t('Выберите'), ariaLabel: f.label, disabled: readonly,
          onChange: (v) => change(Array.isArray(v) ? v : v ? [v] : []),
        });
        return;
      }
      case 'text': {
        row.valueHost.append(input({ placeholder: f.placeholder, 'aria-label': f.label }, () => String(row.value ?? ''), (v) => { row.value = v; }));
        return;
      }
      case 'number':
      case 'money':
      case 'time': {
        const isTime = f.type === 'time';
        const attrs = isTime ? { placeholder: f.placeholder ?? t('чч:мм') } : { inputmode: 'decimal', placeholder: f.placeholder };
        if (ar === 2) {
          const pair = Array.isArray(row.value) ? (row.value as [unknown, unknown]) : ['', ''];
          row.value = [String(pair[0] ?? ''), String(pair[1] ?? '')];
          const at = (i: 0 | 1) => (row.value as [string, string])[i];
          const put = (i: 0 | 1, v: string) => { const cur = [...(row.value as [string, string])] as [string, string]; cur[i] = v; row.value = cur; };
          row.valueHost.append(
            input({ ...attrs, placeholder: isTime ? attrs.placeholder : t('от'), 'aria-label': label(t('от')) }, () => at(0), (v) => put(0, v), isTime),
            h('span', { class: 'b24-cond__sep' }, '—'),
            input({ ...attrs, placeholder: isTime ? attrs.placeholder : t('до'), 'aria-label': label(t('до')) }, () => at(1), (v) => put(1, v), isTime),
          );
        } else {
          row.valueHost.append(input({ ...attrs, 'aria-label': f.label }, () => String(row.value ?? ''), (v) => { row.value = v; }, isTime));
        }
        const unit = f.unit ?? (f.type === 'money' ? '₽' : undefined);
        if (unit) row.valueHost.append(h('span', { class: 'b24-cond__unit' }, unit));
        return;
      }
    }
  };

  const renderRow = (row: Row) => {
    row.combo?.destroy(); row.combo = null;
    row.el.querySelector(':scope > .b24-select-field')?.remove();
    row.fieldHost.textContent = '';
    row.combo = createCombobox(row.fieldHost, {
      items: fieldItems(row), value: row.field?.id ?? null, placeholder: t('Условие'), ariaLabel: t('Условие'), searchable: true, disabled: readonly,
      onChange: (v) => {
        const f = fields.find((x) => x.id === v) ?? null;
        if (f?.id === row.field?.id) return;
        row.field = f; row.op = defaultOp(f); row.value = defaultValue(f, row.op);
        clearError(row);
        renderRow(row);
        refreshFieldLists();
        emit();
      },
    });
    const f = row.field;
    row.el.classList.toggle('b24-cond__row--event', f?.type === 'event');
    if (f && f.type !== 'boolean' && f.type !== 'event' && opsFor(f).length) {
      const sel = h('select', { class: 'b24-select b24-cond__op', 'aria-label': t('Оператор') }, ...opsFor(f).map((o) => h('option', { value: o.id, selected: o.id === row.op }, o.label))) as HTMLSelectElement;
      sel.disabled = readonly;
      sel.addEventListener('change', () => {
        const prev = arity(f, row.op);
        row.op = sel.value;
        const next = arity(f, row.op);
        // «между» ↔ одно значение: прежнее значение остаётся первым
        if (prev !== next) row.value = next === 2 ? [isEmpty(row.value) ? '' : String(row.value), ''] : next === 1 ? (Array.isArray(row.value) ? String(row.value[0] ?? '') : row.value) : undefined;
        clearError(row);
        renderValue(row);
        emit();
      });
      row.fieldHost.after(selectField(sel));
    }
    renderValue(row);
  };

  const removeRow = (row: Row) => {
    const i = rows.indexOf(row);
    if (i < 0) return;
    rows.splice(i, 1);
    row.combo?.destroy(); row.valueCombo?.destroy(); row.cleanup.forEach((fn) => fn());
    row.el.remove();
    refreshFieldLists();
    emit();
  };

  const makeRow = (field: ConditionField | null, op: string | undefined, value: ConditionValue): Row => {
    const fieldHost = h('div', { class: 'b24-cond__field' });
    const valueHost = h('div', { class: 'b24-cond__value' });
    const el = h('div', { class: 'b24-cond__row' }, fieldHost, valueHost);
    const row: Row = { field, op, value, el, fieldHost, valueHost, combo: null, valueCombo: null, inputs: [], error: null, cleanup: [] };
    if (!readonly) {
      const x = h('button', { type: 'button', class: 'b24-cond__remove', 'aria-label': t('Убрать условие'), title: t('Убрать условие') }, html(icon('close', { size: 16 })));
      x.addEventListener('click', () => removeRow(row));
      el.append(x);
    }
    rows.push(row);
    list.append(el);
    renderRow(row);
    return row;
  };

  const setValue = (value: Condition[]) => {
    rows.splice(0).forEach((r) => { r.combo?.destroy(); r.valueCombo?.destroy(); r.cleanup.forEach((fn) => fn()); r.el.remove(); });
    for (const c of value ?? []) {
      const f = fields.find((x) => x.id === c.field) ?? null;
      const op = f && f.type !== 'event' ? (opOf(f, c.op)?.id ?? defaultOp(f)) : undefined;
      makeRow(f, op, normalizeIn(f, op, c.value));
    }
    refreshFieldLists();
    sync();
  };

  const validate = () => {
    const errors: ConditionError[] = [];
    rows.forEach((row, index) => {
      const f = row.field;
      let message: string | null = null;
      const bad: (HTMLInputElement | HTMLSelectElement)[] = [];
      if (!f) { message = t('Выберите условие'); row.combo?.setInvalid(true); }
      else {
        const ar = arity(f, row.op);
        if (f.type === 'multiselect') { if (isEmpty(row.value)) { message = t('Выберите значения'); row.valueCombo?.setInvalid(true); } }
        else if (ar === 2) {
          const [a, b] = (row.value as [string, string]) ?? ['', ''];
          if (isEmpty(a) || isEmpty(b)) { message = t('Укажите оба значения'); if (isEmpty(a)) bad.push(row.inputs[0]); if (isEmpty(b)) bad.push(row.inputs[1]); }
          else if (NUMERIC.includes(f.type)) {
            const na = toNumber(a); const nb = toNumber(b);
            if (na == null || nb == null) { message = t('Введите число'); if (na == null) bad.push(row.inputs[0]); if (nb == null) bad.push(row.inputs[1]); }
            else if (na > nb) { message = t('«От» больше, чем «до»'); bad.push(row.inputs[0], row.inputs[1]); }
          } else if (f.type === 'time') {
            // переход через полночь (21:00–03:00) допустим — порядок не проверяем
            if (parseTime(a) == null) bad.push(row.inputs[0]);
            if (parseTime(b) == null) bad.push(row.inputs[1]);
            if (bad.length) message = t('Введите время');
          }
        } else if (ar === 1 && f.type !== 'boolean') {
          if (isEmpty(row.value)) { message = t('Укажите значение'); bad.push(...row.inputs); }
          else if (NUMERIC.includes(f.type) && toNumber(row.value) == null) { message = t('Введите число'); bad.push(...row.inputs); }
          else if (f.type === 'time' && parseTime(String(row.value)) == null) { message = t('Введите время'); bad.push(...row.inputs); }
        }
      }
      setError(row, message);
      bad.forEach((el) => el?.setAttribute('aria-invalid', 'true'));
      if (message) errors.push({ index, message });
    });
    return { ok: errors.length === 0, errors };
  };

  if (!readonly) addBtn.addEventListener('click', () => handle.add());

  const handle: ConditionBuilderHandle = {
    element: root,
    getValue,
    setValue,
    validate,
    add(fieldId) {
      if (options.max != null && rows.length >= options.max) return;
      const f = fieldId ? fields.find((x) => x.id === fieldId) ?? null : null;
      const op = defaultOp(f);
      const row = makeRow(f, op, defaultValue(f, op));
      refreshFieldLists();
      if (f) emit(); else sync();
      row.el.querySelector<HTMLElement>('.b24-combobox')?.focus();
    },
    destroy() {
      rows.splice(0).forEach((r) => { r.combo?.destroy(); r.valueCombo?.destroy(); r.cleanup.forEach((fn) => fn()); });
      root.remove();
    },
  };

  setValue(options.value ?? []);
  return handle;
}
