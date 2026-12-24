/**
 * Оболочка приложения без перезагрузки страницы: режим embed, подсветка пунктов меню по адресу, обновление меню на лету.
 * Нужно, когда приложение открывается во фрейме (переходы во время звонка) и когда меню приходит с сервера динамически.
 *
 *   setEmbed(true)                  — страница без оболочки: без сайдбара и шапки (html.b24-embed); initEmbed() включает сам по ?embed=1
 *   setShellActive(url)             — подсветить пункты сайдбара и меню раздела, которые ведут на url (aria-current="page")
 *   watchShellActive()              — делать это по popstate / hashchange и вызовам history.pushState
 *   setSidebar(nav, groups)         — пересобрать сайдбар: группы и пункты; setSidebarCounter(url, n) — счётчик на пункте
 *   setTopNav(nav, items)           — пересобрать меню раздела (.b24-topnav); «Ещё ▾» пересчитывается само
 *   watchShellMenu()                — выезжающее меню на телефоне (.b24-shell.is-menu-open): подложка, Esc, свайп, блокировка прокрутки
 */
import { icon, type IconName } from '../icons';
import { h, html, lockScroll, onOutside, pushLayer } from './dom';
import { t } from './i18n';
import { initTopnavMore } from './topnav-more';
import { formatCount99 } from './format';

/* ── Поиск в шапке: сворачивается в лупу ──────────────────── */

export interface ShellSearchHandle { open(): void; close(): void; isOpen(): boolean; destroy(): void }
/**
 * Поле поиска в шапке оболочки: `.b24-shell__search.b24-shell__search--collapsible` (или `--collapsible-mobile` — только на узком экране)
 * > `button.b24-shell__search-toggle` (лупа) + `.b24-shell__search-field` (само поле). Лупа раскрывает поле поверх шапки и ставит в него курсор;
 * Esc, клик мимо и повторный клик по лупе сворачивают. init() подключает такие блоки сам.
 */
export function initShellSearch(el: HTMLElement): ShellSearchHandle {
  const prev = (el as HTMLElement & { _b24Search?: ShellSearchHandle })._b24Search;
  if (prev) return prev;
  let toggle = el.querySelector<HTMLButtonElement>(':scope > .b24-shell__search-toggle');
  if (!toggle) {
    toggle = h('button', { type: 'button', class: 'b24-btn b24-btn--glass b24-btn--icon b24-shell__search-toggle', 'aria-label': t('Поиск') }, html(icon('search'))) as HTMLButtonElement;
    el.prepend(toggle);
  }
  toggle.setAttribute('aria-expanded', 'false');
  const field = el.querySelector<HTMLElement>(':scope > .b24-shell__search-field');
  const release = { fn: () => {} };
  const open = () => {
    if (el.classList.contains('is-open')) return;
    el.classList.add('is-open');
    toggle!.setAttribute('aria-expanded', 'true');
    toggle!.innerHTML = icon('close');
    // курсор в фильтре открывает его попап вне шапки: клики в попапах и календарях — «внутри»
    offOutside = onOutside([el, '.b24-popup, .b24-datepicker-popup, .b24-overlay'], close);
    // слой раньше фокуса: фокус в фильтре открывает его параметры (свой слой) — они должны лежать выше, и Esc закрывает их первыми
    release.fn = pushLayer(() => { close(); toggle!.focus(); });
    field?.querySelector<HTMLElement>('input, textarea')?.focus();
  };
  const close = () => {
    if (!el.classList.contains('is-open')) return;
    el.classList.remove('is-open');
    toggle!.setAttribute('aria-expanded', 'false');
    toggle!.innerHTML = icon('search');
    offOutside();
    release.fn();
  };
  let offOutside = () => {};
  toggle.addEventListener('click', () => (el.classList.contains('is-open') ? close() : open()));
  // Esc, закрывший параметры фильтра внутри поля, сворачивает и само поле: одного Esc достаточно
  el.addEventListener('b24:filter-esc', () => { close(); toggle!.focus(); });
  const handle: ShellSearchHandle = {
    open, close, isOpen: () => el.classList.contains('is-open'),
    destroy() { close(); delete (el as HTMLElement & { _b24Search?: ShellSearchHandle })._b24Search; },
  };
  (el as HTMLElement & { _b24Search?: ShellSearchHandle })._b24Search = handle;
  return handle;
}

