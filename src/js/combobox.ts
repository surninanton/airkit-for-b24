import { icon } from '../icons';
import { h, html, safeHref } from './dom';
import { isCreatedItem, openEntityDialog, type DialogItem, type EntityDialogHandle } from './entity-dialog';
import { t } from './i18n';

export interface ComboboxOptions {
  /** поиск в списке; по умолчанию — если вариантов больше 7 */
  searchable?: boolean;
  /** подсказка при вводе: поле само текстовое, набранное фильтрует список (data-typeahead; data-typeahead="false" — поиск внутри списка). По умолчанию — когда есть поиск */
  typeahead?: boolean;
  placeholder?: string;
  size?: 'sm' | 'md';
  /** свободный ввод значения не из списка (data-creatable) — добавляется новым <option> */
  creatable?: boolean;
  /** счётчик «N из M» в списке (data-counter) */
  counter?: boolean;
}

export interface ComboboxHandle {
  element: HTMLElement;
  refresh(): void;
  open(): void;
  destroy(): void;
}

/** Текстовое поле внутри комбобокса для подсказки при вводе */
function typeaheadInput(attrs: { id?: string; ariaLabel?: string; placeholder: string }): HTMLInputElement {
  return h('input', {
    type: 'text', class: 'b24-combobox__input', role: 'combobox', 'aria-haspopup': 'listbox', 'aria-expanded': 'false', 'aria-autocomplete': 'list',
    autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', id: attrs.id, 'aria-label': attrs.ariaLabel, placeholder: attrs.placeholder,
  }) as HTMLInputElement;
}

/** Контейнер-триггер: с подсказкой при вводе роль combobox у поля ввода, без неё — у самого контейнера */
function paintTriggerRole(trigger: HTMLElement, typeahead: boolean, disabled: boolean, ariaLabel?: string) {
  trigger.classList.toggle('b24-combobox--typeahead', typeahead);
  if (typeahead) {
    for (const a of ['role', 'tabindex', 'aria-haspopup', 'aria-label']) trigger.removeAttribute(a);
    return;
  }
  trigger.setAttribute('role', 'combobox');
  trigger.tabIndex = disabled ? -1 : 0;
  trigger.setAttribute('aria-haspopup', 'listbox');
  if (!trigger.hasAttribute('aria-expanded')) trigger.setAttribute('aria-expanded', 'false');
  if (ariaLabel) trigger.setAttribute('aria-label', ariaLabel); else trigger.removeAttribute('aria-label');
}

/** Пишем в input, не трогая его, если он в фокусе и список открыт (пользователь печатает) */
function syncInput(input: HTMLInputElement, open: boolean, value: string, placeholder: string) {
  input.placeholder = placeholder;
  if (!open) input.value = value;
}

/**
 * Превращает нативный <select> (single/multiple) в поле с поиском и тегами.
 * Сам <select> остаётся в форме и хранит значение — удобно для PHP.
 * Длинный список (больше 7 вариантов) — подсказка при вводе: поле текстовое, список фильтруется по набранному.
 */
