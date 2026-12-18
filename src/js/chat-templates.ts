import { icon } from '../icons';
import { h, html } from './dom';
import { t } from './i18n';
import { modal, confirm } from './modal';
import { showFloat } from './float';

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
  /** «Новый шаблон» (внизу окна) и «+ шаблон» у коллекции (collectionId) */
  onCreate?: (collectionId?: string) => void;
  onRenameCollection?: (id: string) => void;
  /** «Удалить коллекцию» у заголовка коллекции; подтверждение — на вашей стороне, шаблоны остаются */
  onDeleteCollection?: (id: string) => void;
  /** «Новая коллекция» внизу окна */
  onCreateCollection?: () => void;
  onClose?: () => void;
}
export interface TemplateLibraryHandle { refresh(): void; close(): void; element: HTMLElement }

const firstLine = (s: string) => (s.split(/\r?\n/).find((x) => x.trim()) ?? '').trim();
const matches = (tpl: ChatTemplate, q: string) => tpl.title.toLowerCase().includes(q) || tpl.text.toLowerCase().includes(q);

/** Окно «Все шаблоны»: поиск, коллекции (сворачиваются, ★ «над полем ввода»), «Без коллекции». Клик по шаблону вставляет его и закрывает окно. */
export function openTemplateLibrary(opts: TemplateLibraryOptions): TemplateLibraryHandle {
  const collapsed = new Set<string>();
  let query = '';
  const search = h('input', { type: 'search', class: 'b24-input b24-tpl-lib__search', placeholder: t('Поиск по названию и тексту'), 'aria-label': t('Поиск шаблона'), autocomplete: 'off' }) as HTMLInputElement;
  const list = h('div', { class: 'b24-tpl-lib__list' });
  const body = h('div', { class: 'b24-tpl-lib' }, search, list);
  let handle: ReturnType<typeof modal>;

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

  const paint = () => {
    const { collections, templates } = opts.data();
    const q = query.trim().toLowerCase();
    const nodes: HTMLElement[] = [];
    if (q) {
      const found = templates.filter((x) => matches(x, q));
      nodes.push(...found.map((x) => row(x, true)));
      if (!found.length) nodes.push(h('div', { class: 'b24-empty b24-tpl-lib__empty' }, t('Ничего не найдено')));
      list.replaceChildren(...nodes);
      return;
    }
    const section = (id: string, title: string, items: ChatTemplate[], extra?: HTMLElement[]) => {
      const open = !collapsed.has(id);
      const head = h('div', { class: 'b24-tpl-lib__head' });
      const toggle = h('button', { type: 'button', class: 'b24-tpl-lib__toggle', 'aria-expanded': String(open) },
        h('span', { class: 'b24-tpl-lib__chev', 'aria-hidden': 'true' }, html(icon(open ? 'chevronDown' : 'chevronRight', { size: 14 }))),
        h('span', { class: 'b24-tpl-lib__name' }, title), h('span', { class: 'b24-tpl-lib__count' }, String(items.length)));
      toggle.addEventListener('click', () => { if (collapsed.has(id)) collapsed.delete(id); else collapsed.add(id); paint(); });
      head.append(toggle, ...(extra ?? []));
      const sec = h('section', { class: 'b24-tpl-lib__sec', 'data-collection': id }, head);
      if (open) sec.append(...(items.length ? items.map((x) => row(x)) : [h('div', { class: 'b24-tpl-lib__none' }, t('В коллекции пока нет шаблонов'))]));
      return sec;
    };
    for (const c of collections) {
      const on = opts.isStarred(c.id);
      const extra: HTMLElement[] = [];
      if (opts.onStar) {
        const star = h('button', { type: 'button', class: `b24-btn b24-btn--plain b24-btn--icon b24-btn--sm b24-tpl-lib__star${on ? ' is-on' : ''}`, 'aria-pressed': String(on), 'aria-label': t('Показывать над полем ввода'), title: t('Показывать над полем ввода') }, html(icon('star', { size: 16 })));
        star.addEventListener('click', () => opts.onStar!(c.id, !on));
        extra.push(star);
      }
      if (opts.onRenameCollection) {
        const b = h('button', { type: 'button', class: 'b24-btn b24-btn--link b24-btn--sm', 'data-act': 'rename' }, t('Переименовать'));
        b.addEventListener('click', () => opts.onRenameCollection!(c.id));
        extra.push(b);
      }
      if (opts.onDeleteCollection) {
        const b = h('button', { type: 'button', class: 'b24-btn b24-btn--link b24-btn--sm', 'data-act': 'delete' }, t('Удалить коллекцию'));
        b.addEventListener('click', () => opts.onDeleteCollection!(c.id));
        extra.push(b);
      }
      if (opts.onCreate) {
        const b = h('button', { type: 'button', class: 'b24-btn b24-btn--link b24-btn--sm', 'data-act': 'add' }, `+ ${t('шаблон')}`);
        b.addEventListener('click', () => opts.onCreate!(c.id));
        extra.push(b);
      }
      nodes.push(section(c.id, c.name, templates.filter((x) => x.collections?.includes(c.id)), extra));
    }
    const ids = new Set(collections.map((c) => c.id));
    const loose = templates.filter((x) => !(x.collections ?? []).some((id) => ids.has(id)));
    if (loose.length || !collections.length) nodes.push(section('', t('Без коллекции'), loose));
    if (!templates.length && !collections.length) nodes.push(h('div', { class: 'b24-empty b24-tpl-lib__empty' }, t('Шаблонов пока нет')));
    list.replaceChildren(...nodes);
  };
  search.addEventListener('input', () => { query = search.value; paint(); });
  paint();

  handle = modal({
    title: t('Все шаблоны'),
    content: body,
    size: 'md',
    onClose: () => opts.onClose?.(),
    buttons: [
      ...(opts.onCreate ? [{ text: t('Новый шаблон'), variant: 'primary', closes: false, onClick: () => { opts.onCreate!(); return false; } }] : []),
      ...(opts.onCreateCollection ? [{ text: t('Новая коллекция'), variant: 'secondary', closes: false, onClick: () => { opts.onCreateCollection!(); return false; } }] : []),
      { text: t('Закрыть'), variant: 'link' },
    ],
  });
  handle.element.classList.add('b24-tpl-lib-modal');
  requestAnimationFrame(() => search.focus());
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
