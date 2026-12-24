/**
 * Нижняя панель вкладок — для мобильного приложения (оболочка Capacitor над разделом).
 *
 *   nav.b24-tabbar[aria-label]            — фиксирована снизу во всю ширину, 56px + env(safe-area-inset-bottom);
 *                                            стекло как у шапки оболочки, --light — светлая подложка, --solid — сплошной графит, --mobile — только ≤768px
 *     a | button .b24-tabbar__item[data-id] — 2–5 пунктов поровну; активный — .is-active + aria-current="page";
 *                                            [data-action] — кнопка-действие, активной не становится; [data-action="menu"] — «Ещё»:
 *                                            открывает/закрывает меню оболочки, при открытом — aria-expanded="true" (панель .is-menu-open)
 *   Пока меню оболочки открыто, панель остаётся видимой и рабочей: меню и подложка заканчиваются у её верхнего края;
 *   тап по другому пункту закрывает меню и переходит.
 *       span.b24-tabbar__icon > svg + span.b24-counter.b24-tabbar__counter
 *       span.b24-tabbar__label
 *
 * Пока панель на странице: html.b24-has-tabbar (ставит --b24-tabbar-height) и .b24-shell--tabbar на оболочке —
 * контент получает нижний отступ, тосты и нижние листы чата поднимаются над панелью.
 * Разметку с сервера оживляет init() (или initTabBar(el)); клик — событие b24:tabbar-select { id }.
 */
import { icon, type IconName } from '../icons';
import { h, html } from './dom';
import { formatCount99 } from './format';
import { t } from './i18n';
import { closeShellMenu, toggleShellMenu } from './shell';

export interface TabBarItem {
  id: string;
  label: string;
  /** имя иконки кита или своя svg-разметка строкой */
  icon?: IconName | string;
  /** ссылка — пункт станет <a href>; без неё — кнопка, срабатывает onSelect */
  href?: string;
  /** счётчик в углу значка (0, null — нет; больше 99 — «99+») */
  counter?: number | null;
  active?: boolean;
  /** кнопка-действие: onSelect срабатывает, но активной она не становится. 'menu' — «Ещё»: сама открывает и закрывает
   *  выезжающее меню оболочки (toggleShellMenu), пока меню открыто — подсвечена (aria-expanded="true") */
  action?: boolean | 'menu';
}

export interface TabBarOptions {
  items: TabBarItem[];
  /** активный пункт (иначе — item.active) */
  active?: string | null;
  onSelect?: (id: string, item: TabBarItem | undefined) => void;
  /** подпись панели для скринридера (по умолчанию «Разделы») */
  label?: string;
  /** светлая подложка (белая, активный — primary) вместо стекла оболочки */
  light?: boolean;
  /** сплошной графит без размытия — один цвет на любой странице (стекло над белым списком синеет, над обоями темнеет) */
  solid?: boolean;
  /** только на телефоне (≤768px): шире панель скрыта и отступы контенту не добавляются */
  mobileOnly?: boolean;
}

export interface TabBarHandle {
  element: HTMLElement;
  setActive(id: string | null): void;
  getActive(): string | null;
  setCounter(id: string, n: number | null | undefined): void;
  /** пересобрать пункты (активный сохраняется, если остался) */
  setItems(items: TabBarItem[]): void;
  destroy(): void;
}

const HTML_CLASS = 'b24-has-tabbar';
const HTML_MOBILE_CLASS = 'b24-has-tabbar-mobile';
const SHELL_CLASS = 'b24-shell--tabbar';

const mounted = new Map<HTMLElement, Element | null>();

const refresh = (): void => {
  const root = document.documentElement;
  const bars = Array.from(mounted.keys());
  root.classList.toggle(HTML_CLASS, bars.length > 0);
  root.classList.toggle(HTML_MOBILE_CLASS, bars.length > 0 && bars.every((b) => b.classList.contains('b24-tabbar--mobile')));
  const shells = new Set(Array.from(mounted.values()).filter((s): s is Element => !!s));
  document.querySelectorAll(`.${SHELL_CLASS}`).forEach((s) => { if (!shells.has(s)) s.classList.remove(SHELL_CLASS); });
  shells.forEach((s) => s.classList.add(SHELL_CLASS));
};

/** Отметить панель на странице: html.b24-has-tabbar и .b24-shell--tabbar у оболочки. Возвращает снятие отметки (для React и своей разметки). */
export function markTabBar(el: HTMLElement): () => void {
  mounted.set(el, el.closest('.b24-shell') ?? document.querySelector('.b24-shell'));
  refresh();
  return () => { mounted.delete(el); refresh(); };
}

/** Клик по пункту панели и меню оболочки: 'menu' — открыть/закрыть, обычная вкладка — закрыть открытое меню (переход — дальше сам пункт). */
export function tabBarShellAction(bar: HTMLElement, action: string | undefined): void {
  const shell = mounted.get(bar) as HTMLElement | null | undefined;
  if (!shell) return;
  if (action === 'menu') toggleShellMenu(shell);
  else if (action === undefined) closeShellMenu(shell);
}

