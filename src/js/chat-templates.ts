import { icon } from '../icons';
import { h, html } from './dom';
import { t } from './i18n';
import { modal, confirm } from './modal';
import { showFloat } from './float';
import { contextMenu, openContextMenu, type ContextMenuItem } from './context-menu';

/* ── Шаблоны ответов коллекциями ─────────────────────────────
 * Данные отдаёт приложение целиком: collections[] и templates[{ id, title, text, collections: [id…] }].
 * Над полем ввода — чипы избранных коллекций, клик открывает список шаблонов; кнопка «Шаблоны» — окно «Все шаблоны».
 */
export interface ChatTemplate {
  id: string;
  title: string;
  text: string;
  /** id коллекций, в которые входит шаблон (может быть несколько; пусто — «Без коллекции») */
  collections?: string[];
}
export interface ChatTemplateCollection {
  id: string;
  name: string;
  /** показывать над полем ввода (если не задан quickCollections) */
  starred?: boolean;
}
export interface ChatTemplateData { collections: ChatTemplateCollection[]; templates: ChatTemplate[] }
/** чип избранной коллекции над полем ввода */
export interface ChatQuickCollection { id: string; name: string; count?: number }

export interface TemplateLibraryOptions {
  /** актуальные данные: окно перечитывает их при refresh() */
  data: () => ChatTemplateData;
  /** какие коллекции показываются над полем (★) */
  isStarred: (id: string) => boolean;
  onPick: (template: ChatTemplate) => void;
  onStar?: (id: string, on: boolean) => void;
  onEdit?: (id: string) => void;
  /** «Добавить ▸ Шаблон»: id активной коллекции (у вкладки «Без коллекции» — undefined) */
  onCreate?: (collectionId?: string) => void;
  onRenameCollection?: (id: string) => void;
  /** «Удалить коллекцию» в меню вкладки; подтверждение — на вашей стороне, шаблоны остаются */
  onDeleteCollection?: (id: string) => void;
  /** «Добавить ▸ Коллекцию» */
  onCreateCollection?: () => void;
  /** вкладка, открытая в прошлый раз ('' — «Без коллекции»); нет такой — первая избранная или первая по порядку */
  tab?: string;
  /** пользователь выбрал вкладку: запомните её на время жизни поля */
  onTab?: (id: string) => void;
  onClose?: () => void;
}
export interface TemplateLibraryHandle { refresh(): void; close(): void; element: HTMLElement }

const firstLine = (s: string) => (s.split(/\r?\n/).find((x) => x.trim()) ?? '').trim();
const matches = (tpl: ChatTemplate, q: string) => tpl.title.toLowerCase().includes(q) || tpl.text.toLowerCase().includes(q);

/**
 * Окно «Все шаблоны»: поиск, коллекции вкладками (не влезшие — в «Ещё ▾»), список шаблонов активной коллекции.
 * Действия коллекции — меню «⋯» у активной вкладки и правый клик. Клик по шаблону вставляет его и закрывает окно.
 */
