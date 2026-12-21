import { icon, type IconName } from '../icons';
import { bringToFront, h, html, pushLayer } from './dom';
import { intlLocale, t as tr } from './i18n';
import { showFloat } from './float';
import { openContextMenu, type ContextMenuItem } from './context-menu';
import { readableTextColor } from './kanban';

/* ── Группа чекбоксов ──────────────────────────────────────
 * .b24-check-group[data-b24-check-group]: счётчик .b24-check-group__count («Выбрано 2 из 7»),
 * ссылки [data-b24-check-group-all] и [data-b24-check-group-none].
 */
export function initCheckGroup(root: HTMLElement): () => void {
  const boxes = () => Array.from(root.querySelectorAll<HTMLInputElement>('.b24-check-group__list input[type="checkbox"]:not(:disabled)'));
  const count = root.querySelector<HTMLElement>('.b24-check-group__count');
  const sync = () => {
    const all = boxes();
    if (count) count.textContent = tr('Выбрано {n} из {total}', { n: all.filter((b) => b.checked).length, total: all.length });
  };
  const set = (on: boolean) => {
    for (const b of boxes()) if (b.checked !== on) { b.checked = on; b.dispatchEvent(new Event('change', { bubbles: true })); }
    sync();
  };
  const onClick = (e: MouseEvent) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-b24-check-group-all]')) { e.preventDefault(); set(true); }
    else if (t.closest('[data-b24-check-group-none]')) { e.preventDefault(); set(false); }
  };
  root.addEventListener('click', onClick);
  root.addEventListener('change', sync);
  sync();
  return () => { root.removeEventListener('click', onClick); root.removeEventListener('change', sync); };
}

/* ── Ползунок ──────────────────────────────────────────────
 * input.b24-range: закраска дорожки до ручки; значение — в .b24-range-field__value рядом (data-suffix — единица).
 * .b24-range-pair: две ручки не пересекаются, отрезок между ними закрашен.
 */
export function initRange(el: HTMLElement): () => void {
  if (el.classList.contains('b24-range-pair')) {
    const [a, b] = Array.from(el.querySelectorAll<HTMLInputElement>('input[type="range"]'));
    if (!a || !b) return () => {};
    const out = el.parentElement?.querySelector<HTMLElement>('.b24-range-field__value');
    const pct = (i: HTMLInputElement) => ((Number(i.value) - Number(i.min || 0)) / ((Number(i.max || 100) - Number(i.min || 0)) || 1)) * 100;
    const sync = (e?: Event) => {
      if (Number(a.value) > Number(b.value)) { if (e?.target === a) a.value = b.value; else b.value = a.value; }
      el.style.setProperty('--_a', `${pct(a)}%`);
      el.style.setProperty('--_b', `${pct(b)}%`);
      if (out) out.textContent = `${a.value}–${b.value}${el.dataset.suffix ?? ''}`;
    };
    el.addEventListener('input', sync);
    sync();
    return () => el.removeEventListener('input', sync);
  }
  const input = el as HTMLInputElement;
  const out = input.parentElement?.querySelector<HTMLElement>('.b24-range-field__value');
  const sync = () => {
    const p = ((Number(input.value) - Number(input.min || 0)) / ((Number(input.max || 100) - Number(input.min || 0)) || 1)) * 100;
    input.style.setProperty('--_p', `${p}%`);
    if (out) out.textContent = `${input.value}${input.dataset.suffix ?? ''}`;
  };
  input.addEventListener('input', sync);
  sync();
  return () => input.removeEventListener('input', sync);
}

/* ── Выбор цвета ───────────────────────────────────────────
 * .b24-colors[data-b24-colors]: свой цвет из .b24-colors__custom > input[type=color] становится
 * отмеченным значением группы (скрытая радиокнопка с тем же name).
 */
/** Цвет галочки на выбранном цвете: тёмная на светлых (жёлтый, белый), белая на тёмных. */
const checkColor = (color: string): string => (readableTextColor(color) === '#ffffff' ? '#fff' : '#1f2329');
const paintChecks = (root: HTMLElement) => root.querySelectorAll<HTMLElement>('.b24-colors__swatch').forEach((el) => {
  const c = el.style.getPropertyValue('--c') || el.getAttribute('data-color') || '';
  if (c) el.style.setProperty('--_ck', checkColor(c));
});

export interface ColorsOptions {
  /** палитра: массив цветов (#rrggbb) или { value, name }: name — подпись цвета (подсказка и aria-label вместо hex) */
  colors: Array<string | { value: string; name?: string }>;
  value?: string;
  /** добавить «свой цвет» (по умолчанию да) */
  custom?: boolean;
  name?: string;
  ariaLabel?: string;
  onChange?: (value: string) => void;
}
export interface ColorsHandle { element: HTMLElement; getValue(): string; setValue(value: string): void; destroy(): void }

/** Палитра из массива: `createColors(el, { colors: ['#2fc6f6', '#faa72c'], value, onChange })` — разметку .b24-colors собирает кит. */
export function createColors(host: HTMLElement, options: ColorsOptions): ColorsHandle {
  const name = options.name ?? `b24-color-${Math.random().toString(36).slice(2, 7)}`;
  const root = h('div', { class: 'b24-colors', role: 'radiogroup', 'aria-label': options.ariaLabel ?? tr('Цвет') });
  let value = options.value ?? '';
  const list = options.colors.map((c) => (typeof c === 'string' ? { value: c, name: c } : { value: c.value, name: c.name ?? c.value }));
  for (const c of list) {
    const input = h('input', { type: 'radio', name, value: c.value, 'aria-label': c.name }) as HTMLInputElement;
    input.checked = c.value.toLowerCase() === value.toLowerCase();
    const sw = h('label', { class: 'b24-colors__swatch', title: c.name }, input);
    sw.style.setProperty('--c', c.value);
    root.append(sw);
  }
  const isCustom = !!value && !list.some((c) => c.value.toLowerCase() === value.toLowerCase());
  if (options.custom !== false) {
    const picker = h('input', { type: 'color', 'aria-label': tr('Свой цвет') }) as HTMLInputElement;
    picker.value = isCustom ? value : '#0075ff';
    const cu = h('label', { class: `b24-colors__custom${isCustom ? ' is-active' : ''}`, title: tr('Свой цвет') }, picker);
    if (isCustom) cu.style.setProperty('--c', value);
    root.append(cu);
  }
  host.append(root);
  paintChecks(root);
  const off = initColors(root);
  const onChange = (e: Event) => {
    const t = e.target as HTMLInputElement;
    if (t.type !== 'radio' || !t.checked || !t.value) return;
    value = t.value;
    options.onChange?.(value);
  };
  root.addEventListener('change', onChange);
  return {
    element: root,
    getValue: () => value,
    setValue(v) {
      value = v;
      const radio = Array.from(root.querySelectorAll<HTMLInputElement>('.b24-colors__swatch input')).find((r) => r.value.toLowerCase() === v.toLowerCase());
      root.querySelectorAll<HTMLInputElement>('input[type="radio"]').forEach((r) => { r.checked = r === radio; });
      root.querySelector('.b24-colors__custom')?.classList.remove('is-active');
    },
    destroy() { off(); root.removeEventListener('change', onChange); root.remove(); },
  };
}