/* ── Режим embed ─────────────────────────────────────────── */

export const EMBED_CLASS = 'b24-embed';
/** Страница открыта как встраиваемая: ?embed=1 (или embed=true), window.name === 'b24-embed', <html data-b24-embed> / class. */
export function isEmbed(): boolean {
  if (typeof document === 'undefined') return false;
  const root = document.documentElement;
  if (root.classList.contains(EMBED_CLASS)) return true;
  if (root.hasAttribute('data-b24-embed') && root.getAttribute('data-b24-embed') !== 'off') return true;
  try {
    const q = new URLSearchParams(location.search).get('embed');
    if (q === '1' || q === 'true') return true;
    if (window.name === 'b24-embed') return true;
  } catch { /* нет доступа к location */ }
  return false;
}
/** Включить / выключить режим: сайдбар и шапка оболочки скрыты, контент занимает всю страницу. */
export function setEmbed(on = true): void {
  document.documentElement.classList.toggle(EMBED_CLASS, on);
  document.documentElement.dispatchEvent(new CustomEvent('b24:embed', { detail: { embed: on } }));
}
export function initEmbed(): boolean {
  const on = isEmbed();
  if (on) setEmbed(true);
  return on;
}

/* ── Подсветка по адресу ─────────────────────────────────── */

export interface ShellActiveOptions {
  /** где искать (по умолчанию весь документ) */
  root?: ParentNode;
}
const toUrl = (href: string, base = location.href): URL | null => {
  try { return new URL(href, base); } catch { return null; }
};
/** Насколько пункт подходит адресу: 0 — никак; больше — точнее (точное совпадение, затем самый длинный общий путь). */
function score(item: string, target: URL): number {
  if (!item || item === '#') return 0;
  const u = toUrl(item);
  if (!u || u.origin !== target.origin) return 0;
  const sameHash = u.hash === target.hash;
  if (u.pathname === target.pathname) {
    if (u.search && u.search !== target.search) return 0;
    if (u.hash && !sameHash) return 0;
    return 1000 + (u.search ? 20 : 0) + (u.hash ? 10 : 0);
  }
  const base = u.pathname.endsWith('/') ? u.pathname : `${u.pathname}/`;
  if (base !== '/' && target.pathname.startsWith(base)) return 10 + base.length;
  return 0;
}
function activate(items: HTMLElement[], target: URL): HTMLElement | null {
  let best: HTMLElement | null = null;
  let bestScore = 0;
  for (const el of items) {
    const href = el.getAttribute('href') ?? el.dataset.href ?? '';
    const sc = score(href, target);
    if (sc > bestScore) { best = el; bestScore = sc; }
  }
  if (!best) return null;                      // ни один пункт не подошёл — прежняя подсветка остаётся
  for (const el of items) {
    const on = el === best;
    if (on) { el.setAttribute('aria-current', 'page'); el.classList.add('is-active'); }
    else { el.removeAttribute('aria-current'); el.classList.remove('is-active'); }
  }
  return best;
}
/**
 * Подсветить пункты сайдбара и меню раздела, ведущие на url: точное совпадение важнее, затем самый длинный общий путь
 * («/crm/deals/» подсветит «/crm/»). Пункты без href и «#» не трогаются. Возвращает найденные пункты.
 */
export function setShellActive(url: string | URL = location.href, options: ShellActiveOptions = {}): { sidebar: HTMLElement | null; topnav: HTMLElement | null } {
  const target = typeof url === 'string' ? toUrl(url) : url;
  const root = options.root ?? document;
  if (!target) return { sidebar: null, topnav: null };
  const side = Array.from(root.querySelectorAll<HTMLElement>('.b24-sidebar__item'));
  const top = Array.from(root.querySelectorAll<HTMLElement>('.b24-topnav__item:not(.b24-topnav__more)'));
  const r = { sidebar: side.length ? activate(side, target) : null, topnav: top.length ? activate(top, target) : null };
  root.querySelectorAll<HTMLElement>('.b24-topnav').forEach((nav) => nav.dispatchEvent(new CustomEvent('b24:navactive', { bubbles: true })));
  return r;
}