export function openTemplateLibrary(opts: TemplateLibraryOptions): TemplateLibraryHandle {
  let query = '';
  let active: string | undefined = opts.tab;
  const search = h('input', { type: 'search', class: 'b24-input b24-tpl-lib__search', placeholder: t('Поиск по названию и тексту'), 'aria-label': t('Поиск шаблона'), autocomplete: 'off' }) as HTMLInputElement;
  const tabsEl = h('div', { class: 'b24-tpl-lib__tabs', role: 'tablist', 'aria-label': t('Коллекции') });
  const list = h('div', { class: 'b24-tpl-lib__list', role: 'tabpanel' });
  const body = h('div', { class: 'b24-tpl-lib' }, search, tabsEl, list);
  let handle: ReturnType<typeof modal>;
  let activeId: string | undefined;
  let overflow: Array<{ id: string; label: string }> = [];

  const pick = (tpl: ChatTemplate) => { void handle.close(); opts.onPick(tpl); };
  const row = (tpl: ChatTemplate, withCollections = false): HTMLElement => {
    const main = h('button', { type: 'button', class: 'b24-tpl-lib__main', title: tpl.text },
      h('span', { class: 'b24-tpl-lib__title' }, tpl.title || firstLine(tpl.text)),
      h('span', { class: 'b24-tpl-lib__text' }, firstLine(tpl.text)));
    main.addEventListener('click', () => pick(tpl));
    const el = h('div', { class: 'b24-tpl-lib__row', 'data-id': tpl.id }, main);
    if (withCollections) {
      const names = (tpl.collections ?? []).map((id) => opts.data().collections.find((c) => c.id === id)?.name).filter(Boolean);
      if (names.length) main.append(h('small', { class: 'b24-tpl-lib__coll' }, names.join(', ')));
    }
    if (opts.onEdit) {
      const ed = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--icon b24-btn--sm b24-tpl-lib__edit', 'aria-label': `${t('Изменить')}: ${tpl.title}`, title: t('Изменить') }, html(icon('edit', { size: 16 })));
      ed.addEventListener('click', () => opts.onEdit!(tpl.id));
      el.append(ed);
    }
    return el;
  };

  const select = (id: string) => { active = id; opts.onTab?.(id); paint(); };
  const hasActions = !!(opts.onStar || opts.onRenameCollection || opts.onDeleteCollection);
  const menuItems = (id: string): ContextMenuItem[] => {
    const on = opts.isStarred(id);
    return [
      ...(opts.onStar ? [{ label: t('Показывать над полем ввода'), icon: 'star' as const, checked: on, onClick: () => opts.onStar!(id, !on) }] : []),
      ...(opts.onRenameCollection ? [{ label: t('Переименовать'), icon: 'edit' as const, onClick: () => opts.onRenameCollection!(id) }] : []),
      ...(opts.onDeleteCollection ? [{ separator: true }, { label: t('Удалить коллекцию'), icon: 'trash' as const, danger: true, onClick: () => opts.onDeleteCollection!(id) }] : []),
    ];
  };
  const openAt = (el: HTMLElement, items: ContextMenuItem[]) => { const r = el.getBoundingClientRect(); openContextMenu(r.left, r.bottom + 4, items); };

  /** вкладки, не влезшие по ширине, прячутся и уходят в «Ещё ▾»; активная всегда на виду */
  const fit = () => {
    const tabs = [...tabsEl.querySelectorAll<HTMLElement>(':scope > [data-tab]')];
    const more = tabsEl.querySelector<HTMLElement>(':scope > .b24-tpl-lib__more');
    overflow = [];
    if (!more) return;
    tabs.forEach((x) => { x.hidden = false; });
    more.hidden = true;
    const avail = tabsEl.clientWidth;
    if (!avail) return;
    const gap = parseFloat(getComputedStyle(tabsEl).columnGap) || 0;
    const widths = tabs.map((x) => x.offsetWidth);
    const total = widths.reduce((a, w) => a + w, 0) + gap * Math.max(0, tabs.length - 1);
    if (total <= avail) return;
    more.hidden = false;
    const room = avail - more.offsetWidth - gap;
    const shown = new Set<number>();
    let used = 0;
    for (let i = 0; i < tabs.length; i++) {
      const w = widths[i] + (shown.size ? gap : 0);
      if (used + w > room) break;
      shown.add(i); used += w;
    }
    const ai = tabs.findIndex((x) => x.dataset.tab === activeId);
    if (ai >= 0 && !shown.has(ai)) {
      const need = widths[ai] + (shown.size ? gap : 0);
      const order = [...shown].sort((a, b) => b - a);
      while (order.length && used + need > room) { const k = order.shift()!; shown.delete(k); used -= widths[k] + gap; }
      shown.add(ai);
    }
    tabs.forEach((x, i) => { x.hidden = !shown.has(i); });
    overflow = tabs.filter((_, i) => !shown.has(i)).map((x) => ({ id: x.dataset.tab!, label: x.dataset.label ?? '' }));
  };

  const paint = () => {
    const { collections, templates } = opts.data();
    const q = query.trim().toLowerCase();
    const ids = new Set(collections.map((c) => c.id));
    const loose = templates.filter((x) => !(x.collections ?? []).some((id) => ids.has(id)));
    const tabs = [
      ...collections.map((c) => ({ id: c.id, name: c.name, items: templates.filter((x) => x.collections?.includes(c.id)), real: true })),
      ...(loose.length || !collections.length ? [{ id: '', name: t('Без коллекции'), items: loose, real: false }] : []),
    ];
    activeId = tabs.some((x) => x.id === active) ? active : (tabs.find((x) => x.real && opts.isStarred(x.id)) ?? tabs[0])?.id;
    const searching = !!q;
    tabsEl.hidden = !tabs.length;
    tabsEl.classList.toggle('is-disabled', searching);
    const nodes: HTMLElement[] = tabs.map((c) => {
      const on = !searching && c.id === activeId;
      const star = c.real && opts.isStarred(c.id) ? h('span', { class: 'b24-tpl-lib__tabstar', 'aria-label': t('Показывается над полем ввода'), role: 'img' }, html(icon('star', { size: 12 }))) : null;
      const btn = h('button', { type: 'button', class: 'b24-tpl-lib__tabbtn', role: 'tab', 'aria-selected': String(on), tabindex: on ? '0' : '-1', ...(searching ? { disabled: '' } : {}) },
        ...(star ? [star] : []), h('span', { class: 'b24-tpl-lib__name' }, c.name), h('span', { class: 'b24-tpl-lib__count' }, String(c.items.length)));
      btn.addEventListener('click', () => select(c.id));
      const tab = h('div', { class: `b24-tpl-lib__tab${on ? ' is-active' : ''}${c.real && hasActions ? ' has-more' : ''}`, 'data-tab': c.id, 'data-label': `${c.name} · ${c.items.length}`, ...(c.real ? { 'data-collection': c.id } : {}) }, btn);
      if (on && c.real && hasActions) {
        const more = h('button', { type: 'button', class: 'b24-tpl-lib__tabmore', 'data-act': 'more', 'aria-haspopup': 'menu', 'aria-label': `${t('Действия коллекции')}: ${c.name}`, title: t('Действия коллекции') }, html(icon('more', { size: 16 })));
        more.addEventListener('click', () => openAt(more, menuItems(c.id)));
        tab.append(more);
      }
      return tab;
    });
    const moreTabs = h('button', { type: 'button', class: 'b24-tpl-lib__tabbtn b24-tpl-lib__more', hidden: '', 'aria-haspopup': 'menu', ...(searching ? { disabled: '' } : {}) }, h('span', {}, t('Ещё')), html(icon('chevronDown', { size: 14 })));
    moreTabs.addEventListener('click', () => openAt(moreTabs, overflow.map((o) => ({ label: o.label, onClick: () => select(o.id) }))));
    tabsEl.replaceChildren(...nodes, moreTabs);
    fit();

    if (searching) {
      const found = templates.filter((x) => matches(x, q));
      list.replaceChildren(...(found.length ? found.map((x) => row(x, true)) : [h('div', { class: 'b24-empty b24-tpl-lib__empty' }, t('Ничего не найдено'))]));
      return;
    }
    if (!templates.length && !collections.length) { list.replaceChildren(h('div', { class: 'b24-empty b24-tpl-lib__empty' }, t('Шаблонов пока нет'))); return; }
    const cur = tabs.find((x) => x.id === activeId);
    list.replaceChildren(...(cur && cur.items.length ? cur.items.map((x) => row(x)) : [h('div', { class: 'b24-empty b24-tpl-lib__empty' }, t('В коллекции пока нет шаблонов'))]));
  };
  search.addEventListener('input', () => { query = search.value; paint(); });
  tabsEl.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const vis = [...tabsEl.querySelectorAll<HTMLElement>(':scope > [data-tab]:not([hidden])')];
    const i = vis.findIndex((x) => x.dataset.tab === activeId);
    const n = vis[i + (e.key === 'ArrowRight' ? 1 : -1)];
    if (n) { e.preventDefault(); select(n.dataset.tab!); tabsEl.querySelector<HTMLElement>('[role=tab][aria-selected=true]')?.focus(); }
  });
  contextMenu(tabsEl, (_e, target) => {
    if (query.trim()) return null;
    const id = target.closest<HTMLElement>('[data-collection]')?.dataset.collection;
    const items = id ? menuItems(id) : [];
    return items.length ? items : null;
  }, { selector: '[data-collection]' });
  const tabsRo = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => fit()) : null;
  tabsRo?.observe(tabsEl);
  paint();

  const addItems = (): ContextMenuItem[] => [
    ...(opts.onCreate ? [{ label: t('Шаблон'), onClick: () => opts.onCreate!(activeId || undefined) }] : []),
    ...(opts.onCreateCollection ? [{ label: t('Коллекцию'), onClick: () => opts.onCreateCollection!() }] : []),
  ];
  const canAdd = !!(opts.onCreate || opts.onCreateCollection);
  handle = modal({
    title: t('Все шаблоны'),
    content: body,
    size: 'md',
    onClose: () => { tabsRo?.disconnect(); opts.onClose?.(); },
    buttons: [
      ...(canAdd ? [{ text: t('Добавить'), variant: 'primary', closes: false, onClick: () => { const b = handle.element.querySelector<HTMLElement>('[data-act="add"]'); if (b) openAt(b, addItems()); return false; } }] : []),
      { text: t('Закрыть'), variant: 'link' },
    ],
  });
  handle.element.classList.add('b24-tpl-lib-modal');
  fit();
  if (canAdd) {
    const add = handle.element.querySelector<HTMLElement>('.b24-modal__footer button');
    if (add) { add.dataset.act = 'add'; add.setAttribute('aria-haspopup', 'menu'); add.append(html(icon('chevronDown', { size: 14 }))); }
  }
  requestAnimationFrame(() => { search.focus(); fit(); });
  return { refresh: paint, close: () => { void handle.close(); }, element: handle.element };
}