export interface SegmentedItem { value: string; label: string; icon?: IconName; /** картинка 20 px (логотип бренда) вместо значка кита */ src?: string; disabled?: boolean; /** цвет акцента (бренд): выбранный пункт заливается им */ color?: string }
export interface SegmentedOptions { items: SegmentedItem[]; value?: string; wide?: boolean; ariaLabel?: string; onChange?: (value: string) => void }
export interface SegmentedHandle { element: HTMLElement; getValue(): string; setValue(value: string): void; destroy(): void }

/** Переключатель-«таблетка» со значками и цветом акцента: `createSegmented(el, { items: [{ value: 'tg', label: 'Telegram', icon: 'chat', color: '#2aabee' }], onChange })`. */
export function createSegmented(host: HTMLElement, options: SegmentedOptions): SegmentedHandle {
  const name = `b24-seg-${Math.random().toString(36).slice(2, 7)}`;
  const root = h('div', { class: `b24-segmented${options.wide ? ' b24-segmented--wide' : ''}`, role: 'radiogroup', 'aria-label': options.ariaLabel });
  let value = options.value ?? options.items.find((i) => !i.disabled)?.value ?? '';
  for (const it of options.items) {
    const input = h('input', { type: 'radio', name, value: it.value }) as HTMLInputElement;
    input.checked = it.value === value;
    input.disabled = !!it.disabled;
    const label = h('label', {}, input, h('span', {}, it.src ? h('img', { class: 'b24-segmented__img', src: it.src, alt: '' }) : it.icon ? html(icon(it.icon)) : '', it.label));
    if (it.color) { label.style.setProperty('--accent', it.color); label.style.setProperty('--on-accent', readableTextColor(it.color)); }
    root.append(label);
  }
  host.append(root);
  root.addEventListener('change', (e) => { const t = e.target as HTMLInputElement; if (t.checked) { value = t.value; options.onChange?.(value); } });
  return {
    element: root,
    getValue: () => value,
    setValue(v) { value = v; root.querySelectorAll<HTMLInputElement>('input').forEach((i) => { i.checked = i.value === v; }); },
    destroy() { root.remove(); },
  };
}

export function initColors(root: HTMLElement): () => void {
  paintChecks(root);
  const custom = root.querySelector<HTMLElement>('.b24-colors__custom');
  const picker = custom?.querySelector<HTMLInputElement>('input[type="color"]');
  const name = root.querySelector<HTMLInputElement>('.b24-colors__swatch input[type="radio"]')?.name;
  if (!custom || !picker || !name) return () => {};
  let radio = custom.querySelector<HTMLInputElement>('input[type="radio"]');
  if (!radio) {
    radio = h('input', { type: 'radio', name, hidden: '', tabindex: '-1' }) as HTMLInputElement;
    custom.append(radio);
  }
  picker.setAttribute('aria-label', picker.getAttribute('aria-label') ?? tr('Свой цвет'));
  const onPick = () => {
    radio!.value = picker.value;
    radio!.checked = true;
    custom.style.setProperty('--c', picker.value);
    custom.classList.add('is-active');
    radio!.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const onChange = (e: Event) => { if (e.target !== radio && (e.target as HTMLInputElement).name === name) custom.classList.remove('is-active'); };
  picker.addEventListener('input', onPick);
  root.addEventListener('change', onChange);
  return () => { picker.removeEventListener('input', onPick); root.removeEventListener('change', onChange); };
}

/* ── Поле секрета ──────────────────────────────────────────
 * .b24-secret[data-b24-secret] > input.b24-input. Кнопка-«глаз» показывает введённое.
 * data-saved — значение уже сохранено на сервере: поле пустое, в подсказке маска и «введите новый, чтобы заменить».
 */
export function initSecret(root: HTMLElement): () => void {
  const input = root.querySelector<HTMLInputElement>('input');
  if (!input) return () => {};
  input.type = 'password';
  input.autocomplete = input.autocomplete || 'new-password';
  if (root.dataset.saved !== undefined && root.dataset.saved !== 'false') {
    root.classList.add('is-saved');
    input.placeholder = root.dataset.mask ?? '••••••••••••';
    input.title = tr('Значение сохранено. Введите новое, чтобы заменить');
    const hint = root.parentElement?.querySelector<HTMLElement>('.b24-field__hint');
    if (hint && !hint.textContent?.trim()) hint.textContent = tr('Сохранено. Введите новое значение, чтобы заменить');
  }
  const btn = h('button', { type: 'button', class: 'b24-secret__toggle', 'aria-pressed': 'false', 'aria-label': tr('Показать значение') }, html(icon('eye'))) as HTMLButtonElement;
  btn.addEventListener('click', () => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    btn.setAttribute('aria-pressed', String(show));
    btn.setAttribute('aria-label', show ? tr('Скрыть значение') : tr('Показать значение'));
    input.focus();
  });
  root.append(btn);
  return () => btn.remove();
}

/* ── Дерево ────────────────────────────────────────────────
 * Разделы, папки, структура компании. Клавиатура как в ARIA tree: ↑/↓, ← свернуть / к родителю,
 * → развернуть / к первому ребёнку, Home/End, Enter/пробел — выбрать.
 */