/** Подсвечивать пункты сам: при popstate, hashchange и history.pushState / replaceState. Возвращает функцию отмены. */
export function watchShellActive(options: ShellActiveOptions = {}): () => void {
  const apply = () => setShellActive(location.href, options);
  const wrap = (name: 'pushState' | 'replaceState') => {
    const orig = history[name];
    history[name] = function patched(this: History, ...args: Parameters<History['pushState']>) {
      const r = orig.apply(this, args);
      queueMicrotask(apply);
      return r;
    } as History['pushState'];
    return () => { history[name] = orig; };
  };
  const undo = [wrap('pushState'), wrap('replaceState')];
  window.addEventListener('popstate', apply);
  window.addEventListener('hashchange', apply);
  apply();
  return () => { undo.forEach((f) => f()); window.removeEventListener('popstate', apply); window.removeEventListener('hashchange', apply); };
}

/* ── Меню на лету ────────────────────────────────────────── */

export interface ShellNavItem {
  label: string;
  href?: string;
  icon?: IconName;
  counter?: number;
  active?: boolean;
  /** пункт-кнопка вместо ссылки: клик вызывает onClick */
  onClick?: (event: MouseEvent) => void;
  title?: string;
}
export interface ShellNavGroup { title?: string; items: ShellNavItem[] }

const counterEl = (n?: number) => (n ? h('span', { class: 'b24-counter' }, formatCount99(n)) : '');

function fillItem(el: HTMLElement, it: ShellNavItem, cls: string, label: string | null): void {
  el.className = cls;
  if (el instanceof HTMLAnchorElement) el.href = it.href ?? '#';
  if (it.href) el.dataset.href = it.href;
  if (it.active) { el.setAttribute('aria-current', 'page'); el.classList.add('is-active'); }
  if (it.title) el.title = it.title;
  const kids: Node[] = [];
  if (it.icon) kids.push(html(icon(it.icon)));
  kids.push(label ? h('span', { class: label }, it.label) : document.createTextNode(it.label));
  const c = counterEl(it.counter);
  if (c) kids.push(c);
  el.replaceChildren(...kids);
  // с href ссылка остаётся ссылкой (Ctrl+клик, средняя кнопка): preventDefault только без адреса
  if (it.onClick) el.addEventListener('click', (e) => { if (!it.href) e.preventDefault(); it.onClick!(e as MouseEvent); });
}

/** Пересобрать сайдбар (nav.b24-sidebar): логотип остаётся, группы и пункты — заново. Активный — по `active` или по текущему адресу. */
export function setSidebar(nav: HTMLElement | string, groups: ShellNavGroup[] | ShellNavItem[]): void {
  const el = typeof nav === 'string' ? document.querySelector<HTMLElement>(nav) : nav;
  if (!el) return;
  el.querySelectorAll(':scope > .b24-sidebar__group, :scope > .b24-sidebar__item').forEach((n) => n.remove());
  const list: ShellNavGroup[] = groups.length && 'items' in (groups[0] as ShellNavGroup) ? (groups as ShellNavGroup[]) : [{ items: groups as ShellNavItem[] }];
  for (const g of list) {
    const box = h('div', { class: 'b24-sidebar__group' });
    if (g.title) box.append(h('div', { class: 'b24-sidebar__group-title' }, g.title));
    for (const it of g.items) {
      const a = h(it.href !== undefined || !it.onClick ? 'a' : 'button', it.onClick && it.href === undefined ? { type: 'button' } : {});
      fillItem(a, it, 'b24-sidebar__item', 'b24-sidebar__label');
      box.append(a);
    }
    el.append(box);
  }
  if (!list.some((g) => g.items.some((i) => i.active))) setShellActive(location.href, { root: el });
}