/** Список шаблонов коллекции у чипа над полем: заголовок и первая строка текста; длинный список — с прокруткой и поиском. */
export function openCollectionPopover(anchor: HTMLElement, name: string, items: ChatTemplate[], onPick: (tpl: ChatTemplate) => void): void {
  const SEARCH_FROM = 8;
  const panel = h('div', { class: 'b24-tpl-pop', role: 'dialog', 'aria-label': name });
  const list = h('div', { class: 'b24-tpl-pop__list', role: 'listbox' });
  let fl: ReturnType<typeof showFloat>;
  const paint = (q = '') => {
    const f = q ? items.filter((x) => matches(x, q.toLowerCase())) : items;
    list.replaceChildren(...(f.length ? f.map((tpl) => {
      const b = h('button', { type: 'button', class: 'b24-tpl-pop__item', role: 'option', title: tpl.text },
        h('span', { class: 'b24-tpl-lib__title' }, tpl.title || firstLine(tpl.text)), h('span', { class: 'b24-tpl-lib__text' }, firstLine(tpl.text)));
      b.addEventListener('click', () => { fl.close(); onPick(tpl); });
      return b;
    }) : [h('div', { class: 'b24-tpl-lib__none' }, items.length ? t('Ничего не найдено') : t('В коллекции пока нет шаблонов'))]));
  };
  panel.append(h('div', { class: 'b24-tpl-pop__head' }, name));
  let inp: HTMLInputElement | null = null;
  if (items.length >= SEARCH_FROM) {
    inp = h('input', { type: 'search', class: 'b24-input b24-input--sm', placeholder: t('Поиск шаблона'), 'aria-label': t('Поиск шаблона') }) as HTMLInputElement;
    inp.addEventListener('input', () => paint(inp!.value.trim()));
    inp.addEventListener('keydown', (e) => { if (e.key !== 'Escape') e.stopPropagation(); });
    panel.append(inp);
  }
  panel.append(list);
  paint();
  fl = showFloat(anchor, panel, { placement: 'top' });
  inp?.focus();
}