export interface TreeItem {
  id: string;
  label: string;
  children?: TreeItem[];
  icon?: IconName;
  /** число справа: элементов в разделе */
  count?: number;
  disabled?: boolean;
  /** значки или чипы справа от названия: ['Кухня', { label: 'Упаковка', color: '#1bce7b' }] */
  badges?: Array<string | TreeBadge>;
}
/** Действие узла в меню «…» справа (переименовать, удалить, добавить вложенный). */
export interface TreeAction {
  id: string;
  label: string;
  icon?: IconName;
  danger?: boolean;
  disabled?: boolean;
  /** линия-разделитель перед пунктом */
  separatorBefore?: boolean;
}
/** Перенос узла: куда встал (новый родитель и позиция среди его детей). */
export interface TreeMove { id: string; item: TreeItem; fromParentId: string | null; parentId: string | null; index: number }
export interface TreeBadge { label: string; title?: string; color?: string }
/** Значение узла — набор вариантов (зон, ролей, прав) с наследованием от родителя. */
export interface TreeValueOption { value: string; label: string; color?: string }
export interface TreeOptions {
  items: TreeItem[];
  /** выбор: один, несколько (с флажками) или без выбора */
  select?: 'single' | 'multiple' | false;
  selected?: string[];
  expanded?: string[];
  ariaLabel?: string;
  onSelect?: (ids: string[], item: TreeItem) => void;
  onToggle?: (id: string, expanded: boolean) => void;
  /**
   * Значение узла — набор из valueOptions. У узла без значения (null / нет в values) оно «как у родителя» и показывается серым;
   * клик по значению открывает выбор; «Как у родителя» и крестик «сбросить к родителю» убирают своё значение.
   * Своё значение остаётся у потомка при смене родителя.
   */
  valueOptions?: TreeValueOption[];
  values?: Record<string, string[] | null | undefined>;
  onValueChange?: (id: string, value: string[] | null, item: TreeItem) => void;
  /** подпись унаследованного значения (по умолчанию «как у родителя») */
  inheritLabel?: string;
  /**
   * Перетаскивание узлов за ручку слева (мышь, перо, касание): сортировка среди соседей и перенос в другой раздел (на середину узла — внутрь).
   * С клавиатуры на узле: Alt+↑ / Alt+↓ — вверх / вниз среди соседей, Alt+→ — внутрь предыдущего соседа, Alt+← — на уровень выше. Esc во время перетаскивания — отмена.
   */
  draggable?: boolean;
  /** можно ли перенести узел `item` в `parent` (null — в корень); false — не даёт бросить */
  canDrop?: (item: TreeItem, parent: TreeItem | null) => boolean;
  /** узел перенесён: порядок в дереве уже изменён; вернуть false — откатить */
  onMove?: (move: TreeMove) => void | boolean;
  /** меню «…» у узла (по наведению и с клавиатуры): массив для всех узлов или функция для конкретного (пустой — без меню) */
  actions?: TreeAction[] | ((item: TreeItem) => TreeAction[]);
  /** выбран пункт меню «…» */
  onAction?: (actionId: string, item: TreeItem) => void;
  /** название изменено через handle.rename(id) / F2 (нужен onRename или просто F2 — тогда меняется только подпись) */
  onRename?: (id: string, label: string, item: TreeItem) => void;
}
export interface TreeHandle {
  element: HTMLElement;
  getSelected(): string[];
  setSelected(ids: string[]): void;
  expand(id: string, open?: boolean): void;
  setItems(items: TreeItem[]): void;
  /** текущее дерево (с учётом переносов и переименований) */
  getItems(): TreeItem[];
  /** название узла правится на месте: Enter — готово (onRename), Esc — отмена */
  rename(id: string): void;
  /** только свои значения узлов (null — как у родителя) */
  getValues(): Record<string, string[] | null>;
  setValues(values: Record<string, string[] | null | undefined>): void;
  /** значение с учётом наследования */
  getEffective(id: string): string[];
  destroy(): void;
}