/** Счётчик на пункте сайдбара или меню раздела по адресу (или тексту): 0 убирает. Для «Пропущенные: 3». */
export function setNavCounter(match: string, count: number, root: ParentNode = document): boolean {
  const target = toUrl(match);
  const items = Array.from(root.querySelectorAll<HTMLElement>('.b24-sidebar__item, .b24-topnav__item:not(.b24-topnav__more)'));
  const el = items.find((x) => (x.getAttribute('href') ?? x.dataset.href) === match)
    ?? items.find((x) => { const hr = x.getAttribute('href') ?? ''; const u = toUrl(hr); return !!(u && target && u.href === target.href); })
    ?? items.find((x) => (x.querySelector('.b24-sidebar__label')?.textContent ?? x.childNodes[0]?.textContent ?? '').trim() === match);
  if (!el) return false;
  el.querySelector(':scope > .b24-counter')?.remove();
  if (count > 0) el.append(h('span', { class: 'b24-counter' }, formatCount99(count)));
  return true;
}

/** Пересобрать меню раздела (.b24-topnav): пункты заново, «Ещё ▾» пересчитывается сама (initTopnavMore подключается при необходимости). */
export function setTopNav(nav: HTMLElement | string, items: ShellNavItem[], options: { more?: boolean } = {}): void {
  const el = typeof nav === 'string' ? document.querySelector<HTMLElement>(nav) : nav;
  if (!el) return;
  el.querySelectorAll(':scope > .b24-topnav__item:not(.b24-topnav__more)').forEach((n) => n.remove());
  const more = el.querySelector(':scope > .b24-topnav__more');
  for (const it of items) {
    const a = h(it.href !== undefined || !it.onClick ? 'a' : 'button', it.onClick && it.href === undefined ? { type: 'button' } : {});
    fillItem(a, it, 'b24-topnav__item', null);
    el.insertBefore(a, more);
  }
  if (!items.some((i) => i.active)) setShellActive(location.href, { root: el });
  if (options.more !== false) initTopnavMore(el);
}

/* ── Выезжающее меню оболочки на телефоне ───────────────────
 * Открывается классом .b24-shell.is-menu-open (бургер [data-b24-shell-toggle], «Ещё» нижней панели, <AppShell>).
 * Пока открыто (≤768px): подложка .b24-shell__backdrop на весь экран (тап — закрыть), Esc, свайп панели к краю,
 * клик по ссылке меню, прокрутка страницы заблокирована (прокручивается само меню). .b24-shell--drawer-right — панель справа.
 * Закрытие снимает класс и шлёт b24:shell-menu { open: false } (его слушает <AppShell>). */
const MENU_MEDIA = '(max-width: 768px)';
const openMenus = new Map<HTMLElement, () => void>();

export function closeShellMenu(shell: HTMLElement): void {
  if (!shell.classList.contains('is-menu-open')) return;
  shell.classList.remove('is-menu-open');
  shell.dispatchEvent(new CustomEvent('b24:shell-menu', { bubbles: true, detail: { open: false } }));
}

/** Как бургер [data-b24-shell-toggle]: на телефоне открыть/закрыть выезжающее меню, на широком экране свернуть/развернуть сайдбар. */
export function toggleShellMenu(shell: HTMLElement): void {
  if (!window.matchMedia(MENU_MEDIA).matches) { shell.classList.toggle('is-collapsed'); return; }
  if (shell.classList.contains('is-menu-open')) closeShellMenu(shell);
  else shell.classList.add('is-menu-open');
}