export function enhanceSelect(select: HTMLSelectElement, options: ComboboxOptions = {}): ComboboxHandle {
  const multiple = select.multiple;
  const placeholderOpt = Array.from(select.options).find((o) => o.value === '');
  const placeholder = options.placeholder ?? select.dataset.placeholder ?? placeholderOpt?.text ?? t('Не выбрано');
  const sm = options.size === 'sm' || select.classList.contains('b24-select--sm');
  const ariaLabel = select.getAttribute('aria-label') ?? undefined;
  const creatable = options.creatable ?? select.dataset.creatable !== undefined;
  const trigger = h('div', {
    class: `b24-combobox${sm ? ' b24-combobox--sm' : ''}`,
    'aria-expanded': 'false',
    'aria-disabled': select.disabled ? 'true' : undefined,
    'aria-invalid': select.getAttribute('aria-invalid') ?? undefined,
  });
  const input = typeaheadInput({ id: select.id ? `${select.id}-input` : undefined, ariaLabel, placeholder });
  const label = select.id ? document.querySelector<HTMLLabelElement>(`label[for="${CSS.escape(select.id)}"]`) : null;
  if (label) {
    label.id ||= `${select.id}-label`;
    trigger.setAttribute('aria-labelledby', label.id);
    input.setAttribute('aria-labelledby', label.id);
    label.addEventListener('click', (e) => { e.preventDefault(); (typeahead() ? input : trigger).focus(); });
  }
  // select внутри обёртки <label class="b24-field">…</label>: клик по полю кита или подписи — это активация label,
  // браузер пересылает его первому labelable-потомку, то есть скрытому системному select (Safari при этом открывает
  // системный список поверх списка кита). Отменяем действие по умолчанию; клик по подписи ставит фокус в поле кита.
  const wrap = select.closest('label');
  if (wrap && wrap !== label) {
    const caption = wrap.querySelector<HTMLElement>('.b24-field__label');
    if (caption) {
      caption.id ||= `${select.id || `b24-select-${Math.random().toString(36).slice(2, 8)}`}-label`;
      trigger.setAttribute('aria-labelledby', caption.id);
      input.setAttribute('aria-labelledby', caption.id);
    }
    wrap.addEventListener('click', (e) => {
      const target = e.target as Element;
      // ссылки и кнопки внутри обёртки label сам не активирует — их не трогаем
      if (target.closest('a[href],button,input,textarea')) return;
      e.preventDefault();
      if (!trigger.contains(target)) (typeahead() ? input : trigger).focus();
    });
  }
  // уже обёрнутый select init() второй раз не трогает
  select.dataset.b24Ready = '1';
  // не hidden: скрытый required-select блокирует отправку формы без подсказки («not focusable»)
  select.classList.add('b24-combobox__native');
  select.tabIndex = -1;
  select.setAttribute('aria-hidden', 'true');
  select.after(trigger);

  let dialog: EntityDialogHandle | null = null;

  const items = (): DialogItem[] => {
    const out: DialogItem[] = [];
    for (const opt of Array.from(select.options)) {
      if (opt.value === '' && opt === placeholderOpt) continue;
      out.push({
        id: opt.value,
        title: opt.text,
        subtitle: opt.dataset.subtitle,
        avatar: opt.dataset.avatar,
        disabled: opt.disabled,
        group: opt.parentElement instanceof HTMLOptGroupElement ? opt.parentElement.label : undefined,
      });
    }
    return out;
  };
  const selectedItems = () => items().filter((i) => Array.from(select.selectedOptions).some((o) => o.value === i.id && o.value !== ''));
  const searchable = () => options.searchable ?? (select.dataset.search !== undefined ? select.dataset.search !== 'false' : creatable || items().length > 7);
  const typeahead = () => options.typeahead ?? (select.dataset.typeahead !== undefined ? select.dataset.typeahead !== 'false' : searchable());

  const render = () => {
    const ta = typeahead();
    const disabled = select.disabled;
    trigger.hidden = select.hidden;
    trigger.setAttribute('aria-disabled', disabled ? 'true' : 'false');
    const invalid = select.getAttribute('aria-invalid');
    if (invalid) trigger.setAttribute('aria-invalid', invalid); else trigger.removeAttribute('aria-invalid');
    paintTriggerRole(trigger, ta, disabled, ariaLabel);
    input.disabled = disabled;
    const sel = selectedItems();
    const nodes: Node[] = [];
    if (!sel.length) {
      if (!ta) nodes.push(h('span', { class: 'b24-combobox__placeholder' }, placeholder));
    } else if (!multiple) {
      if (!ta) nodes.push(h('span', { class: 'b24-combobox__value' }, sel[0].title));
    } else {
      for (const item of sel) {
        const remove = h('button', { type: 'button', class: 'b24-tag__remove', 'aria-label': t('Убрать {name}', { name: item.title }), tabindex: '-1' }, html(icon('close')));
        remove.addEventListener('click', (e) => {
          e.stopPropagation();
          const opt = Array.from(select.options).find((o) => o.value === item.id);
          if (opt) opt.selected = false;
          emit();
        });
        nodes.push(h('span', { class: 'b24-tag' }, h('span', { class: 'b24-tag__text' }, item.title), remove));
      }
    }
    if (!ta) { trigger.replaceChildren(...nodes); return; }
    for (const c of Array.from(trigger.childNodes)) if (c !== input) c.remove();
    if (!input.parentElement) trigger.append(input);
    input.before(...nodes);
    const open = !!dialog;
    if (multiple) syncInput(input, open, '', sel.length ? '' : placeholder);
    else syncInput(input, open, sel[0]?.title ?? '', open && sel[0] ? sel[0].title : placeholder);
  };

  const emit = () => {
    render();
    select.dispatchEvent(new Event('input', { bubbles: true }));
    select.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const removeLast = () => {
    const last = selectedItems().pop();
    const opt = last && Array.from(select.options).find((o) => o.value === last.id);
    if (opt) { opt.selected = false; emit(); }
  };

  const open = (typing = false) => {
    if (dialog || select.disabled) return;
    const list = items();
    const ta = typeahead();
    trigger.classList.add('is-open');
    trigger.setAttribute('aria-expanded', 'true');
    input.setAttribute('aria-expanded', 'true');
    if (ta && !typing) {
      // открыли кликом: поле пустое, прежнее значение — подсказкой, список полный
      const cur = !multiple ? selectedItems()[0]?.title : undefined;
      input.value = '';
      if (cur) input.placeholder = cur;
    }
    dialog = openEntityDialog(trigger, {
      items: list,
      multiple,
      selected: selectedItems(),
      // свободный ввод без поля поиска невозможен — со свободным вводом поиск всегда есть
      searchable: searchable(),
      searchInput: ta ? input : undefined,
      avatars: list.some((i) => i.avatar),
      compact: true,
      creatable,
      counter: options.counter ?? select.dataset.counter !== undefined,
      width: Math.max(trigger.offsetWidth, 220),
      onChange(sel) {
        // свободный ввод: заводим <option>, чтобы значение ушло с формой
        for (const item of sel) {
          if (isCreatedItem(item) && !Array.from(select.options).some((o) => o.value === String(item.id))) {
            const opt = new Option(item.title, String(item.id));
            opt.dataset.created = '1';
            select.add(opt);
          }
        }
        const keys = new Set(sel.map((i) => String(i.id)));
        for (const opt of Array.from(select.options)) opt.selected = keys.has(opt.value);
        if (!multiple && !sel.length && placeholderOpt) placeholderOpt.selected = true;
        emit();
      },
      onClose() {
        dialog = null;
        trigger.classList.remove('is-open');
        trigger.setAttribute('aria-expanded', 'false');
        input.setAttribute('aria-expanded', 'false');
        render();
      },
    });
  };

  trigger.addEventListener('click', (e) => {
    if (!typeahead()) { dialog ? dialog.close() : open(); return; }
    if (dialog && e.target === trigger) dialog.close();
    else if (!dialog) open();
    input.focus();
  });
  trigger.addEventListener('keydown', (e) => {
    if (e.target !== trigger) return;
    if (['Enter', ' ', 'ArrowDown'].includes(e.key)) { e.preventDefault(); open(); }
    if (e.key === 'Backspace' && multiple) removeLast();
  });
  input.addEventListener('input', () => { if (!dialog) open(true); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Backspace' && multiple && !input.value) { removeLast(); return; }
    if (dialog) { if (e.key === 'Tab') dialog.close(); return; }
    if (e.key === 'ArrowDown' || e.key === 'Enter') { e.preventDefault(); open(); return; }
    // в закрытом одиночном поле стоит подпись выбранного: первый символ её заменяет
    if (!multiple && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) input.value = '';
  });
  input.addEventListener('focus', () => { if (!dialog && !multiple) input.select(); });

  const onExternalChange = () => render();
  select.addEventListener('change', onExternalChange);
  const mo = new MutationObserver(render);
  mo.observe(select, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'hidden', 'aria-invalid'] });
  // select.value = '…' из кода: перерисовать поле (атрибуты при этом не меняются, MutationObserver не поможет)
  for (const prop of ['value', 'selectedIndex'] as const) {
    const d = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, prop);
    if (d?.set && d.get) Object.defineProperty(select, prop, { configurable: true, get() { return d.get!.call(this); }, set(v: unknown) { d.set!.call(this, v); render(); } });
  }

  render();
  return {
    element: trigger,
    refresh: render,
    open: () => open(),
    destroy() {
      dialog?.close();
      mo.disconnect();
      select.removeEventListener('change', onExternalChange);
      for (const prop of ['value', 'selectedIndex'] as const) delete (select as unknown as Record<string, unknown>)[prop];
      trigger.remove();
      select.classList.remove('b24-combobox__native');
      delete select.dataset.b24Ready;
      select.removeAttribute('tabindex');
      select.removeAttribute('aria-hidden');
    },
  };
}