export function createTree(host: HTMLElement, options: TreeOptions): TreeHandle {
  const o = options;
  const mode = o.select ?? 'single';
  const cloneItems = (l: TreeItem[]): TreeItem[] => l.map((i) => (i.children ? { ...i, children: cloneItems(i.children) } : { ...i }));
  let items = cloneItems(o.items);
  const selected = new Set(o.selected ?? []);
  const expanded = new Set(o.expanded ?? []);
  const byId = new Map<string, TreeItem>();
  const parentOf = new Map<string, string | null>();
  const own = new Map<string, string[] | null>(Object.entries(o.values ?? {}).map(([k, v]) => [k, v ?? null]));
  const hasValues = !!o.valueOptions;
  const optOf = (v: string) => o.valueOptions?.find((x) => x.value === v);
  /** значение с учётом наследования и узел, от которого оно пришло */
  const effective = (id: string): { value: string[]; from: string | null } => {
    for (let cur: string | null | undefined = id; cur != null; cur = parentOf.get(cur)) {
      const v = own.get(cur);
      if (v) return { value: v, from: cur };
    }
    return { value: [], from: null };
  };
  const root = h('ul', { class: 'b24-tree', role: 'tree', 'aria-label': o.ariaLabel, 'aria-multiselectable': mode === 'multiple' ? 'true' : undefined });
  host.append(root);
  let focusId: string | null = null;

  const chip = (label: string, color?: string, title?: string) => {
    const c = h('span', { class: 'b24-tree__chip', title }, label);
    if (color) c.style.setProperty('--_c', color);
    return c;
  };
  const renderValue = (item: TreeItem): HTMLElement => {
    const mine = own.get(item.id);
    const hasParent = parentOf.get(item.id) != null;
    const eff = effective(item.id);
    const inherited = !mine && eff.from != null;
    const box = h('span', { class: `b24-tree__valuebox${inherited ? ' is-inherited' : ''}` });
    const btn = h('button', { type: 'button', class: 'b24-tree__value', 'aria-haspopup': 'dialog', title: tr('Изменить') }, ...(eff.value.length
      ? eff.value.map((v) => chip(optOf(v)?.label ?? v, optOf(v)?.color))
      : [h('span', { class: 'b24-tree__novalue' }, tr('Не задано'))]));
    if (item.disabled) btn.disabled = true;
    box.append(btn);
    if (inherited) box.append(h('span', { class: 'b24-tree__inherit' }, o.inheritLabel ?? tr('как у родителя')));
    if (mine && hasParent) {
      const reset = h('button', { type: 'button', class: 'b24-tree__reset', 'aria-label': `${tr('Сбросить к родителю')}: ${item.label}`, title: tr('Сбросить к родителю') }, html(icon('refresh', { size: 14 })));
      box.append(reset);
    }
    return box;
  };
  const commit = (id: string, value: string[] | null) => {
    own.set(id, value);
    const item = byId.get(id)!;
    render();
    o.onValueChange?.(id, value, item);
  };
  const openValueDialog = (id: string, anchor: HTMLElement) => {
    const item = byId.get(id)!;
    const hasParent = parentOf.get(id) != null;
    const mine = own.get(id);
    const box = h('div', { class: 'b24-tree-values', role: 'dialog', 'aria-label': item.label });
    box.append(h('div', { class: 'b24-tree-values__title' }, item.label));
    let inh: HTMLInputElement | null = null;
    const boxes: HTMLInputElement[] = [];
    const apply = () => {
      const picked = boxes.filter((b) => b.checked).map((b) => b.value);
      if (inh?.checked) { commit(id, null); return; }
      commit(id, picked);
    };
    if (hasParent) {
      const l = h('label', { class: 'b24-check b24-tree-values__inherit' }, h('input', { type: 'checkbox' }), h('span', {}, o.inheritLabel ? o.inheritLabel[0].toUpperCase() + o.inheritLabel.slice(1) : tr('Как у родителя')));
      inh = l.firstElementChild as HTMLInputElement;
      inh.checked = !mine;
      inh.addEventListener('change', () => {
        boxes.forEach((b) => { b.disabled = inh!.checked; });
        if (!inh!.checked) { const eff = effective(id).value; boxes.forEach((b) => { b.checked = eff.includes(b.value); }); }
        apply();
      });
      box.append(l);
    }
    const cur = mine ?? effective(id).value;
    for (const opt of o.valueOptions ?? []) {
      const l = h('label', { class: 'b24-check b24-tree-values__opt' }, h('input', { type: 'checkbox', value: opt.value }), h('span', {}, opt.label));
      const cb = l.firstElementChild as HTMLInputElement;
      cb.checked = cur.includes(opt.value);
      cb.disabled = !!inh?.checked;
      cb.addEventListener('change', () => apply());
      boxes.push(cb);
      box.append(l);
    }
    showFloat(anchor, box, { sheet: false, align: 'end', onClose: () => { root.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"] .b24-tree__value`)?.focus({ preventScroll: true }); } });
    boxes.find((b) => !b.disabled)?.focus();
  };

  const GRIP = '<svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><circle cx="5.5" cy="3.5" r="1.3"/><circle cx="10.5" cy="3.5" r="1.3"/><circle cx="5.5" cy="8" r="1.3"/><circle cx="10.5" cy="8" r="1.3"/><circle cx="5.5" cy="12.5" r="1.3"/><circle cx="10.5" cy="12.5" r="1.3"/></svg>';
  const actionsOf = (item: TreeItem): TreeAction[] => (typeof o.actions === 'function' ? o.actions(item) : o.actions) ?? [];
  const locate = (id: string, list: TreeItem[] = items, parent: TreeItem | null = null): { list: TreeItem[]; index: number; parent: TreeItem | null } | null => {
    for (let i = 0; i < list.length; i++) {
      if (list[i].id === id) return { list, index: i, parent };
      const sub = list[i].children && locate(id, list[i].children!, list[i]);
      if (sub) return sub;
    }
    return null;
  };
  const isInside = (item: TreeItem, id: string): boolean => item.id === id || !!item.children?.some((c) => isInside(c, id));
  /** перенос узла `id` внутрь `parentId` (null — корень) на позицию `index`; false — запрещён или откатан */
  const moveNode = (id: string, parentId: string | null, index: number): boolean => {
    const from = locate(id);
    if (!from) return false;
    const item = from.list[from.index];
    const target = parentId == null ? null : locate(parentId)?.list[locate(parentId)!.index] ?? null;
    if (parentId != null && (!target || isInside(item, parentId))) return false;
    if (o.canDrop && !o.canDrop(item, target)) return false;
    const destList = target ? (target.children ??= []) : items;
    const snapshot = JSON.stringify(items);
    const same = destList === from.list;
    from.list.splice(from.index, 1);
    const at = Math.max(0, Math.min(destList.length, same && index > from.index ? index - 1 : index));
    if (same && at === from.index) { from.list.splice(from.index, 0, item); return false; }
    destList.splice(at, 0, item);
    if (target) expanded.add(target.id);
    if (from.parent && !from.parent.children?.length) delete from.parent.children;
    focusId = id;
    render();
    if (o.onMove?.({ id, item, fromParentId: from.parent?.id ?? null, parentId, index: at }) === false) {
      items = JSON.parse(snapshot) as TreeItem[];
      render();
      return false;
    }
    return true;
  };

  const renderNode = (item: TreeItem, level: number): HTMLElement => {
    byId.set(item.id, item);
    const hasKids = !!item.children?.length;
    const li = h('li', {
      role: 'treeitem', 'data-id': item.id, 'aria-level': String(level),
      'aria-expanded': hasKids ? String(expanded.has(item.id)) : undefined,
      'aria-selected': mode ? String(selected.has(item.id)) : undefined,
      'aria-disabled': item.disabled ? 'true' : undefined,
    });
    const node = h('div', { class: 'b24-tree__node', tabindex: '-1' });
    if (o.draggable && !item.disabled) node.append(h('span', { class: 'b24-tree__grip', 'aria-hidden': 'true', title: tr('Перетащить') }, html(GRIP)));
    node.append(h('span', { class: `b24-tree__toggle${hasKids ? '' : ' is-leaf'}`, 'aria-hidden': 'true' }));
    if (mode === 'multiple') {
      const cb = h('label', { class: 'b24-check', 'aria-hidden': 'true' }, h('input', { type: 'checkbox', tabindex: '-1' }));
      (cb.firstChild as HTMLInputElement).checked = selected.has(item.id);
      node.append(cb);
    }
    if (item.icon) node.append(h('span', { class: 'b24-tree__icon' }, html(icon(item.icon))));
    node.append(h('span', { class: 'b24-tree__label' }, item.label));
    if (item.count != null) node.append(h('span', { class: 'b24-tree__count' }, String(item.count)));
    if (item.badges?.length) node.append(h('span', { class: 'b24-tree__badges' }, ...item.badges.map((b) => (typeof b === 'string' ? chip(b) : chip(b.label, b.color, b.title)))));
    if (hasValues) node.append(renderValue(item));
    if (actionsOf(item).length) node.append(h('button', { type: 'button', class: 'b24-tree__more', tabindex: '-1', 'aria-haspopup': 'menu', 'aria-label': `${tr('Действия')}: ${item.label}`, title: tr('Действия') }, html(icon('more', { size: 18 }))));
    li.append(node);
    if (hasKids) {
      const ul = h('ul', { role: 'group' });
      item.children!.forEach((c) => ul.append(renderNode(c, level + 1)));
      li.append(ul);
    }
    return li;
  };
  const indexParents = (list: TreeItem[], parent: string | null) => list.forEach((i) => { parentOf.set(i.id, parent); if (i.children) indexParents(i.children, i.id); });
  const render = () => {
    byId.clear();
    parentOf.clear();
    indexParents(items, null);
    root.textContent = '';
    items.forEach((i) => root.append(renderNode(i, 1)));
    const first = focusId && root.querySelector(`[data-id="${CSS.escape(focusId)}"]`) ? focusId : visibleIds()[0];
    setFocusable(first ?? null, false);
  };
  /** видимые узлы по порядку (свёрнутые ветки пропускаются) */
  const visibleIds = (): string[] => Array.from(root.querySelectorAll<HTMLElement>('[role="treeitem"]'))
    .filter((li) => !li.parentElement?.closest('[aria-expanded="false"]'))
    .map((li) => li.dataset.id!);
  const liOf = (id: string) => root.querySelector<HTMLElement>(`[role="treeitem"][data-id="${CSS.escape(id)}"]`);
  const setFocusable = (id: string | null, focus = true) => {
    root.querySelectorAll<HTMLElement>('.b24-tree__node').forEach((n) => { n.tabIndex = -1; });
    focusId = id;
    if (!id) return;
    const node = liOf(id)?.querySelector<HTMLElement>(':scope > .b24-tree__node');
    if (node) { node.tabIndex = 0; if (focus) node.focus(); }
  };
  const toggle = (id: string, open?: boolean) => {
    const li = liOf(id);
    if (!li || !li.hasAttribute('aria-expanded')) return;
    const next = open ?? li.getAttribute('aria-expanded') !== 'true';
    li.setAttribute('aria-expanded', String(next));
    if (next) expanded.add(id); else expanded.delete(id);
    o.onToggle?.(id, next);
  };
  const choose = (id: string) => {
    const item = byId.get(id);
    if (!mode || !item || item.disabled) return;
    if (mode === 'single') { selected.clear(); selected.add(id); }
    else if (selected.has(id)) selected.delete(id); else selected.add(id);
    root.querySelectorAll<HTMLElement>('[role="treeitem"]').forEach((li) => {
      const on = selected.has(li.dataset.id!);
      li.setAttribute('aria-selected', String(on));
      const cb = li.querySelector<HTMLInputElement>(':scope > .b24-tree__node input');
      if (cb) cb.checked = on;
    });
    o.onSelect?.([...selected], item);
  };
  const openActions = (id: string, anchor: HTMLElement) => {
    const item = byId.get(id);
    if (!item) return;
    const list: ContextMenuItem[] = [];
    for (const a of actionsOf(item)) {
      if (a.separatorBefore && list.length) list.push({ separator: true });
      list.push({ label: a.label, icon: a.icon, danger: a.danger, disabled: a.disabled, onClick: () => o.onAction?.(a.id, item) });
    }
    if (!list.length) return;
    const r = anchor.getBoundingClientRect();
    openContextMenu(r.right, r.bottom + 4, list, { onClose: () => liOf(id)?.querySelector<HTMLElement>(':scope > .b24-tree__node')?.focus({ preventScroll: true }) });
  };
  const startRename = (id: string) => {
    const item = byId.get(id);
    const labelEl = liOf(id)?.querySelector<HTMLElement>(':scope > .b24-tree__node > .b24-tree__label');
    if (!item || !labelEl) return;
    const input = h('input', { type: 'text', class: 'b24-tree__rename b24-input b24-input--sm', value: item.label, 'aria-label': item.label });
    labelEl.replaceChildren(input);
    let done = false;
    const finish = (commitIt: boolean) => {
      if (done) return;
      done = true;
      const next = input.value.trim();
      if (commitIt && next && next !== item.label) { item.label = next; labelEl.textContent = next; o.onRename?.(id, next, item); } else labelEl.textContent = item.label;
      liOf(id)?.querySelector<HTMLElement>(':scope > .b24-tree__node')?.focus({ preventScroll: true });
    };
    input.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') finish(true); else if (e.key === 'Escape') finish(false); });
    input.addEventListener('blur', () => finish(true));
    input.addEventListener('click', (e) => e.stopPropagation());
    input.focus();
    input.select();
  };

  /* перетаскивание за ручку */
  type Drop = { li: HTMLElement; where: 'before' | 'after' | 'inside' };
  const clearDrop = () => root.querySelectorAll('.is-drop-before, .is-drop-after, .is-drop-inside, .is-drop-denied').forEach((x) => x.classList.remove('is-drop-before', 'is-drop-after', 'is-drop-inside', 'is-drop-denied'));
  const onGripDown = (e: PointerEvent) => {
    const grip = (e.target as HTMLElement).closest<HTMLElement>('.b24-tree__grip');
    if (!grip || e.button > 0) return;
    const srcLi = grip.closest<HTMLElement>('[role="treeitem"]')!;
    const id = srcLi.dataset.id!;
    const x0 = e.clientX, y0 = e.clientY;
    let active = false;
    let drop: Drop | null = null;
    e.preventDefault();
    grip.setPointerCapture(e.pointerId);
    const pick = (ev: PointerEvent) => {
      clearDrop();
      drop = null;
      const el = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>('.b24-tree__node');
      const li = el?.parentElement;
      if (!el || !li || !root.contains(li) || li === srcLi) return;
      const r = el.getBoundingClientRect();
      const f = (ev.clientY - r.top) / r.height;
      const where: Drop['where'] = f < 0.28 ? 'before' : f > 0.72 ? 'after' : 'inside';
      const item = byId.get(id)!;
      const tid = li.dataset.id!;
      const parentItem = where === 'inside' ? byId.get(tid)! : (locate(tid)?.parent ?? null);
      const ok = !(parentItem && isInside(item, parentItem.id)) && !isInside(item, tid) && (!o.canDrop || o.canDrop(item, parentItem));
      li.classList.add(ok ? `is-drop-${where}` : 'is-drop-denied');
      if (ok) drop = { li, where };
    };
    const onMovePtr = (ev: PointerEvent) => {
      if (!active) {
        if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 4) return;
        active = true;
        srcLi.classList.add('is-dragging');
        root.classList.add('is-sorting');
      }
      pick(ev);
    };
    const finish = (commitDrop: boolean) => {
      grip.removeEventListener('pointermove', onMovePtr);
      grip.removeEventListener('pointerup', onUp);
      grip.removeEventListener('pointercancel', onCancel);
      document.removeEventListener('keydown', onEsc, true);
      srcLi.classList.remove('is-dragging');
      root.classList.remove('is-sorting');
      const d = drop as Drop | null;
      clearDrop();
      if (!active || !commitDrop || !d) return;
      const tid = d.li.dataset.id!;
      if (d.where === 'inside') { moveNode(id, tid, byId.get(tid)?.children?.length ?? 0); return; }
      const at = locate(tid);
      if (at) moveNode(id, at.parent?.id ?? null, at.index + (d.where === 'after' ? 1 : 0));
    };
    const onUp = () => finish(true);
    const onCancel = () => finish(false);
    const onEsc = (ev: KeyboardEvent) => { if (ev.key === 'Escape') { ev.stopPropagation(); finish(false); } };
    grip.addEventListener('pointermove', onMovePtr);
    grip.addEventListener('pointerup', onUp);
    grip.addEventListener('pointercancel', onCancel);
    document.addEventListener('keydown', onEsc, true);
  };
  if (o.draggable) root.addEventListener('pointerdown', onGripDown);

  const onClick = (e: MouseEvent) => {
    const node = (e.target as HTMLElement).closest<HTMLElement>('.b24-tree__node');
    if (!node) return;
    const id = node.parentElement!.dataset.id!;
    const moreBtn = (e.target as HTMLElement).closest<HTMLElement>('.b24-tree__more');
    if (moreBtn) { setFocusable(id, false); openActions(id, moreBtn); return; }
    if ((e.target as HTMLElement).closest('.b24-tree__grip')) return;
    const valueBtn = (e.target as HTMLElement).closest<HTMLElement>('.b24-tree__value');
    if (valueBtn) { setFocusable(id, false); openValueDialog(id, valueBtn); return; }
    if ((e.target as HTMLElement).closest('.b24-tree__reset')) { commit(id, null); return; }
    setFocusable(id);
    if ((e.target as HTMLElement).closest('.b24-tree__toggle') || !mode) toggle(id);
    else choose(id);
  };
  const onKey = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement).closest('.b24-tree__value, .b24-tree__reset, .b24-tree__rename, .b24-tree__more')) return;   // у кнопок значения свои Enter / пробел
    if (!focusId) return;
    if (e.key === 'F2' && o.onRename) { e.preventDefault(); startRename(focusId); return; }
    if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) {
      const more = liOf(focusId)?.querySelector<HTMLElement>(':scope > .b24-tree__node > .b24-tree__more');
      if (more) { e.preventDefault(); openActions(focusId, more); return; }
    }
    if (o.draggable && e.altKey && e.key.startsWith('Arrow')) {
      const at = locate(focusId);
      if (!at) return;
      e.preventDefault();
      const parentId = at.parent?.id ?? null;
      if (e.key === 'ArrowUp' && at.index > 0) moveNode(focusId, parentId, at.index - 1);
      else if (e.key === 'ArrowDown' && at.index < at.list.length - 1) moveNode(focusId, parentId, at.index + 2);
      else if (e.key === 'ArrowRight' && at.index > 0) { const prev = at.list[at.index - 1]; moveNode(focusId, prev.id, prev.children?.length ?? 0); }
      else if (e.key === 'ArrowLeft' && at.parent) { const up = locate(at.parent.id); if (up) moveNode(focusId, up.parent?.id ?? null, up.index + 1); }
      setFocusable(focusId);
      return;
    }
    const ids = visibleIds();
    const i = ids.indexOf(focusId);
    const li = liOf(focusId)!;
    const exp = li.getAttribute('aria-expanded');
    let handled = true;
    if (e.key === 'ArrowDown') setFocusable(ids[Math.min(ids.length - 1, i + 1)]);
    else if (e.key === 'ArrowUp') setFocusable(ids[Math.max(0, i - 1)]);
    else if (e.key === 'Home') setFocusable(ids[0]);
    else if (e.key === 'End') setFocusable(ids[ids.length - 1]);
    else if (e.key === 'ArrowRight') { if (exp === 'false') toggle(focusId, true); else if (exp === 'true') setFocusable(ids[i + 1]); }
    else if (e.key === 'ArrowLeft') {
      if (exp === 'true') toggle(focusId, false);
      else { const parent = li.parentElement?.closest<HTMLElement>('[role="treeitem"]'); if (parent) setFocusable(parent.dataset.id!); }
    } else if (e.key === 'Enter' || e.key === ' ') { if (mode) choose(focusId); else toggle(focusId); }
    else handled = false;
    if (handled) e.preventDefault();
  };
  root.addEventListener('click', onClick);
  root.addEventListener('keydown', onKey);
  root.addEventListener('focusin', (e) => {
    const id = (e.target as HTMLElement).closest<HTMLElement>('.b24-tree__node')?.parentElement?.dataset.id;
    if (id && id !== focusId) setFocusable(id, false);
  });
  render();
  return {
    element: root,
    getSelected: () => [...selected],
    setSelected(ids) { selected.clear(); ids.forEach((i) => selected.add(i)); render(); },
    expand(id, open = true) { toggle(id, open); },
    setItems(next) { items = cloneItems(next); render(); },
    getItems: () => items,
    rename: startRename,
    getValues: () => Object.fromEntries(own),
    setValues(v) { own.clear(); Object.entries(v).forEach(([k, x]) => own.set(k, x ?? null)); render(); },
    getEffective: (id) => effective(id).value,
    destroy() { root.remove(); },
  };
}

