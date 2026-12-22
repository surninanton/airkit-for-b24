import { icon, type IconName } from '../icons';
import { bringToFront, h, html, pushLayer } from './dom';
import { intlLocale, t as tr, plural } from './i18n';
import { showFloat } from './float';
import { openContextMenu, type ContextMenuItem } from './context-menu';
import { readableTextColor } from './color';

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
    root.dispatchEvent(new CustomEvent('b24:tree-select', { detail: { value: [...selected], item }, bubbles: true }));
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