/**
 * <select>, собранный в JS (h('select', …)), в поле кита: возвращает обёртку для вставки в DOM.
 * Сам select остаётся внутри — хранит значение, шлёт change, работает select.value и select.disabled.
 */
export function selectField(select: HTMLSelectElement, options: ComboboxOptions = {}): HTMLElement {
  const wrap = h('span', { class: 'b24-select-field' }, select);
  const cb = enhanceSelect(select, options);
  // классы раскладки (ширина, место в строке) с select переезжают на поле кита
  cb.element.classList.add(...Array.from(select.classList).filter((c) => !c.startsWith('b24-select') && c !== 'b24-combobox__native'));
  return wrap;
}

/* ── Combobox без <select> ─────────────────────────────────
 * Для форм, которые собираются в JS (редактор сопоставления полей, Vue/React-обёртки).
 * Значение — строка (или массив при multiple). Значение не из списка («сырое») показывается как есть
 * с пометкой «не из списка» и сохраняется — например, когда справочник не загрузился.
 */
export interface ComboItem {
  value: string;
  label: string;
  /** вторая строка: код поля, e-mail; по ней тоже ищется */
  subtitle?: string;
  group?: string;
  avatar?: string;
  disabled?: boolean;
  /** ссылка на карточку — в режиме display: 'chip' название становится ссылкой */
  href?: string;
  /** короткая метка в чипе, например «#4812» */
  meta?: string;
}