/* ── Всплывающая подсказка с текстом и кнопками ──────────── */
export interface PopoverAction { label: string; variant?: 'primary' | 'secondary' | 'plain' | 'link'; onClick?: () => void | boolean; }
export interface PopoverOptions {
  title?: string;
  text?: string;
  /** свой контент (Node) вместо или вместе с text: клавиатура набора, карточка звонка, форма. Закрывается по клику мимо и Esc */
  content?: Node;
  /** ширина в px (по умолчанию по контенту, не шире 320px); перекрывает max-width, но не шире экрана */
  width?: number;
  /** свой класс на .b24-popover */
  className?: string;
  /** кнопки; onClick вернул false — подсказка не закрывается */
  actions?: PopoverAction[];
  placement?: 'bottom' | 'top' | 'right' | 'left';
  dark?: boolean;
  closable?: boolean;
  /** подпись слева от кнопок («Шаг 2 из 4») */
  step?: string;
  /** закрывать по клику мимо (по умолчанию да) */
  closeOnOutside?: boolean;
  onClose?: () => void;
}
export interface PopoverHandle { element: HTMLElement; close(): void; reposition(): void }

export function popover(anchor: HTMLElement, options: PopoverOptions): PopoverHandle {
  const o = options;
  const el = h('div', { class: `b24-popover b24-root${o.dark ? ' b24-popover--dark' : ''}${o.content ? ' b24-popover--content' : ''}${o.className ? ` ${o.className}` : ''}`, role: 'dialog', 'aria-label': o.title ?? o.text ?? (o.content instanceof HTMLElement ? o.content.getAttribute('aria-label') ?? '' : '') });
  if (o.width) { el.style.width = `${o.width}px`; el.style.maxWidth = 'calc(100vw - 16px)'; }
  const arrow = h('span', { class: 'b24-popover__arrow', 'aria-hidden': 'true' });
  el.append(arrow);
  if (o.title) el.append(h('p', { class: 'b24-popover__title' }, o.title));
  if (o.text) el.append(h('p', { class: 'b24-popover__text' }, o.text));
  if (o.content) el.append(o.content);
  if (o.actions?.length || o.step) {
    const row = h('div', { class: 'b24-popover__actions' });
    if (o.step) row.append(h('span', { class: 'b24-popover__step' }, o.step));
    for (const a of o.actions ?? []) {
      const b = h('button', { type: 'button', class: `b24-btn b24-btn--${a.variant ?? 'primary'} b24-btn--sm` }, a.label);
      b.addEventListener('click', () => { if (a.onClick?.() !== false) handle.close(); });
      row.append(b);
    }
    el.append(row);
  }
  if (o.closable !== false) {
    const x = h('button', { type: 'button', class: 'b24-popover__close', 'aria-label': tr('Закрыть') }, html(icon('close')));
    x.addEventListener('click', () => handle.close());
    el.append(x);
  }
  document.body.append(el);
  bringToFront(el);

  const place = () => {
    const r = anchor.getBoundingClientRect();
    const w = el.offsetWidth;
    const hgt = el.offsetHeight;
    const gap = 12;
    let pl = o.placement ?? 'bottom';
    // нет места — на противоположную сторону
    if (pl === 'bottom' && r.bottom + gap + hgt > innerHeight && r.top - gap - hgt > 0) pl = 'top';
    if (pl === 'top' && r.top - gap - hgt < 0) pl = 'bottom';
    if (pl === 'right' && r.right + gap + w > innerWidth) pl = 'left';
    if (pl === 'left' && r.left - gap - w < 0) pl = 'right';
    let top: number; let left: number;
    if (pl === 'bottom' || pl === 'top') {
      top = pl === 'bottom' ? r.bottom + gap : r.top - gap - hgt;
      left = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), innerWidth - w - 8);
      const ax = Math.min(Math.max(14, r.left + r.width / 2 - left - 6), w - 26);
      Object.assign(arrow.style, { left: `${ax}px`, top: pl === 'bottom' ? '-6px' : '', bottom: pl === 'top' ? '-6px' : '' });
    } else {
      left = pl === 'right' ? r.right + gap : r.left - gap - w;
      top = Math.min(Math.max(8, r.top + r.height / 2 - hgt / 2), innerHeight - hgt - 8);
      const ay = Math.min(Math.max(14, r.top + r.height / 2 - top - 6), hgt - 26);
      Object.assign(arrow.style, { top: `${ay}px`, left: pl === 'right' ? '-6px' : '', right: pl === 'left' ? '-6px' : '', bottom: '' });
    }
    el.style.top = `${top + scrollY}px`;
    el.style.left = `${left + scrollX}px`;
  };
  const onDown = (e: MouseEvent) => { if (o.closeOnOutside !== false && !el.contains(e.target as Node) && !anchor.contains(e.target as Node)) handle.close(); };
  const release = pushLayer(() => handle.close());
  let closed = false;
  const handle: PopoverHandle = {
    element: el,
    reposition: place,
    close() {
      if (closed) return;
      closed = true;
      release();
      document.removeEventListener('mousedown', onDown, true);
      removeEventListener('resize', place);
      el.remove();
      o.onClose?.();
    },
  };
  place();
  document.addEventListener('mousedown', onDown, true);
  addEventListener('resize', place);
  (el.querySelector<HTMLElement>('.b24-btn--primary') ?? el.querySelector<HTMLElement>('button'))?.focus({ preventScroll: true });
  return handle;
}