export interface TemplateFormOptions {
  /** редактируемый шаблон; без него — «Новый шаблон» */
  template?: Partial<ChatTemplate>;
  collections: ChatTemplateCollection[];
  /** коллекции, отмеченные по умолчанию у нового шаблона (например, из которой нажали «+ шаблон») */
  defaultCollections?: string[];
  title?: string;
  /** показать «Удалить» (по умолчанию — когда есть template.id) */
  deletable?: boolean;
  /** «+ новая коллекция» в мультивыборе: создайте коллекцию у себя и верните её id; она сразу отмечается */
  onCollectionCreate?: (name: string) => Promise<{ id: string; name?: string }>;
}
export type TemplateFormResult = { title: string; text: string; collections: string[] } | { remove: true } | null;

/** Форма шаблона: название, текст, коллекции (мультивыбор). «Удалить» — только здесь и с подтверждением. */
export function templateForm(options: TemplateFormOptions): Promise<TemplateFormResult> {
  const tpl = options.template ?? {};
  const deletable = options.deletable ?? !!tpl.id;
  const title = h('input', { type: 'text', class: 'b24-input', maxlength: '120', 'aria-label': t('Название'), placeholder: t('Название') }) as HTMLInputElement;
  title.value = tpl.title ?? '';
  const text = h('textarea', { class: 'b24-input b24-tpl-form__text', rows: '6', 'aria-label': t('Текст шаблона'), placeholder: t('Текст шаблона') }) as HTMLTextAreaElement;
  text.value = tpl.text ?? '';
  const checked = new Set(tpl.collections ?? options.defaultCollections ?? []);
  const boxes = options.collections.map((c) => {
    const input = h('input', { type: 'checkbox', value: c.id }) as HTMLInputElement;
    input.checked = checked.has(c.id);
    return { c, input, el: h('label', { class: 'b24-check' }, input, h('span', {}, c.name)) };
  });
  const error = h('div', { class: 'b24-poll-dialog__error', role: 'alert', hidden: '' });
  const collsBox = h('div', { class: 'b24-tpl-form__colls' }, ...boxes.map((b) => b.el));
  let newColl: HTMLElement | null = null;
  if (options.onCollectionCreate) {
    const inp = h('input', { type: 'text', class: 'b24-input b24-input--sm', maxlength: '80', placeholder: t('Новая коллекция'), 'aria-label': t('Название новой коллекции') }) as HTMLInputElement;
    const add = h('button', { type: 'button', class: 'b24-btn b24-btn--secondary b24-btn--sm', 'data-act': 'add-collection' }, t('Добавить')) as HTMLButtonElement;
    const create = async () => {
      const name = inp.value.trim();
      if (!name || add.disabled) return;
      add.disabled = true;
      try {
        const r = await options.onCollectionCreate!(name);
        const input = h('input', { type: 'checkbox', value: r.id }) as HTMLInputElement;
        input.checked = true;
        const c = { id: r.id, name: r.name ?? name };
        const el = h('label', { class: 'b24-check' }, input, h('span', {}, c.name));
        boxes.push({ c, input, el });
        collsBox.append(el);
        inp.value = '';
      } catch (e) { console.error('[airkit-for-b24] onCollectionCreate:', e); } finally { add.disabled = false; }
    };
    add.addEventListener('click', () => void create());
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); void create(); } });
    newColl = h('div', { class: 'b24-tpl-form__newcoll' }, inp, add);
  }
  const field = (label: string, ...children: HTMLElement[]) => h('div', { class: 'b24-field' }, h('label', { class: 'b24-field__label' }, label), ...children);
  const body = h('div', { class: 'b24-tpl-form' },
    field(t('Название'), title), field(t('Текст'), text),
    ...(boxes.length || newColl ? [field(t('Коллекции'), collsBox, ...(newColl ? [newColl] : []), h('small', { class: 'b24-tpl-form__hint' }, t('Шаблон может входить в несколько коллекций')))] : []),
    error);
  return new Promise<TemplateFormResult>((resolve) => {
    const fail = (msg: string, f: HTMLElement) => { error.textContent = msg; error.hidden = false; f.focus(); return false; };
    const m = modal({
      title: options.title ?? (tpl.id ? t('Изменить шаблон') : t('Новый шаблон')),
      content: body,
      size: 'sm',
      buttons: [
        {
          text: t('Сохранить'), variant: 'primary', closes: false,
          onClick: (ctx) => {
            if (!text.value.trim()) return fail(t('Введите текст шаблона'), text);
            void ctx.close({ title: title.value.trim() || firstLine(text.value).slice(0, 60), text: text.value.trim(), collections: boxes.filter((b) => b.input.checked).map((b) => b.c.id) } satisfies Exclude<TemplateFormResult, null | { remove: true }>);
            return false;
          },
        },
        { text: t('Отмена'), variant: 'link' },
        ...(deletable ? [{
          text: t('Удалить'), variant: 'link', closes: false,
          onClick: async (ctx: { close(v?: unknown): Promise<void> }) => {
            const ok = await confirm(t('Удалить шаблон «{name}»?', { name: tpl.title || firstLine(tpl.text ?? '') }), { title: t('Удаление шаблона'), okText: t('Удалить'), danger: true });
            if (ok) void ctx.close({ remove: true });
            return false;
          },
        }] : []),
      ],
    });
    void m.result.then((v) => resolve((v as TemplateFormResult | undefined) ?? null));
    requestAnimationFrame(() => title.focus());
  });
}