/* меню оболочки открылось/закрылось — подсветить пункт «Ещё» (aria-expanded) и приглушить активную вкладку (.is-menu-open на панели) */
if (typeof document !== 'undefined') {
  document.addEventListener('b24:shell-menu', (e) => {
    const open = !!(e as CustomEvent<{ open: boolean }>).detail?.open;
    mounted.forEach((shell, bar) => {
      if (shell !== e.target) return;
      bar.classList.toggle('is-menu-open', open);
      bar.querySelectorAll<HTMLElement>('.b24-tabbar__item[data-action]').forEach((n) => n.setAttribute('aria-expanded', String(open)));
    });
  });
}

const iconNode = (src: TabBarItem['icon']): Node | null => {
  if (!src) return null;
  return html(src.trimStart().startsWith('<') ? src : icon(src as IconName, { size: 24 }));
};

const counterNode = (n: number | null | undefined): HTMLElement | null =>
  n != null && n > 0 ? h('span', { class: 'b24-counter b24-tabbar__counter' }, formatCount99(n)) : null;

function renderItem(it: TabBarItem): HTMLElement {
  const attrs: Record<string, string | boolean | undefined> = { class: `b24-tabbar__item${it.active ? ' is-active' : ''}`, 'data-id': it.id, 'data-action': it.action === 'menu' ? 'menu' : it.action ? '' : undefined, 'aria-expanded': it.action === 'menu' ? 'false' : undefined, 'aria-current': it.active ? 'page' : undefined };
  const el = it.href ? h('a', { ...attrs, href: it.href }) : h('button', { ...attrs, type: 'button' });
  el.append(h('span', { class: 'b24-tabbar__icon' }, iconNode(it.icon), counterNode(it.counter)), h('span', { class: 'b24-tabbar__label' }, it.label));
  return el;
}

/** Оживить готовую разметку .b24-tabbar: активный пункт, клики, отметка на странице. */
export function initTabBar(el: HTMLElement, options: Pick<TabBarOptions, 'onSelect' | 'active'> & { items?: TabBarItem[] } = {}): TabBarHandle {
  let items = options.items ?? [];
  const nodes = () => Array.from(el.querySelectorAll<HTMLElement>('.b24-tabbar__item[data-id]'));
  const find = (id: string) => nodes().find((n) => n.dataset.id === id);

  const handle: TabBarHandle = {
    element: el,
    setActive(id) {
      nodes().forEach((n) => {
        const on = id != null && n.dataset.id === id;
        n.classList.toggle('is-active', on);
        if (on) n.setAttribute('aria-current', 'page'); else n.removeAttribute('aria-current');
      });
    },
    getActive: () => nodes().find((n) => n.classList.contains('is-active'))?.dataset.id ?? null,
    setCounter(id, n) {
      const item = find(id);
      if (!item) return;
      const box = item.querySelector<HTMLElement>('.b24-tabbar__icon') ?? item;
      box.querySelector('.b24-tabbar__counter')?.remove();
      const c = counterNode(n);
      if (c) box.append(c);
      const it = items.find((x) => x.id === id);
      if (it) it.counter = n ?? null;
    },
    setItems(next) {
      const active = handle.getActive();
      items = next;
      nodes().forEach((n) => n.remove());
      el.append(...items.map(renderItem));
      handle.setActive(active != null && items.some((x) => x.id === active) ? active : (items.find((x) => x.active)?.id ?? null));
    },
    destroy() {
      el.removeEventListener('click', onClick);
      unmark();
      delete el.dataset.b24Ready;
    },
  };

  const onClick = (e: MouseEvent) => {
    const item = (e.target as HTMLElement).closest<HTMLElement>('.b24-tabbar__item[data-id]');
    if (!item || !el.contains(item)) return;
    const id = item.dataset.id!;
    if (!item.hasAttribute('data-action')) handle.setActive(id);
    tabBarShellAction(el, item.dataset.action);
    options.onSelect?.(id, items.find((x) => x.id === id));
    el.dispatchEvent(new CustomEvent('b24:tabbar-select', { bubbles: true, detail: { id } }));
  };
  el.addEventListener('click', onClick);
  el.dataset.b24Ready = '1';
  if (!el.hasAttribute('aria-label')) el.setAttribute('aria-label', t('Разделы'));
  // активный с сервера — aria-current или .is-active; приводим к обоим признакам
  const initial = options.active !== undefined ? options.active : (nodes().find((n) => n.classList.contains('is-active') || n.getAttribute('aria-current'))?.dataset.id ?? null);
  handle.setActive(initial);
  const unmark = markTabBar(el);
  return handle;
}

/** Собрать панель в host: createTabBar(host, { items: [{ id, label, icon, href, counter }], onSelect }). */
export function createTabBar(host: HTMLElement, options: TabBarOptions): TabBarHandle {
  const el = h('nav', { class: `b24-tabbar${options.light ? ' b24-tabbar--light' : ''}${options.solid ? ' b24-tabbar--solid' : ''}${options.mobileOnly ? ' b24-tabbar--mobile' : ''}`, 'aria-label': options.label ?? t('Разделы') });
  el.append(...options.items.map(renderItem));
  host.append(el);
  const inner = initTabBar(el, { items: options.items, onSelect: options.onSelect, active: options.active !== undefined ? options.active : (options.items.find((x) => x.active)?.id ?? null) });
  return { ...inner, destroy() { inner.destroy(); el.remove(); } };
}