function attachMenuLayer(shell: HTMLElement): void {
  if (openMenus.has(shell)) return;
  const aside = shell.querySelector<HTMLElement>(':scope > .b24-shell__sidebar');
  if (!aside) return;
  const close = () => closeShellMenu(shell);
  const backdrop = h('div', { class: 'b24-shell__backdrop' });
  backdrop.addEventListener('click', close);
  shell.append(backdrop);
  const popLayer = pushLayer(close);
  const releaseScroll = lockScroll();
  // iOS: overflow:hidden у body жест не останавливает — глушим touchmove мимо панели; внутри панели своя прокрутка (overscroll-behavior: contain)
  const onTouch = (e: TouchEvent) => { if (!aside.contains(e.target as Node)) e.preventDefault(); };
  document.addEventListener('touchmove', onTouch, { passive: false });
  const onLink = (e: MouseEvent) => { if ((e.target as HTMLElement).closest('a[href]')) close(); };
  aside.addEventListener('click', onLink);
  // свайп к краю (палец): панель следует за пальцем, после 60px или быстрого жеста закрывается
  const right = shell.classList.contains('b24-shell--drawer-right');
  let id = -1; let sx = 0; let sy = 0; let dx = 0; let t0 = 0; let axis: 'x' | 'y' | null = null;
  const reset = () => { id = -1; axis = null; aside.style.transform = ''; aside.style.transition = ''; };
  const onDown = (e: PointerEvent) => { if (e.pointerType === 'mouse' || id !== -1) return; id = e.pointerId; sx = e.clientX; sy = e.clientY; dx = 0; t0 = e.timeStamp; axis = null; };
  const onMove = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    const mx = e.clientX - sx; const my = e.clientY - sy;
    if (!axis) { if (Math.abs(mx) < 6 && Math.abs(my) < 6) return; axis = Math.abs(mx) > Math.abs(my) ? 'x' : 'y'; }
    if (axis !== 'x') return;
    dx = right ? Math.max(0, mx) : Math.min(0, mx);
    aside.style.transition = 'none';
    aside.style.transform = `translateX(${dx}px)`;
  };
  const onUp = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    const out = Math.abs(dx); const fast = out > 24 && e.timeStamp - t0 < 300;
    reset();
    if (out > 60 || fast) close();
  };
  aside.addEventListener('pointerdown', onDown);
  aside.addEventListener('pointermove', onMove);
  aside.addEventListener('pointerup', onUp);
  aside.addEventListener('pointercancel', onUp);
  openMenus.set(shell, () => {
    backdrop.remove(); popLayer(); releaseScroll();
    document.removeEventListener('touchmove', onTouch);
    aside.removeEventListener('click', onLink);
    aside.removeEventListener('pointerdown', onDown); aside.removeEventListener('pointermove', onMove);
    aside.removeEventListener('pointerup', onUp); aside.removeEventListener('pointercancel', onUp);
    reset();
  });
}

function syncMenu(shell: HTMLElement): void {
  const open = shell.isConnected && shell.classList.contains('is-menu-open') && window.matchMedia(MENU_MEDIA).matches;
  const was = openMenus.has(shell);
  if (open) attachMenuLayer(shell);
  else { openMenus.get(shell)?.(); openMenus.delete(shell); }
  // открылось (любым способом — классом, бургером, «Ещё») — сообщить слушателям (нижняя панель подсвечивает свой пункт)
  if (open && !was) shell.dispatchEvent(new CustomEvent('b24:shell-menu', { bubbles: true, detail: { open: true } }));
}

let menuWatched = false;
/** Следить за .b24-shell.is-menu-open на странице (init() и <AppShell> вызывают сами; повторный вызов ничего не делает). */
export function watchShellMenu(): void {
  if (menuWatched || typeof document === 'undefined') return;
  menuWatched = true;
  const all = () => document.querySelectorAll<HTMLElement>('.b24-shell').forEach(syncMenu);
  const mo = new MutationObserver((records) => {
    for (const r of records) {
      const el = r.target as HTMLElement;
      if (r.type === 'attributes' && el.classList?.contains('b24-shell')) syncMenu(el);
      else if (r.type === 'childList') { openMenus.forEach((_, shell) => { if (!shell.isConnected) syncMenu(shell); }); }
    }
  });
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'], subtree: true, childList: true });
  const mq = window.matchMedia(MENU_MEDIA);
  mq.addEventListener('change', all);
  all();
}