export interface CreateComboboxOptions {
  /** варианты; при load — уже известные (например, текущее значение с подписью) */
  items?: ComboItem[];
  /** поиск на сервере: вызывается при открытии и при вводе */
  load?: (query: string, signal: AbortSignal) => Promise<ComboItem[]>;
  /** ввод из одних цифр ищет ещё и по ID — найденное идёт первым */
  loadById?: (id: string, signal: AbortSignal) => Promise<ComboItem | null>;
  /** выбранное значение: текстом (по умолчанию) или чипом с аватаром, ссылкой, #id и крестиком */
  display?: 'text' | 'chip';
  value?: string | string[] | null;
  multiple?: boolean;
  placeholder?: string;
  /** поиск; по умолчанию — если вариантов больше 7 */
  searchable?: boolean;
  /** подсказка при вводе: поле само текстовое, набранное фильтрует список; по умолчанию — когда есть поиск */
  typeahead?: boolean;
  /** свободный ввод значения не из списка */
  creatable?: boolean;
  createLabel?: (query: string) => string;
  /** счётчик «N из M» внизу списка; по умолчанию — если вариантов больше 20 */
  counter?: boolean;
  /** группа по пункту, если не задана в item.group: например, item => item.value.startsWith('UF_') ? 'Пользовательские' : 'Системные' */
  groupBy?: (item: ComboItem) => string | undefined;
  size?: 'sm' | 'md';
  disabled?: boolean;
  invalid?: boolean;
  /** имя скрытого поля формы; при multiple — по скрытому полю `name[]` на значение (как у multi-value и tag-selector) */
  name?: string;
  /** при multiple: 'csv' — одно скрытое поле `name` со значениями через запятую (старое поведение) */
  nameFormat?: 'list' | 'csv';
  id?: string;
  ariaLabel?: string;
  emptyText?: string;
  /** ширина списка, px; по умолчанию — по полю, не уже 260 */
  dialogWidth?: number;
  onChange?: (value: string | string[] | null, items: ComboItem[]) => void;
  /** список закрыт (после выбора или без него) */
  onClose?: () => void;
}

export interface CreateComboboxHandle {
  element: HTMLElement;
  getValue(): string | string[] | null;
  setValue(value: string | string[] | null): void;
  setItems(items: ComboItem[]): void;
  setDisabled(disabled: boolean): void;
  setInvalid(invalid: boolean): void;
  open(): void;
  /** фокус в поле (при подсказке при вводе — в текстовое поле) */
  focus(): void;
  destroy(): void;
}