/* ── Обучение по шагам ─────────────────────────────────────
 * Затемнение с «окном» вокруг элемента и подсказка «Назад / Далее / Готово». Esc — закрыть.
 */
export interface TourStep { target: string | HTMLElement; title: string; text?: string; placement?: PopoverOptions['placement'] }
export interface TourHandle { close(): void; go(index: number): void }

export function startTour(steps: TourStep[], options: { onFinish?: (completed: boolean) => void; doneLabel?: string } = {}): TourHandle {
  let index = 0;
  let pop: PopoverHandle | null = null;
  const spot = h('div', { class: 'b24-spotlight', 'aria-hidden': 'true' });
  document.body.append(spot);
  bringToFront(spot);
  let finished = false;
  const finish = (completed: boolean) => {
    if (finished) return;
    finished = true;
    pop?.close();
    spot.remove();
    removeEventListener('resize', reflow);
    options.onFinish?.(completed);
  };
  const targetOf = (s: TourStep) => (typeof s.target === 'string' ? document.querySelector<HTMLElement>(s.target) : s.target);
  const reflow = () => {
    const t = targetOf(steps[index]);
    if (!t) return;
    const r = t.getBoundingClientRect();
    Object.assign(spot.style, { top: `${r.top + scrollY - 4}px`, left: `${r.left + scrollX - 4}px`, width: `${r.width + 8}px`, height: `${r.height + 8}px` });
    pop?.reposition();
  };
  const show = (i: number) => {
    index = Math.max(0, Math.min(steps.length - 1, i));
    const step = steps[index];
    const t = targetOf(step);
    if (!t) { if (index < steps.length - 1) show(index + 1); else finish(true); return; }
    t.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
    if (pop) { const old = pop; pop = null; old.close(); }
    reflow();
    const last = index === steps.length - 1;
    pop = popover(t, {
      title: step.title, text: step.text, placement: step.placement, step: tr('{n} из {total}', { n: index + 1, total: steps.length }), closeOnOutside: false,
      actions: [
        ...(index > 0 ? [{ label: tr('Назад'), variant: 'plain' as const, onClick: () => { show(index - 1); return false; } }] : []),
        { label: last ? (options.doneLabel ?? tr('Готово')) : tr('Далее'), onClick: () => { if (last) finish(true); else show(index + 1); return false; } },
      ],
      onClose: () => { if (pop) finish(false); },
    });
    reflow();
  };
  addEventListener('resize', reflow);
  show(0);
  return { close: () => finish(false), go: show };
}

