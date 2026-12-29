import { icon } from '../icons';
import { avatarHtml } from './avatar';
import { openMenuUnder, type ContextMenuItem } from './context-menu';
import { h, html, escapeHtml, revealInScroller } from './dom';
import { dragGesture } from './drag';
import { t, plural } from './i18n';
import { toast } from './toast';

/* ── Структура компании ─────────────────────────────────────
 * Схема подразделений как в «Структуре компании» Битрикс24: сверху блок владельцев, ниже дерево карточек
 * с соединителями, полотно с панорамированием и масштабом, поиск, сворачивание веток, режим правки
 * с перетаскиванием узла под другой узел. На телефоне (< 800px) — вертикальный аккордеон
 * «подразделение → люди», владельцы сверху карточками. DOM + CSS, без canvas.
 */

export interface OrgPerson {
  id?: string;
  name: string;
  avatar?: string;
  /** подпись под именем: должность, «обе площадки», «сейчас на смене» */
  position?: string;
  online?: boolean;
}
export type OrgCounterTone = 'default' | 'on' | 'way' | 'off';
export interface OrgCounter { label: string; tone?: OrgCounterTone }
export interface OrgNode {
  id: string;
  /** site — площадка (пунктирная карточка), department — подразделение (по умолчанию) */
  type?: 'site' | 'department';
  title: string;
  head?: OrgPerson;
  deputy?: { name: string };
  counters?: OrgCounter[];
  /** всего людей в подразделении (для мобильного списка и подписи) */
  people?: number;
  children?: OrgNode[];
  collapsed?: boolean;
  /** «Ваше подразделение»: подсветка и бейдж */
  me?: boolean;
  /** люди подразделения — список в мобильном аккордеоне (не обязателен) */
  members?: OrgPerson[];
}
export interface OrgOwner {
  id: string;
  name: string;
  avatar?: string;
  /** «Основатель», «Партнёр · IT-директор» */
  role?: string;
  /** зоны ответственности одной строкой: «Маркетинг · Стратегия компании» */
  zones?: string;
  online?: boolean;
  onWrite?: (owner: OrgOwner) => void;
  onCall?: (owner: OrgOwner) => void;
}
export interface OrgChartOptions {
  data?: OrgNode[];
  owners?: OrgOwner[];
  /** заголовок блока владельцев («Владельцы компании») и подпись серым («к кому с каким вопросом») */
  ownersTitle?: string;
  ownersHint?: string;
  /** режим правки: ручки перетаскивания, перенос узла под другой узел (onMove) */
  editable?: boolean;
  /** пункты меню «···» узла; пустой массив / null — без меню */
  menu?: (node: OrgNode) => ContextMenuItem[] | null | undefined;
  /** клик по карточке (приложение открывает свою боковую панель) */
  onOpen?: (node: OrgNode) => void;
  /** клик по карточке владельца (кроме кнопок «Написать» / «Позвонить») */
  onOwner?: (owner: OrgOwner) => void;
  /** узел перенесён под другой узел. Дерево само не меняется: приложение спрашивает сервер и вызывает setData;
   *  вернуть true (или Promise<true>) — применить перенос локально сразу */
  onMove?: (nodeId: string, newParentId: string, node: OrgNode, parent: OrgNode) => void | boolean | Promise<void | boolean>;
  /** можно ли бросить node под parent (по умолчанию — нельзя под себя, своих потомков и текущего родителя) */
  canDrop?: (node: OrgNode, parent: OrgNode) => boolean;
  onToggle?: (node: OrgNode, collapsed: boolean) => void;
  /** панель инструментов над схемой: поиск, развернуть/свернуть всё, масштаб, PNG (по умолчанию да) */
  toolbar?: boolean;
  /** кнопка «PNG» (по умолчанию да, если есть панель) */
  png?: boolean;
  /** имя файла при экспорте (без расширения) */
  pngName?: string;
  /** ширина окна, с которой начинается мобильный аккордеон (800) */
  mobileBreakpoint?: number;
  ariaLabel?: string;
}
export interface OrgChartHandle {
  element: HTMLElement;
  setData(tree: OrgNode[], owners?: OrgOwner[]): void;
  getData(): OrgNode[];
  expandAll(): void;
  collapseAll(): void;
  /** развернуть путь к узлу, прокрутить к нему и подсветить */
  focus(nodeId: string): void;
  setEditable(on: boolean): void;
  isEditable(): boolean;
  /** свернуть / развернуть узел (collapsed не задан — переключить) */
  toggle(nodeId: string, collapsed?: boolean): void;
  search(query: string): number;
  setZoom(z: number): void;
  getZoom(): number;
  /** схема картинкой (SVG foreignObject → canvas); null — браузер не смог */
  exportPng(): Promise<Blob | null>;
  destroy(): void;
}