export function createCombobox(host: HTMLElement, options: CreateComboboxOptions): CreateComboboxHandle {
  const o = { ...options };
  let items = o.items ?? [];
  /** подписи значений, найденных через load: после закрытия списка их нет в items */
  const known = new Map<string, ComboItem>();
  let values: string[] = toList(o.value);
  let dialog: EntityDialogHandle | null = null;
  const placeholder = o.placeholder ?? t('Не выбрано');
  const trigger = h('div', { class: `b24-combobox${o.size === 'sm' ? ' b24-combobox--sm' : ''}`, 'aria-expanded': 'false' });
  const input = typeaheadInput({ id: o.id ? `${o.id}-input` : undefined, ariaLabel: o.ariaLabel, placeholder });
  if (o.id) trigger.id = o.id;
  const fieldName = (o.name ?? '').replace(/\[\]$/, '');
  const asList = !!fieldName && !!o.multiple && o.nameFormat !== 'csv';
  const hidden = fieldName && !asList ? h('input', { type: 'hidden', name: fieldName }) as HTMLInputElement : null;
  const hiddenList = asList ? h('span', { class: 'b24-combobox__values', hidden: '' }) : null;
  host.append(trigger);
  if (hidden) host.append(hidden);
  if (hiddenList) host.append(hiddenList);

  const byValue = (v: string) => items.find((i) => i.value === v) ?? known.get(v);
  const label = (v: string) => byValue(v)?.label ?? v;
  const toDialog = (i: ComboItem): DialogItem => ({ id: i.value, title: i.label, subtitle: i.subtitle ?? i.meta, group: i.group ?? o.groupBy?.(i), avatar: i.avatar, disabled: i.disabled, data: i });
  const selectedDialog = (): DialogItem[] => values.map((v) => (byValue(v) ? toDialog(byValue(v)!) : { id: v, title: v }));
  const out = () => (o.multiple ? [...values] : values[0] ?? null);
  const searchable = () => o.searchable ?? (!!o.load || o.creatable || items.length > 7);
  const typeahead = () => o.typeahead ?? searchable();

  const render = () => {
    const ta = typeahead();
    trigger.setAttribute('aria-disabled', o.disabled ? 'true' : 'false');
    if (o.invalid) trigger.setAttribute('aria-invalid', 'true'); else trigger.removeAttribute('aria-invalid');
    paintTriggerRole(trigger, ta, !!o.disabled, o.ariaLabel);
    input.disabled = !!o.disabled;
    if (hidden) hidden.value = values.join(',');
    if (hiddenList) hiddenList.replaceChildren(...values.map((v) => h('input', { type: 'hidden', name: `${fieldName}[]`, value: v })));
    const nodes: Node[] = [];
    const tail: Node[] = [];
    // подпись в текстовом поле при подсказке: одиночное значение текстом, иначе пусто
    let text = '';
    if (!values.length) {
      if (!ta) nodes.push(h('span', { class: 'b24-combobox__placeholder' }, placeholder));
    } else if (!o.multiple && o.display === 'chip') {
      const v = values[0];
      const item = byValue(v);
      const chip = h('span', { class: 'b24-chip b24-combobox__chip' });
      if (item?.avatar) chip.append(h('img', { class: 'b24-avatar', src: item.avatar, alt: '' }));
      if (item?.meta) chip.append(h('span', { class: 'b24-chip__id' }, item.meta));
      if (item?.href) {
        const a = h('a', { href: safeHref(item.href) || undefined, target: '_top', class: 'b24-combobox__chip-link' }, item?.label ?? v);
        a.addEventListener('click', (e) => e.stopPropagation());
        chip.append(a);
      } else chip.append(h('span', {}, item?.label ?? v));
      const x = h('button', { type: 'button', class: 'b24-chip__remove', 'aria-label': t('Убрать {name}', { name: item?.label ?? v }), tabindex: '-1' }, html(icon('close')));
      x.addEventListener('click', (e) => { e.stopPropagation(); setValues([]); (ta ? input : trigger).focus(); });
      chip.append(x);
      nodes.push(chip);
    } else if (!o.multiple) {
      const v = values[0];
      const raw = !byValue(v) && !o.load;
      text = label(v);
      if (!ta) nodes.push(h('span', { class: `b24-combobox__value${raw ? ' is-raw' : ''}` }, text));
      const sub = byValue(v)?.subtitle;
      if (sub) tail.push(h('span', { class: 'b24-combobox__code' }, sub));
      if (raw) tail.push(h('span', { class: 'b24-combobox__raw', title: t('Значения нет в справочнике — сохранится как введено') }, t('не из списка')));
    } else {
      for (const v of values) {
        const remove = h('button', { type: 'button', class: 'b24-tag__remove', 'aria-label': t('Убрать {name}', { name: label(v) }), tabindex: '-1' }, html(icon('close')));
        remove.addEventListener('click', (e) => { e.stopPropagation(); setValues(values.filter((x) => x !== v)); });
        nodes.push(h('span', { class: `b24-tag${byValue(v) ? '' : ' is-raw'}` }, h('span', { class: 'b24-tag__text' }, label(v)), remove));
      }
    }
    if (!ta) { trigger.replaceChildren(...nodes, ...tail); return; }
    for (const c of Array.from(trigger.childNodes)) if (c !== input) c.remove();
    if (!input.parentElement) trigger.append(input);
    input.before(...nodes);
    input.after(...tail);
    const open = !!dialog;
    const chipShown = nodes.length > 0;
    syncInput(input, open, text, chipShown ? '' : open && text ? text : placeholder);
  };
  /** значение изменили со стороны поля (крестик чипа, Backspace): открытый список должен это увидеть, иначе при следующем выборе он вернёт убранный пункт */
  const setValues = (next: string[]) => { values = next; dialog?.setSelected(selectedDialog()); emit(); };
  const emit = () => {
    render();
    o.onChange?.(out(), values.map((v) => byValue(v) ?? { value: v, label: v }));
    trigger.dispatchEvent(new CustomEvent('b24:combobox-change', { bubbles: true, detail: { value: out() } }));
  };

  const open = (typing = false) => {
    if (dialog || o.disabled) return;
    const ta = typeahead();
    trigger.classList.add('is-open');
    trigger.setAttribute('aria-expanded', 'true');
    input.setAttribute('aria-expanded', 'true');
    if (ta && !typing) {
      const cur = !o.multiple && o.display !== 'chip' && values[0] ? label(values[0]) : '';
      input.value = '';
      if (cur) input.placeholder = cur;
    }
    const load = o.load ? async (q: string, _tab: string | null, signal: AbortSignal) => {
      const [found, byId] = await Promise.all([
        o.load!(q, signal),
        o.loadById && /^\d+$/.test(q.trim()) ? o.loadById(q.trim(), signal).catch(() => null) : Promise.resolve(null),
      ]);
      const list = byId ? [byId, ...found.filter((i) => i.value !== byId.value)] : found;
      list.forEach((i) => known.set(i.value, i));
      return list.map(toDialog);
    } : undefined;
    dialog = openEntityDialog(trigger, {
      items: load ? undefined : items.map(toDialog),
      load,
      multiple: o.multiple,
      selected: selectedDialog(),
      searchable: searchable(),
      searchInput: ta ? input : undefined,
      creatable: o.creatable,
      createLabel: o.createLabel,
      counter: o.counter ?? items.length > 20,
      emptyText: o.emptyText,
      avatars: items.some((i) => i.avatar),
      compact: true,
      width: o.dialogWidth ?? Math.max(trigger.offsetWidth, 260),
      onChange(sel) {
        sel.forEach((i) => { if (i.data && !isCreatedItem(i)) known.set(String(i.id), i.data as ComboItem); });
        values = sel.map((i) => String(i.id));
        emit();
      },
      onClose() {
        dialog = null;
        trigger.classList.remove('is-open');
        trigger.setAttribute('aria-expanded', 'false');
        input.setAttribute('aria-expanded', 'false');
        render();
        o.onClose?.();
      },
    });
  };
  const onClick = (e: MouseEvent) => {
    if (!typeahead()) { dialog ? dialog.close() : open(); return; }
    if (dialog && e.target === trigger) dialog.close();
    else if (!dialog) open();
    input.focus();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.target !== trigger) return;
    if (['Enter', ' ', 'ArrowDown'].includes(e.key)) { e.preventDefault(); open(); }
    if (e.key === 'Backspace' && o.multiple && values.length) setValues(values.slice(0, -1));
  };
  trigger.addEventListener('click', onClick);
  trigger.addEventListener('keydown', onKey);
  input.addEventListener('input', () => { if (!dialog) open(true); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Backspace' && !input.value && values.length && (o.multiple || o.display === 'chip')) { setValues(values.slice(0, -1)); return; }
    if (dialog) { if (e.key === 'Tab') dialog.close(); return; }
    if (e.key === 'ArrowDown' || e.key === 'Enter') { e.preventDefault(); open(); return; }
    if (!o.multiple && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) input.value = '';
  });
  input.addEventListener('focus', () => { if (!dialog && !o.multiple) input.select(); });
  render();

  return {
    element: trigger,
    getValue: out,
    setValue(v) { values = toList(v); dialog?.setSelected(selectedDialog()); render(); },
    setItems(next) { items = next; render(); },
    setDisabled(d) { o.disabled = d; if (d) dialog?.close(); render(); },
    setInvalid(i) { o.invalid = i; render(); },
    open: () => open(),
    focus() { (typeahead() ? input : trigger).focus(); },
    destroy() { dialog?.close(); trigger.remove(); hidden?.remove(); hiddenList?.remove(); },
  };
}

function toList(v: string | string[] | null | undefined): string[] {
  if (v == null || v === '') return [];
  return Array.isArray(v) ? v.filter((x) => x !== '') : [v];
}