/* ── Мелочи ───────────────────────────────────────────────── */
/** Русское множественное число: plural(5, ['запись', 'записи', 'записей']) → «записей» */
export function plural(n: number, forms: [string, string, string]): string {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return forms[2];
  if (b > 1 && b < 5) return forms[1];
  if (b === 1) return forms[0];
  return forms[2];
}
/** «5 записей», с разделителем тысяч */
export const formatCount = (n: number, forms: [string, string, string]) => `${new Intl.NumberFormat(intlLocale()).format(n)} ${plural(n, forms)}`;

/* ── Ссылки на CRM ─────────────────────────────────────────
 * crmEntityUrl('deal', 15) → /crm/deal/details/15/; смарт-процесс: crmEntityUrl('dynamic', 7, 128) → /crm/type/128/details/7/.
 * Тип можно передать и числом entityTypeId (1 лид, 2 сделка, 3 контакт, 4 компания, 7 предложение, 31 счёт, ≥128 — смарт-процесс).
 * base — адрес портала для ссылок вне фрейма (https://portal.bitrix24.ru).
 */
export type CrmEntityType = 'lead' | 'deal' | 'contact' | 'company' | 'quote' | 'invoice' | 'dynamic' | number;
const CRM_BY_ID: Record<number, string> = { 1: 'lead', 2: 'deal', 3: 'contact', 4: 'company', 7: 'quote', 31: 'invoice' };