const ZOOM_MIN = 0.4, ZOOM_MAX = 1.6, ZOOM_STEP = 0.1;

export function createOrgChart(host: HTMLElement, options: OrgChartOptions = {}): OrgChartHandle {
  let data: OrgNode[] = options.data ?? [];
  let owners: OrgOwner[] = options.owners ?? [];
  let editable = !!options.editable;
  let zoom = 1;
  let query = '';
  let focusId: string | null = null;
  let mobile = false;
  const bp = options.mobileBreakpoint ?? 800;
  const mq = typeof matchMedia === 'function' ? matchMedia(`(max-width: ${bp - 1}px)`) : null;

  const root = h('div', { class: 'b24-org', 'aria-label': options.ariaLabel ?? t('Структура компании') });
  host.append(root);

  /* ── индекс дерева ── */
  const parents = new Map<string, OrgNode | null>();
  const byId = new Map<string, OrgNode>();
  const index = () => {
    parents.clear(); byId.clear();
    const walk = (list: OrgNode[], parent: OrgNode | null) => { for (const n of list) { byId.set(n.id, n); parents.set(n.id, parent); if (n.children?.length) walk(n.children, n); } };
    walk(data, null);
  };
  index();
  const ancestors = (id: string): OrgNode[] => { const out: OrgNode[] = []; let p = parents.get(id) ?? null; while (p) { out.push(p); p = parents.get(p.id) ?? null; } return out; };
  const isDescendant = (node: OrgNode, maybeAncestor: OrgNode): boolean => ancestors(node.id).includes(maybeAncestor);
  const matches = (n: OrgNode, q: string) => !!q && (n.title.toLowerCase().includes(q) || !!n.head?.name.toLowerCase().includes(q) || !!n.deputy?.name.toLowerCase().includes(q) || !!n.members?.some((m) => m.name.toLowerCase().includes(q)));

  /* ── панель инструментов ── */
  const bar = h('div', { class: 'b24-org__bar' });
  const searchInput = h('input', { class: 'b24-input b24-org__search', type: 'search', placeholder: t('Найти сотрудника или подразделение'), 'aria-label': t('Поиск по структуре'), autocomplete: 'off' });
  const searchCount = h('span', { class: 'b24-org__search-count', 'aria-live': 'polite' });
  const btnAll = h('button', { type: 'button', class: 'b24-btn b24-btn--glass b24-btn--sm b24-org__all' });
  const btnOut = h('button', { type: 'button', class: 'b24-btn b24-btn--icon b24-btn--glass b24-btn--sm', 'aria-label': t('Уменьшить'), title: t('Уменьшить') }, html(icon('minus', { size: 18 })));
  const zoomLabel = h('button', { type: 'button', class: 'b24-btn b24-btn--glass b24-btn--sm b24-org__zoom-value', title: t('Исходный масштаб') });
  const btnIn = h('button', { type: 'button', class: 'b24-btn b24-btn--icon b24-btn--glass b24-btn--sm', 'aria-label': t('Увеличить'), title: t('Увеличить') }, html(icon('plus', { size: 18 })));
  const btnPng = h('button', { type: 'button', class: 'b24-btn b24-btn--glass b24-btn--sm b24-org__png' }, 'PNG');
  const allCollapsed = () => { let any = false, allC = true; const walk = (l: OrgNode[]) => { for (const n of l) if (n.children?.length) { any = true; if (!n.collapsed) allC = false; walk(n.children); } }; walk(data); return any && allC; };
  const paintBar = () => {
    btnAll.textContent = allCollapsed() ? t('Развернуть всё') : t('Свернуть всё');
    zoomLabel.textContent = `${Math.round(zoom * 100)}%`;
    btnOut.disabled = zoom <= ZOOM_MIN + 1e-6; btnIn.disabled = zoom >= ZOOM_MAX - 1e-6;
  };
  if (options.toolbar !== false) {
    bar.append(
      h('div', { class: 'b24-org__bar-search' }, h('span', { class: 'b24-org__search-icon' }, html(icon('search', { size: 18 }))), searchInput, searchCount),
      btnAll,
      h('div', { class: 'b24-org__zoom', role: 'group', 'aria-label': t('Масштаб') }, btnOut, zoomLabel, btnIn),
    );
    if (options.png !== false) bar.append(btnPng);
    root.append(bar);
  }

  /* ── владельцы ── */
  const ownersEl = h('section', { class: 'b24-org__owners', hidden: true });
  root.append(ownersEl);
  const person = (p: OrgPerson | OrgOwner, size: 'sm' | 'md' | 'lg') => html(avatarHtml(p.name, p.avatar, size, { status: p.online ? 'online' : undefined, title: p.online ? t('В сети') : undefined }));
  const renderOwners = () => {
    ownersEl.textContent = '';
    ownersEl.hidden = !owners.length;
    if (!owners.length) return;
    ownersEl.append(h('div', { class: 'b24-org__owners-title' }, options.ownersTitle ?? t('Владельцы компании'), options.ownersHint ? h('span', { class: 'b24-org__owners-hint' }, ` · ${options.ownersHint}`) : null));
    const grid = h('div', { class: 'b24-org__owners-grid' });
    for (const o of owners) {
      const card = h('div', { class: 'b24-org-owner', 'data-owner': o.id, tabindex: options.onOwner ? '0' : undefined, role: options.onOwner ? 'button' : undefined });
      card.append(h('span', { class: 'b24-org-owner__avatar' }, person(o, 'lg')));
      const body = h('div', { class: 'b24-org-owner__body' }, h('b', { class: 'b24-org-owner__name' }, o.name));
      if (o.role) body.append(h('div', { class: 'b24-org-owner__role' }, o.role));
      if (o.zones) body.append(h('div', { class: 'b24-org-owner__zones' }, o.zones));
      if (o.onWrite || o.onCall) {
        const acts = h('div', { class: 'b24-org-owner__acts' });
        if (o.onWrite) { const b = h('button', { type: 'button', class: 'b24-btn b24-btn--icon b24-btn--secondary b24-btn--sm b24-org-owner__act', 'aria-label': t('Написать'), title: t('Написать') }, html(icon('comment', { size: 16 }))); b.addEventListener('click', (e) => { e.stopPropagation(); o.onWrite!(o); }); acts.append(b); }
        if (o.onCall) { const b = h('button', { type: 'button', class: 'b24-btn b24-btn--icon b24-btn--secondary b24-btn--sm b24-org-owner__act', 'aria-label': t('Позвонить'), title: t('Позвонить') }, html(icon('phone', { size: 16 }))); b.addEventListener('click', (e) => { e.stopPropagation(); o.onCall!(o); }); acts.append(b); }
        body.append(acts);
      }
      card.append(body);
      if (options.onOwner) {
        card.addEventListener('click', () => options.onOwner!(o));
        card.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); options.onOwner!(o); } });
      }
      grid.append(card);
    }
    ownersEl.append(grid);
  };

  /* ── полотно и дерево ── */
  const canvas = h('div', { class: 'b24-org__canvas' });
  const stage = h('div', { class: 'b24-org__stage' });
  const scene = h('div', { class: 'b24-org__scene' });
  stage.append(scene); canvas.append(stage); root.append(canvas);
  const list = h('div', { class: 'b24-org__list', hidden: true });   // мобильный аккордеон
  root.append(list);

  const pills = (n: OrgNode) => {
    const row = h('div', { class: 'b24-org-node__counters' });
    for (const c of n.counters ?? []) row.append(h('span', { class: `b24-org-pill${c.tone && c.tone !== 'default' ? ` b24-org-pill--${c.tone}` : ''}` }, c.label));
    if (n.deputy) row.append(h('span', { class: 'b24-org-pill' }, `${t('зам.')}: ${n.deputy.name}`));
    return row.childElementCount ? row : null;
  };
  const childrenLabel = (n: OrgNode) => {
    const k = n.children?.length ?? 0;
    return k ? `${k} ${plural(k, [t('подразделение'), t('подразделения'), t('подразделений')])}` : t('нет подразделений');
  };
  const menuItems = (n: OrgNode) => options.menu?.(n) ?? [];

  const card = (n: OrgNode): HTMLElement => {
    const kids = n.children?.length ?? 0;
    const el = h('div', {
      class: `b24-org-node${n.type === 'site' ? ' b24-org-node--site' : ''}${n.me ? ' is-me' : ''}${matches(n, query) ? ' is-match' : ''}${focusId === n.id ? ' is-found' : ''}`,
      'data-id': n.id, tabindex: '-1',
    });
    if (n.me) el.append(h('span', { class: 'b24-org-node__tag' }, t('Ваше подразделение')));
    const hd = h('div', { class: 'b24-org-node__hd' });
    hd.append(h('span', { class: 'b24-org-node__grip', 'aria-hidden': 'true', title: t('Перетащите под другое подразделение') }, html(icon('menu', { size: 14 }))));
    hd.append(h('b', { class: 'b24-org-node__title', title: n.title }, n.title));
    if (menuItems(n).length) hd.append(h('button', { type: 'button', class: 'b24-org-node__more', 'aria-haspopup': 'menu', 'aria-label': `${t('Действия')}: ${n.title}`, title: t('Действия'), tabindex: '-1' }, html(icon('more', { size: 18 }))));
    el.append(hd);
    if (n.head) {
      el.append(h('div', { class: 'b24-org-node__head' }, person(n.head, 'md'),
        h('div', { class: 'b24-org-node__person' }, h('span', { class: 'b24-org-node__name' }, n.head.name), n.head.position ? h('small', {}, n.head.position) : null)));
    }
    const p = pills(n); if (p) el.append(p);
    const ft = h('button', { type: 'button', class: `b24-org-node__ft${kids ? (n.collapsed ? '' : ' is-open') : ' is-none'}`, tabindex: '-1', disabled: !kids, 'aria-expanded': kids ? String(!n.collapsed) : undefined },
      childrenLabel(n), kids ? h('span', { class: 'b24-org-node__chev' }, html(icon(n.collapsed ? 'plus' : 'minus', { size: 14 }))) : null);
    el.append(ft);
    return el;
  };

  const item = (n: OrgNode, level: number): HTMLElement => {
    const kids = n.children?.length ?? 0;
    const li = h('li', { class: 'b24-org__item', role: 'treeitem', 'aria-level': String(level), 'aria-expanded': kids ? String(!n.collapsed) : undefined, 'aria-selected': 'false', 'data-id': n.id });
    const wrap = h('div', { class: 'b24-org__card' }, card(n));
    if (kids && n.collapsed) {
      const plus = h('button', { type: 'button', class: 'b24-org__plus', 'aria-label': `${t('Показать')}: ${childrenLabel(n)}`, title: childrenLabel(n), tabindex: '-1' }, html(icon('plus', { size: 16 })));
      wrap.append(plus);
    }
    li.append(wrap);
    if (kids && !n.collapsed) {
      const ul = h('ul', { class: 'b24-org__group', role: 'group' });
      for (const c of n.children!) ul.append(item(c, level + 1));
      li.append(ul);
    }
    return li;
  };

  let tabStop: string | null = null;
  const renderTree = () => {
    scene.textContent = '';
    const ul = h('ul', { class: 'b24-org__tree', role: 'tree', 'aria-label': options.ariaLabel ?? t('Структура компании') });
    for (const n of data) ul.append(item(n, 1));
    scene.append(ul);
    if (!tabStop || !byId.has(tabStop) || !visibleCard(tabStop)) tabStop = data[0]?.id ?? null;
    if (tabStop) visibleCard(tabStop)?.setAttribute('tabindex', '0');
    root.classList.toggle('is-editable', editable);
    fitStage();
  };
  const visibleCard = (id: string) => scene.querySelector<HTMLElement>(`.b24-org-node[data-id="${CSS.escape(id)}"]`);
  const fitStage = () => {
    scene.style.transform = zoom === 1 ? '' : `scale(${zoom})`;
    stage.style.width = `${Math.ceil(scene.scrollWidth * zoom)}px`;
    stage.style.height = `${Math.ceil(scene.scrollHeight * zoom)}px`;
  };

  /* ── мобильный аккордеон ── */
  const accItem = (n: OrgNode, level: number): HTMLElement => {
    const kids = n.children?.length ?? 0;
    const members = n.members ?? [];
    const open = !n.collapsed;
    const det = h('div', { class: `b24-org-acc${n.me ? ' is-me' : ''}${n.type === 'site' ? ' b24-org-acc--site' : ''}${matches(n, query) ? ' is-match' : ''}`, 'data-id': n.id, style: `--_lvl:${level - 1}` });
    const sum = h('div', { class: 'b24-org-acc__sum' });
    const tg = h('button', { type: 'button', class: 'b24-org-acc__toggle', 'aria-expanded': String(open), 'aria-label': open ? t('Свернуть') : t('Развернуть') }, html(icon(open ? 'minus' : 'plus', { size: 16 })));
    const ttl = h('button', { type: 'button', class: 'b24-org-acc__title' }, h('span', { class: 'b24-org-acc__name' }, n.title), n.me ? h('span', { class: 'b24-badge b24-badge--primary b24-badge--sm' }, t('Ваше подразделение')) : null);
    const meta: string[] = [];
    if (kids) meta.push(childrenLabel(n));
    if (n.people != null) meta.push(`${n.people} ${plural(n.people, [t('человек'), t('человека'), t('человек')])}`);
    sum.append(tg, h('div', { class: 'b24-org-acc__main' }, ttl, meta.length ? h('div', { class: 'b24-org-acc__meta' }, meta.join(' · ')) : null));
    if (menuItems(n).length) sum.append(h('button', { type: 'button', class: 'b24-org-node__more', 'aria-haspopup': 'menu', 'aria-label': `${t('Действия')}: ${n.title}` }, html(icon('more', { size: 18 }))));
    det.append(sum);
    tg.addEventListener('click', () => api.toggle(n.id));
    ttl.addEventListener('click', () => { if (options.onOpen) options.onOpen(n); else api.toggle(n.id); });
    if (open) {
      const body = h('div', { class: 'b24-org-acc__body' });
      if (n.head) body.append(h('div', { class: 'b24-org-acc__person' }, person(n.head, 'md'), h('div', { class: 'b24-org-node__person' }, h('span', { class: 'b24-org-node__name' }, n.head.name), h('small', {}, n.head.position ?? t('Руководитель')))));
      const p = pills(n); if (p) body.append(p);
      for (const m of members) body.append(h('div', { class: 'b24-org-acc__person' }, person(m, 'sm'), h('div', { class: 'b24-org-node__person' }, h('span', { class: 'b24-org-node__name' }, m.name), m.position ? h('small', {}, m.position) : null)));
      if (kids) { const sub = h('div', { class: 'b24-org-acc__children' }); for (const c of n.children!) sub.append(accItem(c, level + 1)); body.append(sub); }
      det.append(body);
    }
    return det;
  };
  const renderList = () => { list.textContent = ''; for (const n of data) list.append(accItem(n, 1)); };

  let centerNext = true;
  const center = () => { canvas.scrollLeft = Math.max(0, (stage.offsetWidth - canvas.clientWidth) / 2); };
  const render = () => {
    index();
    renderOwners();
    canvas.hidden = mobile; bar.hidden = options.toolbar === false; list.hidden = !mobile;
    root.classList.toggle('b24-org--mobile', mobile);
    if (mobile) renderList(); else renderTree();
    if (centerNext && !mobile) { centerNext = false; center(); }
    paintBar();
  };

  /* ── действия ── */
  const setCollapsed = (n: OrgNode, collapsed: boolean) => { if (!!n.collapsed === collapsed) return; n.collapsed = collapsed; options.onToggle?.(n, collapsed); };
  const openMenu = (n: OrgNode, anchor: HTMLElement) => {
    const items = menuItems(n);
    if (!items.length) return;
    anchor.setAttribute('aria-expanded', 'true');
    openMenuUnder(anchor, items, { onClose: () => { anchor.removeAttribute('aria-expanded'); visibleCard(n.id)?.focus({ preventScroll: true }); } });
  };
  // к карточке: по полотну и по странице (действие пользователя — поиск или focus())
  const scrollTo = (id: string) => { visibleCard(id)?.scrollIntoView({ block: 'center', inline: 'center' }); };

  // клики по схеме
  root.addEventListener('click', (e) => {
    const tgt = e.target as HTMLElement;
    const more = tgt.closest<HTMLElement>('.b24-org-node__more');
    const nodeEl = tgt.closest<HTMLElement>('.b24-org-node, .b24-org-acc');
    const id = nodeEl?.dataset.id;
    const n = id ? byId.get(id) : undefined;
    if (!n) return;
    if (more) { e.stopPropagation(); openMenu(n, more); return; }
    if (tgt.closest('.b24-org-node__ft')) { api.toggle(n.id); return; }
    if (nodeEl!.classList.contains('b24-org-node') && !tgt.closest('button, a')) { setTabStop(n.id); options.onOpen?.(n); }
  });
  root.addEventListener('click', (e) => {
    const plus = (e.target as HTMLElement).closest<HTMLElement>('.b24-org__plus');
    const id = plus?.closest<HTMLElement>('.b24-org__item')?.dataset.id;
    if (id) api.toggle(id, false);
  });
  root.addEventListener('contextmenu', (e) => {
    const nodeEl = (e.target as HTMLElement).closest<HTMLElement>('.b24-org-node');
    const n = nodeEl?.dataset.id ? byId.get(nodeEl.dataset.id) : undefined;
    if (!n || !menuItems(n).length) return;
    e.preventDefault();
    openMenu(n, nodeEl!.querySelector<HTMLElement>('.b24-org-node__more') ?? nodeEl!);
  });

  // клавиатура: ↑/↓ — по видимым карточкам, ←/→ — свернуть / развернуть (→ к первому ребёнку), Home/End, Enter — открыть, пробел — свернуть/развернуть, Shift+F10 — меню
  const visibleCards = () => Array.from(scene.querySelectorAll<HTMLElement>('.b24-org-node'));
  const setTabStop = (id: string) => { if (tabStop && tabStop !== id) visibleCard(tabStop)?.setAttribute('tabindex', '-1'); tabStop = id; visibleCard(id)?.setAttribute('tabindex', '0'); };
  const focusCard = (id: string) => { setTabStop(id); const el = visibleCard(id); if (el) { el.focus({ preventScroll: true }); revealInScroller(canvas, el); } };
  scene.addEventListener('keydown', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('.b24-org-node');
    if (!el || e.target !== el) return;
    const n = byId.get(el.dataset.id!); if (!n) return;
    const cards = visibleCards(); const i = cards.indexOf(el);
    const go = (k: number) => { const c = cards[k]; if (c) focusCard(c.dataset.id!); };
    switch (e.key) {
      case 'ArrowDown': e.preventDefault(); go(Math.min(cards.length - 1, i + 1)); break;
      case 'ArrowUp': e.preventDefault(); go(Math.max(0, i - 1)); break;
      case 'Home': e.preventDefault(); go(0); break;
      case 'End': e.preventDefault(); go(cards.length - 1); break;
      case 'ArrowRight': e.preventDefault(); if (n.children?.length) { if (n.collapsed) api.toggle(n.id, false); else focusCard(n.children[0].id); } break;
      case 'ArrowLeft': e.preventDefault(); if (n.children?.length && !n.collapsed) api.toggle(n.id, true); else { const p = parents.get(n.id); if (p) focusCard(p.id); } break;
      case 'Enter': e.preventDefault(); options.onOpen?.(n); break;
      case ' ': e.preventDefault(); if (n.children?.length) api.toggle(n.id); break;
      case 'F10': if (e.shiftKey) { e.preventDefault(); const m = el.querySelector<HTMLElement>('.b24-org-node__more'); if (m) openMenu(n, m); } break;
      case 'ContextMenu': { e.preventDefault(); const m = el.querySelector<HTMLElement>('.b24-org-node__more'); if (m) openMenu(n, m); break; }
    }
  });
  scene.addEventListener('focusin', (e) => { const el = (e.target as HTMLElement).closest<HTMLElement>('.b24-org-node'); if (el?.dataset.id) setTabStop(el.dataset.id); });

  // панорамирование полотна мышью за пустое место; колёсико — масштаб
  let pan: { x: number; y: number; sl: number; st: number; moved: boolean } | null = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.pointerType === 'touch') return;
    if ((e.target as HTMLElement).closest('.b24-org-node, button, a, input')) return;
    pan = { x: e.clientX, y: e.clientY, sl: canvas.scrollLeft, st: canvas.scrollTop, moved: false };
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('is-panning');
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!pan) return;
    const dx = e.clientX - pan.x, dy = e.clientY - pan.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) pan.moved = true;
    canvas.scrollLeft = pan.sl - dx; canvas.scrollTop = pan.st - dy;
  });
  const endPan = () => { pan = null; canvas.classList.remove('is-panning'); };
  canvas.addEventListener('pointerup', endPan);
  canvas.addEventListener('pointercancel', endPan);
  canvas.addEventListener('wheel', (e) => {
    if (mobile) return;
    e.preventDefault();
    const c = canvas.getBoundingClientRect();
    const px = e.clientX - c.left + canvas.scrollLeft, py = e.clientY - c.top + canvas.scrollTop;   // точка под курсором в координатах полотна
    const prev = zoom;
    const next = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, +(zoom + (e.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP)).toFixed(2)));
    if (next === prev) return;
    zoom = next; fitStage(); paintBar();
    canvas.scrollLeft = px * (next / prev) - (e.clientX - c.left);
    canvas.scrollTop = py * (next / prev) - (e.clientY - c.top);
  }, { passive: false });

  // панель инструментов
  let searchTimer: ReturnType<typeof setTimeout> | undefined;
  searchInput.addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(() => api.search(searchInput.value), 150); });
  searchInput.addEventListener('keydown', (e) => { if (e.key === 'Escape' && searchInput.value) { searchInput.value = ''; api.search(''); } });
  btnAll.addEventListener('click', () => { if (allCollapsed()) api.expandAll(); else api.collapseAll(); });
  btnOut.addEventListener('click', () => api.setZoom(zoom - ZOOM_STEP));
  btnIn.addEventListener('click', () => api.setZoom(zoom + ZOOM_STEP));
  zoomLabel.addEventListener('click', () => api.setZoom(1));
  btnPng.addEventListener('click', async () => {
    btnPng.disabled = true;
    try {
      const blob = await api.exportPng();
      if (!blob) { toast(t('Не удалось сохранить схему картинкой'), { type: 'danger' }); return; }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${options.pngName ?? t('Структура компании')}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } finally { btnPng.disabled = false; }
  });

  /* ── перетаскивание (режим правки): узел за ручку → под другую карточку ── */
  let drag: { node: OrgNode; el: HTMLElement; ghost: HTMLElement; dx: number; dy: number; over: HTMLElement | null; target: OrgNode | null } | null = null;
  const allowed = (node: OrgNode, parent: OrgNode) => {
    if (parent === node || isDescendant(parent, node) || parents.get(node.id) === parent) return false;
    return options.canDrop?.(node, parent) ?? true;
  };
  const locate = (x: number, y: number) => {
    if (!drag) return;
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('.b24-org-node') ?? null;
    const target = el && scene.contains(el) && el !== drag.el ? byId.get(el.dataset.id!) ?? null : null;
    const ok = !!target && allowed(drag.node, target);
    if (drag.over && drag.over !== el) { drag.over.classList.remove('is-drop-target', 'is-drop-denied'); }
    drag.over = el;
    drag.target = ok ? target : null;
    if (el && el !== drag.el) el.classList.toggle('is-drop-target', ok), el.classList.toggle('is-drop-denied', !ok);
  };
  const gesture = dragGesture<HTMLElement>({
    root: scene,
    target(e) {
      if (!editable) return null;
      const grip = (e.target as HTMLElement).closest<HTMLElement>('.b24-org-node__grip');
      const el = grip?.closest<HTMLElement>('.b24-org-node');
      return el && scene.contains(el) ? el : null;
    },
    onDown(_, e) { e.preventDefault(); },
    touchDelay: 0,
    lockTouchScroll: true,
    suppressClick: true,
    onStart(el, s) {
      const node = byId.get(el.dataset.id!); if (!node) return;
      const r = el.getBoundingClientRect();
      const ghost = el.cloneNode(true) as HTMLElement;
      ghost.classList.add('is-drag-ghost'); ghost.removeAttribute('tabindex'); ghost.removeAttribute('data-id');
      ghost.style.width = `${r.width}px`; ghost.style.left = `${r.left}px`; ghost.style.top = `${r.top}px`;
      ghost.style.transform = zoom === 1 ? '' : `scale(${zoom})`;
      document.body.append(ghost);
      el.classList.add('is-drag-source');
      document.body.classList.add('b24-dragging');
      drag = { node, el, ghost, dx: s.x - r.left, dy: s.y - r.top, over: null, target: null };
    },
    onMove(_, e) {
      if (!drag) return;
      drag.ghost.style.left = `${e.clientX - drag.dx}px`; drag.ghost.style.top = `${e.clientY - drag.dy}px`;
      locate(e.clientX, e.clientY);
      const c = canvas.getBoundingClientRect(), EDGE = 48;
      if (e.clientX < c.left + EDGE) canvas.scrollLeft -= 12; else if (e.clientX > c.right - EDGE) canvas.scrollLeft += 12;
      if (e.clientY < c.top + EDGE) canvas.scrollTop -= 12; else if (e.clientY > c.bottom - EDGE) canvas.scrollTop += 12;
    },
    onEnd() { void finish(false); },
    onCancel() { void finish(true); },
  });
  async function finish(cancel: boolean) {
    if (!drag) return;
    const d = drag; drag = null;
    d.ghost.remove(); d.el.classList.remove('is-drag-source'); d.over?.classList.remove('is-drop-target', 'is-drop-denied'); document.body.classList.remove('b24-dragging');
    if (cancel || !d.target) return;
    const parent = d.target;
    const ev = new CustomEvent('b24:org-move', { detail: { nodeId: d.node.id, newParentId: parent.id, node: d.node, parent }, bubbles: true, cancelable: true });
    if (!root.dispatchEvent(ev)) return;
    const res = await options.onMove?.(d.node.id, parent.id, d.node, parent);
    if (res === true) moveLocal(d.node, parent);
  }
  const moveLocal = (node: OrgNode, parent: OrgNode) => {
    const from = parents.get(node.id);
    const src = from ? from.children! : data;
    const i = src.indexOf(node); if (i >= 0) src.splice(i, 1);
    (parent.children ??= []).push(node);
    parent.collapsed = false;
    render();
  };

  /* ── экспорт PNG: копия схемы в SVG foreignObject со стилями документа → canvas ── */
  const cssText = () => {
    let out = '';
    for (const sheet of Array.from(document.styleSheets)) {
      try { out += Array.from(sheet.cssRules).filter((r) => !(r instanceof CSSImportRule)).map((r) => r.cssText).join('\n'); } catch { /* чужой домен — пропускаем */ }
    }
    // внешние url() (шрифты, обои) делают canvas «грязным» (toBlob бросает SecurityError) — оставляем только data:
    return out.replace(/url\((?!["']?data:)[^)]*\)/g, 'none');
  };
  const exportPng = async (): Promise<Blob | null> => {
    if (mobile) return null;
    try {
      const w = Math.ceil(scene.scrollWidth) + 48, hgt = Math.ceil(scene.scrollHeight) + 48;
      const clone = scene.cloneNode(true) as HTMLElement;
      clone.style.transform = '';
      clone.querySelectorAll('img').forEach((img) => {   // внешние картинки «пачкают» canvas — вместо них инициалы
        const a = img.closest<HTMLElement>('.b24-avatar'); const name = a?.getAttribute('title') ?? '';
        if (a) { a.innerHTML = `${escapeHtml(name.slice(0, 2).toUpperCase())}${a.querySelector('.b24-avatar__status')?.outerHTML ?? ''}`; } else img.remove();
      });
      clone.querySelectorAll('.is-match, .is-found').forEach((x) => x.classList.remove('is-match', 'is-found'));
      const bodyBg = getComputedStyle(document.body).backgroundColor;
      const bg = !bodyBg || /rgba\(.*,\s*0\)$/.test(bodyBg) || bodyBg === 'transparent' ? '#ffffff' : bodyBg;
      const theme = document.documentElement.getAttribute('data-b24-theme');
      // XMLSerializer: внутри foreignObject нужен корректный XHTML (void-теги закрыты, сущности экранированы)
      const markup = new XMLSerializer().serializeToString(clone);
      const xhtml = `<div xmlns="http://www.w3.org/1999/xhtml"${theme ? ` data-b24-theme="${theme}"` : ''}><style><![CDATA[${cssText().replace(/\]\]>/g, ']]]]><![CDATA[>')}]]></style><div class="b24-root b24-org is-export" style="padding:24px;background:${bg}">${markup}</div></div>`;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${hgt}"><foreignObject width="100%" height="100%">${xhtml}</foreignObject></svg>`;
      // data:-адрес, не blob: картинка из blob-URL в Chromium «пачкает» canvas, и toBlob бросает SecurityError
      const img = new Image();
      const loaded = new Promise<boolean>((res) => { img.onload = () => res(true); img.onerror = () => res(false); });
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      if (!(await loaded)) return null;
      const scale = Math.min(2, devicePixelRatio || 1);
      const cv = document.createElement('canvas'); cv.width = w * scale; cv.height = hgt * scale;
      const ctx = cv.getContext('2d'); if (!ctx) return null;
      ctx.fillStyle = bg; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.scale(scale, scale); ctx.drawImage(img, 0, 0);
      return await new Promise<Blob | null>((res) => cv.toBlob(res, 'image/png'));
    } catch (err) { console.warn('[airkit-for-b24] exportPng:', err); return null; }
  };

  /* ── мобильный режим ── */
  const onMq = () => { const m = !!mq?.matches; if (m !== mobile) { mobile = m; render(); } };
  mobile = !!mq?.matches;
  mq?.addEventListener('change', onMq);

  const api: OrgChartHandle = {
    element: root,
    setData(tree, newOwners) { data = tree; if (newOwners) owners = newOwners; centerNext = true; index(); render(); },
    getData: () => data,
    expandAll() { const walk = (l: OrgNode[]) => { for (const n of l) { if (n.children?.length) { setCollapsed(n, false); walk(n.children); } } }; walk(data); render(); },
    collapseAll() { const walk = (l: OrgNode[]) => { for (const n of l) { if (n.children?.length) { setCollapsed(n, true); walk(n.children); } } }; walk(data); render(); },
    toggle(id, collapsed) {
      const n = byId.get(id); if (!n || !n.children?.length) return;
      setCollapsed(n, collapsed ?? !n.collapsed);
      const hadFocus = !mobile && scene.contains(document.activeElement);
      render();
      if (hadFocus) focusCard(id);
    },
    focus(id) {
      const n = byId.get(id); if (!n) return;
      for (const a of ancestors(id)) setCollapsed(a, false);
      focusId = id;
      render();
      if (mobile) { const el = list.querySelector<HTMLElement>(`.b24-org-acc[data-id="${CSS.escape(id)}"]`); el?.scrollIntoView({ block: 'center' }); el?.classList.add('is-found'); }
      else { scrollTo(id); focusCard(id); }
      setTimeout(() => { if (focusId === id) { focusId = null; root.querySelector('.is-found')?.classList.remove('is-found'); } }, 1600);
    },
    setEditable(on) { editable = on; root.classList.toggle('is-editable', on); if (!on) gesture.cancel(); },
    isEditable: () => editable,
    search(q) {
      query = q.trim().toLowerCase();
      if (searchInput.value !== q) searchInput.value = q;
      const found: OrgNode[] = [];
      const walk = (l: OrgNode[]) => { for (const n of l) { if (matches(n, query)) found.push(n); if (n.children?.length) walk(n.children); } };
      if (query) walk(data);
      for (const n of found) for (const a of ancestors(n.id)) setCollapsed(a, false);
      render();
      root.classList.toggle('is-searching', !!query);
      searchCount.textContent = query ? (found.length ? t('Найдено: {n}', { n: found.length }) : t('Ничего не найдено')) : '';
      if (found.length && !mobile) scrollTo(found[0].id);
      return found.length;
    },
    setZoom(z) { zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, +z.toFixed(2))); fitStage(); paintBar(); },
    getZoom: () => zoom,
    exportPng,
    destroy() { gesture.destroy(); mq?.removeEventListener('change', onMq); clearTimeout(searchTimer); root.remove(); },
  };
  render();
  return api;
}