export function crmEntityUrl(type: CrmEntityType, id: string | number, typeId?: number, base = ''): string {
  const prefix = base.replace(/\/+$/, '');
  let kind = typeof type === 'number' ? CRM_BY_ID[type] : type;
  let dynamicId = typeId;
  if (typeof type === 'number' && !kind) { kind = 'dynamic'; dynamicId = type; }
  if (kind === 'invoice') { kind = 'dynamic'; dynamicId = 31; }
  if (kind === 'dynamic') {
    if (!dynamicId) throw new Error('crmEntityUrl: для смарт-процесса нужен entityTypeId');
    return `${prefix}/crm/type/${dynamicId}/details/${encodeURIComponent(String(id))}/`;
  }
  return `${prefix}/crm/${kind}/details/${encodeURIComponent(String(id))}/`;
}

/* ── Ошибки сервера в поля формы ───────────────────────────
 * applyServerErrors(form, { 'settings.chat_id': ['Чат не найден'] }) — путь Laravel (точки) ищет поле
 * по name «settings[chat_id]», «settings.chat_id» или по id. Поле получает .b24-field--error и текст ошибки.
 * Можно передать и весь ответ 422 { message, errors }. Возвращает ошибки, для которых поле не нашлось.
 */
export function applyServerErrors(
  root: HTMLElement,
  errors: Record<string, string | string[]> | { errors?: Record<string, string | string[]> },
  options: { prefix?: string; focus?: boolean } = {},
): Record<string, string[]> {
  clearServerErrors(root);
  const list = ('errors' in errors && errors.errors && typeof errors.errors === 'object' ? errors.errors : errors) as Record<string, string | string[]>;
  const missed: Record<string, string[]> = {};
  let first: HTMLElement | null = null;
  for (const [rawPath, msg] of Object.entries(list)) {
    const msgs = Array.isArray(msg) ? msg : [msg];
    const path = options.prefix && rawPath.startsWith(options.prefix) ? rawPath.slice(options.prefix.length).replace(/^\./, '') : rawPath;
    const parts = path.split('.');
    const bracket = parts[0] + parts.slice(1).map((p) => `[${p}]`).join('');
    const sel = [bracket, path, `${bracket}[]`].map((n) => `[name="${CSS.escape(n)}"]`).join(', ');
    const input = root.querySelector<HTMLElement>(sel) ?? root.querySelector<HTMLElement>(`#${CSS.escape(path.replace(/\./g, '_'))}`);
    if (!input) { missed[rawPath] = msgs; continue; }
    const field = input.closest<HTMLElement>('.b24-field') ?? input.parentElement!;
    field.classList.add('b24-field--error');
    input.setAttribute('aria-invalid', 'true');
    const err = h('div', { class: 'b24-field__error', 'data-b24-server-error': '' }, msgs.join(' '));
    err.id = `${input.id || `b24-err-${Math.random().toString(36).slice(2, 7)}`}-error`;
    input.setAttribute('aria-describedby', [input.getAttribute('aria-describedby'), err.id].filter(Boolean).join(' '));
    field.append(err);
    first ??= input;
  }
  if (first && options.focus !== false) { first.scrollIntoView({ block: 'center' }); first.focus({ preventScroll: true }); }
  return missed;
}

export function clearServerErrors(root: HTMLElement): void {
  root.querySelectorAll<HTMLElement>('[data-b24-server-error]').forEach((err) => {
    const field = err.parentElement;
    field?.querySelectorAll<HTMLElement>('[aria-describedby]').forEach((i) => {
      const rest = i.getAttribute('aria-describedby')!.split(' ').filter((x) => x !== err.id).join(' ');
      if (rest) i.setAttribute('aria-describedby', rest); else i.removeAttribute('aria-describedby');
      i.removeAttribute('aria-invalid');
    });
    field?.classList.remove('b24-field--error');
    err.remove();
  });
}

