import { createPortal } from 'react-dom';
import { createContext, isValidElement, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Counter } from './Display';
import { Icon } from './Icon';
import type { IconName } from '../icons';
import { cx } from './utils';
import { setTheme, setAirPreset, type AirPreset, type Theme } from '../js/theme';
import { Vendor } from './Vendor';
import type { VendorOptions } from '../js/vendor';
import { t } from '../js/i18n';
import { watchShellMenu } from '../js/shell';
import { warnLayout } from '../js/page-header';
import { createCounterPanel, type CounterPanelHandle, type CounterPanelOptions } from '../js/counter-panel';
import { initTopnavMore } from '../js/topnav-more';
import { watchShellScroll } from '../js/grid-core';
import { Button, SplitButton } from './Button';
import type { MenuEntry } from './Overlay';
import { Tabs, type TabItem } from './Tabs';

/** Корень приложения: подключает базовые стили и тему. */
export function B24Provider({ theme = 'light', air = 'blue', children }: { theme?: Theme; air?: AirPreset; children: ReactNode }) {
  useEffect(() => { setTheme(theme); }, [theme]);
  useEffect(() => { setAirPreset(air); }, [air]);
  useEffect(() => {
    document.body.classList.add('b24-root');
    return () => document.body.classList.remove('b24-root');
  }, []);
  return <>{children}</>;
}

/** Приложение внутри фрейма портала. */
export function App({ air, white, flush, maxWidth, children, className }: { air?: boolean; white?: boolean; flush?: boolean; maxWidth?: number; children: ReactNode; className?: string }) {
  return (
    <div className={cx('b24-app', air && 'b24-app--air', white && 'b24-app--white', flush && 'b24-app--flush', className)}>
      <div className="b24-page" style={maxWidth ? ({ '--b24-page-max': `${maxWidth}px` } as CSSProperties) : undefined}>{children}</div>
    </div>
  );
}

/* ── Шапка раздела (правило кита, dist/AGENTS.md) ─────────
 * меню раздела → «Заголовок · Создать · селекторы · фильтр … tools» → «вид · счётчики … extra».
 * Порядок задают слоты; основную кнопку справа поставить нельзя.
 */
export interface PageHeaderCreateProps {
  /** по умолчанию «Создать» */
  label?: ReactNode;
  onClick?: () => void;
  /** пункты у шеврона: «Создать ▾» */
  menu?: MenuEntry[];
}
export interface PageHeaderCounterProps {
  label: ReactNode;
  count: number;
  tone?: 'danger' | 'success' | 'warning' | 'gray';
  onClick?: () => void;
}
export interface PageHeaderProps {
  /** меню раздела: страницы приложения (как «Сделки · Товары · Клиенты» в CRM) */
  menu?: NavItemProps[];
  title: ReactNode;
  /** основная кнопка сразу после заголовка; ReactNode — своя */
  create?: PageHeaderCreateProps | ReactNode;
  /** селекторы между «Создать» и фильтром (воронка, роли, период) */
  selectors?: ReactNode;
  /** обычно <Filter glass … /> */
  filter?: ReactNode;
  /** справа в первой строке: только кнопки-иконки */
  tools?: ReactNode;
  /** переключатель вида (Канбан · Список · Календарь) */
  views?: { items: TabItem[]; value: string; onChange: (id: string) => void };
  counters?: PageHeaderCounterProps[];
  /** панель счётчиков одной плашкой вместо отдельных кнопок */
  counterPanel?: CounterPanelProps;
  /** справа во второй строке: второстепенные кнопки и «•••» */
  extra?: ReactNode;
  /** служебный угол справа вверху (сведения о портале); блок разработчика — последним */
  aside?: ReactNode;
  vendor?: VendorOptions;
  /** на светлом фоне без Air-подложки */
  light?: boolean;
}
const isCreateProps = (v: unknown): v is PageHeaderCreateProps => !!v && typeof v === 'object' && !isValidElement(v);

/** AppShell отдаёт меню раздела PageHeader слот в своей шапке: при прокрутке меню «прилипает» в полосу шапки */
interface ShellDock { slot: HTMLElement | null; docked: boolean }
const ShellDockContext = createContext<ShellDock | null>(null);

function MenuItems({ menu }: { menu: NavItemProps[] }) {
  return (
    <>
      {menu.map((it, i) => (!it.href && it.onClick ? (
        // вкладка на этой же странице — кнопка
        <button key={i} type="button" className="b24-topnav__item" aria-current={it.active ? 'page' : undefined} onClick={it.onClick}>
          {it.label}
          {it.counter ? <Counter value={it.counter} /> : null}
        </button>
      ) : (
        <a
          key={i}
          className="b24-topnav__item"
          href={it.href ?? '#'}
          aria-current={it.active ? 'page' : undefined}
          onClick={it.onClick ? (e) => { e.preventDefault(); it.onClick!(); } : undefined}
        >
          {it.label}
          {it.counter ? <Counter value={it.counter} /> : null}
        </a>
      )))}
    </>
  );
}

/** Копия меню раздела в шапке оболочки (портал в слот AppShell) */
function DockedMenu({ menu, slot }: { menu: NavItemProps[]; slot: HTMLElement }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => (ref.current ? initTopnavMore(ref.current) : undefined), []);
  return createPortal(
    <nav ref={ref} className="b24-topnav b24-shell__dock-menu" aria-label={t('Разделы')}><MenuItems menu={menu} /></nav>,
    slot,
  );
}

export function PageHeader({ menu, title, create, selectors, filter, tools, views, counters, counterPanel, extra, aside, vendor, light }: PageHeaderProps) {
  const ref = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLElement>(null);
  useEffect(() => { if (ref.current) warnLayout(ref.current); });
  // пункты меню раздела, что не помещаются, — в «Ещё ▾»
  const hasMenu = !!menu?.length;
  const dock = useContext(ShellDockContext);
  useEffect(() => (hasMenu && menuRef.current ? initTopnavMore(menuRef.current) : undefined), [hasMenu]);
  const corner = (aside || vendor) && (
    <div className="b24-page-header__aside">{aside}{vendor && <Vendor onDark={!light} {...vendor} />}</div>
  );
  return (
    <header ref={ref} className={cx('b24-page-header', light && 'b24-page-header--light')}>
      {menu?.length ? (
        <div className="b24-page-header__nav">
          <nav ref={menuRef} className={cx('b24-topnav b24-page-header__menu', dock?.docked && 'is-docked')} aria-label={t('Разделы')} inert={dock?.docked || undefined}>
            <MenuItems menu={menu} />
          </nav>
          {dock?.docked && dock.slot ? <DockedMenu menu={menu} slot={dock.slot} /> : null}
          {corner}
        </div>
      ) : null}
      <div className="b24-page-header__main">
        <h1 className="b24-page-header__title">{title}</h1>
        {create ? (
          <div className="b24-page-header__create">
            {isCreateProps(create)
              ? (create.menu?.length
                ? <SplitButton variant="success" icon="plus" menu={create.menu} onClick={create.onClick}>{create.label ?? t('Создать')}</SplitButton>
                : <Button variant="success" icon="plus" onClick={create.onClick}>{create.label ?? t('Создать')}</Button>)
              : create}
          </div>
        ) : null}
        {selectors ? <div className="b24-page-header__selectors">{selectors}</div> : null}
        {filter ? <div className="b24-page-header__filter">{filter}</div> : null}
        {tools ? <div className="b24-page-header__tools">{tools}</div> : null}
        {!menu?.length && corner}
      </div>
      {views || counters?.length || counterPanel || extra ? (
        <div className="b24-page-header__sub">
          {views ? <div className="b24-page-header__views"><Tabs variant={light ? 'pills' : 'glass'} aria-label={t('Вид')} {...views} /></div> : null}
          {counters?.length ? (
            <div className="b24-page-header__counters">
              {counters.map((c, i) => (
                <button key={i} type="button" className={cx('b24-btn b24-btn--sm', light ? 'b24-btn--secondary' : 'b24-btn--glass')} onClick={c.onClick}>
                  <span className={cx('b24-counter', c.tone && `b24-counter--${c.tone}`, !c.count && !c.tone && 'b24-counter--gray')}>{c.count}</span>
                  <span>{c.label}</span>
                </button>
              ))}
            </div>
          ) : null}
          {counterPanel ? <div className="b24-page-header__counters"><CounterPanel light={light} {...counterPanel} /></div> : null}
          {extra ? <div className="b24-page-header__extra">{extra}</div> : null}
        </div>
      ) : null}
    </header>
  );
}

export interface ToolbarProps {
  title: ReactNode;
  /** кнопки слева от поиска (например, «Создать») */
  actions?: ReactNode;
  search?: ReactNode;
  /** только служебное (кнопки-иконки, второстепенное); «Создать» и фильтр сюда не ставить */
  right?: ReactNode;
  /** вторая строка: вкладки-вью, быстрые фильтры */
  bottom?: ReactNode;
  glass?: boolean;
  /** блок разработчика — всегда последним справа (правило кита) */
  vendor?: VendorOptions;
}
/** @deprecated для шапки раздела используйте <PageHeader>: в нём основную кнопку нельзя поставить справа */
export function Toolbar({ title, actions, search, right, bottom, glass, vendor }: ToolbarProps) {
  return (
    <div className={cx('b24-toolbar', glass && 'b24-toolbar--glass')}>
      <div className="b24-toolbar__row">
        <h1 className="b24-toolbar__title">{title}</h1>
        {actions}
        {search && <div className="b24-toolbar__search">{search}</div>}
        {(right || vendor) && <div className="b24-toolbar__right">{right}{vendor && <Vendor {...vendor} />}</div>}
      </div>
      {bottom && <div className="b24-toolbar__row">{bottom}</div>}
    </div>
  );
}

/* ── Shell (самостоятельное приложение) ──────────────── */
/** AppShell передаёт <Sidebar> кнопку-бургер: она встаёт в строку логотипа, в шапке — только на мобильном */
const ShellToggleContext = createContext<(() => void) | null>(null);

export interface ShellProps {
  sidebar: ReactNode;
  header?: ReactNode;
  children: ReactNode;
  collapsed?: boolean;
  onCollapsedChange?: (v: boolean) => void;
  /** блок разработчика — всегда последним справа в шапке (правило кита) */
  vendor?: VendorOptions;
  /** страница без оболочки: сайдбар и шапка скрыты, контент на всю ширину (во фрейме, во время звонка) */
  embed?: boolean;
  /** заголовок в шапке: после бургера, до меню; одна строка с многоточием */
  title?: ReactNode;
  /** размер заголовка: lg — крупный, как у заголовка раздела (по умолчанию средний) */
  titleSize?: 'md' | 'lg';
  /** поле поиска в шапке (обычно <Filter glass /> или <Input glass />), рядом с заголовком */
  search?: ReactNode;
  /** поиск сворачивается в лупу и раскрывается поверх шапки: true — всегда, 'mobile' — только на узком экране */
  searchCollapsible?: boolean | 'mobile';
  /** при прокрутке меню раздела из <PageHeader menu> прилипает в полосу шапки (после заголовка), а поле поиска сворачивается в лупу;
   *  вверху страницы всё на своих местах. По умолчанию включено; false — выключить */
  dockMenuOnScroll?: boolean;
  /** с какого края выезжает меню на телефоне (по умолчанию слева; 'right' — справа, рядом с «Ещё» нижней панели) */
  drawer?: 'left' | 'right';
  /** стеклянная шапка (.b24-shell--header-glass): полупрозрачная заливка и размытие — главное меню отделено от шапки раздела под ним.
   *  Не задано — само на обоях setAirWallpaper; true — на любом фоне; false — прозрачная даже на обоях (.b24-shell--header-plain),
   *  когда под шапкой сразу белый каркас (чаты) */
  headerGlass?: boolean;
}
export function AppShell({ sidebar, header, children, collapsed: collapsedProp, onCollapsedChange, vendor, embed, title, titleSize, search, searchCollapsible, dockMenuOnScroll = true, drawer, headerGlass }: ShellProps) {
  const [inner, setInner] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [docked, setDocked] = useState(false);
  // плотная шапка при прокрутке (html.b24-scrolled) — и без init()
  useEffect(() => { if (!embed) watchShellScroll(); }, [embed]);
  const headerRef = useRef<HTMLElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!dockMenuOnScroll || embed) { setDocked(false); return; }
    let raf = 0;
    const calc = () => {
      raf = 0;
      const nav = mainRef.current?.querySelector<HTMLElement>('.b24-page-header__menu');
      const head = headerRef.current;
      const r = nav?.getBoundingClientRect();
      // меню в потоке ушло под шапку: у скрытого меню высота нулевая — его не считаем
      setDocked(!!nav && !!head && !!r && r.height > 0 && r.bottom <= head.getBoundingClientRect().bottom + 1);
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(calc); };
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    const mo = new MutationObserver(schedule);
    if (mainRef.current) mo.observe(mainRef.current, { childList: true, subtree: true });
    calc();
    return () => { if (raf) cancelAnimationFrame(raf); window.removeEventListener('scroll', schedule); window.removeEventListener('resize', schedule); mo.disconnect(); };
  }, [dockMenuOnScroll, embed]);
  useEffect(() => { if (!docked && !searchCollapsible) setSearchOpen(false); }, [docked, searchCollapsible]);
  const collapsible = searchCollapsible === true || docked;
  // число активных фильтров из <Filter> в поле поиска: показывается счётчиком на лупе, когда поле свёрнуто
  const [filterCount, setFilterCount] = useState(0);
  useEffect(() => {
    const field = searchRef.current?.querySelector<HTMLElement>('.b24-shell__search-field');
    if (!field) { setFilterCount(0); return; }
    const read = () => setFilterCount(parseInt(field.querySelector<HTMLElement>('[data-b24-filter-count]')?.dataset.b24FilterCount ?? '0', 10) || 0);
    const mo = new MutationObserver(read);
    mo.observe(field, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-b24-filter-count'] });
    read();
    return () => mo.disconnect();
  }, [search != null]);
  const searchRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!searchOpen) return;
    const onDown = (e: Event) => { const el = e.target as HTMLElement; if (!searchRef.current?.contains(el) && !el.closest('.b24-popup, .b24-datepicker-popup, .b24-overlay')) setSearchOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setSearchOpen(false); };
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey);
    searchRef.current?.querySelector<HTMLElement>('input, textarea')?.focus();
    return () => { document.removeEventListener('pointerdown', onDown, true); document.removeEventListener('keydown', onKey); };
  }, [searchOpen]);
  const [menuOpen, setMenuOpen] = useState(false);
  // подложка, Esc, свайп и блокировка прокрутки открытого меню на телефоне — общий наблюдатель кита; закрытие им приходит событием
  const shellRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    watchShellMenu();
    const el = shellRef.current;
    const onMenu = (e: Event) => setMenuOpen(!!(e as CustomEvent<{ open: boolean }>).detail.open);
    el?.addEventListener('b24:shell-menu', onMenu);
    return () => el?.removeEventListener('b24:shell-menu', onMenu);
  }, []);
  const collapsed = collapsedProp ?? inner;
  const toggle = () => {
    if (matchMedia('(max-width: 768px)').matches) setMenuOpen((v) => !v);
    else if (onCollapsedChange) onCollapsedChange(!collapsed);
    else setInner(!collapsed);
  };
  return (
    <div ref={shellRef} className={cx('b24-shell b24-root', collapsed && 'is-collapsed', menuOpen && 'is-menu-open', embed && 'is-embed', drawer === 'right' && 'b24-shell--drawer-right', headerGlass && 'b24-shell--header-glass', headerGlass === false && 'b24-shell--header-plain')}>
      <aside className="b24-shell__sidebar" onClick={(e) => { if ((e.target as HTMLElement).closest('a')) setMenuOpen(false); }}>
        <ShellToggleContext.Provider value={toggle}>{sidebar}</ShellToggleContext.Provider>
      </aside>
      <header ref={headerRef} className="b24-shell__header">
        <button type="button" className="b24-btn b24-btn--plain b24-btn--icon b24-shell__toggle" style={{ color: '#fff' }} aria-label={t('Меню')} onClick={toggle}>
          <Icon name="menu" />
        </button>
        {title != null && <h1 className={cx('b24-shell__title', titleSize === 'lg' && 'b24-shell__title--lg')}>{title}</h1>}
        <div ref={setSlot} className="b24-shell__dock" />
        {search != null && (
          <div ref={searchRef} className={cx('b24-shell__search', collapsible && 'b24-shell__search--collapsible', docked && searchCollapsible !== true && 'b24-shell__search--docked', searchCollapsible === 'mobile' && !collapsible && 'b24-shell__search--collapsible-mobile', searchOpen && 'is-open')}>
            {(!!searchCollapsible || docked) && (
              <button type="button" className="b24-btn b24-btn--glass b24-btn--icon b24-shell__search-toggle" aria-label={t('Поиск')} aria-expanded={searchOpen} onClick={() => setSearchOpen((v) => !v)}>
                <Icon name={searchOpen ? 'close' : 'search'} />
                {!searchOpen && filterCount > 0 && <span className="b24-counter b24-shell__search-count" aria-label={t('Активных фильтров: {n}', { n: filterCount })}>{filterCount}</span>}
              </button>
            )}
            <div className="b24-shell__search-field">{search}</div>
          </div>
        )}
        {header}
        {vendor && <Vendor {...vendor} />}
      </header>
      <ShellDockContext.Provider value={{ slot, docked }}>
        <main ref={mainRef} className="b24-shell__main">{children}</main>
      </ShellDockContext.Provider>
    </div>
  );
}

export function Sidebar({ brand, brandMark = '24', brandHref, children }: { brand?: ReactNode; brandMark?: ReactNode; /** логотип — ссылка (рядом с бургером, не вокруг него) */ brandHref?: string; children: ReactNode }) {
  const toggle = useContext(ShellToggleContext);
  return (
    <nav className="b24-sidebar" aria-label={t('Главное меню')}>
      {(brand || toggle) && (
        <div className="b24-sidebar__brand">
          {toggle && (
            <button type="button" className="b24-sidebar__toggle" aria-label={t('Меню')} onClick={(e) => { e.stopPropagation(); toggle(); }}>
              <Icon name="menu" />
            </button>
          )}
          {brand && brandHref && (
            <a className="b24-sidebar__brand-link" href={brandHref}>
              <span className="b24-sidebar__brand-mark">{brandMark}</span>
              <span className="b24-sidebar__brand-text">{brand}</span>
            </a>
          )}
          {brand && !brandHref && <span className="b24-sidebar__brand-mark">{brandMark}</span>}
          {brand && !brandHref && <span className="b24-sidebar__brand-text">{brand}</span>}
        </div>
      )}
      {children}
    </nav>
  );
}

export function SidebarGroup({ title, children }: { title?: ReactNode; children: ReactNode }) {
  return <div className="b24-sidebar__group">{title && <div className="b24-sidebar__group-title">{title}</div>}{children}</div>;
}

export interface NavItemProps {
  label: ReactNode;
  icon?: IconName;
  href?: string;
  active?: boolean;
  counter?: number;
  onClick?: () => void;
}
export function SidebarItem({ label, icon, href = '#', active, counter, onClick }: NavItemProps) {
  return (
    <a
      className="b24-sidebar__item"
      href={href}
      aria-current={active ? 'page' : undefined}
      title={typeof label === 'string' ? label : undefined}
      onClick={onClick ? (e) => { e.preventDefault(); onClick(); } : undefined}
    >
      {icon && <Icon name={icon} />}
      <span className="b24-sidebar__label">{label}</span>
      {counter ? <Counter value={counter} /> : null}
    </a>
  );
}

/** Меню раздела; more — не поместившиеся пункты в «Ещё ▾» (по умолчанию) */
export function TopNav({ items, more = true }: { items: NavItemProps[]; more?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => (more && ref.current ? initTopnavMore(ref.current) : undefined), [more]);
  return (
    <nav ref={ref} className="b24-topnav">
      {items.map((it, i) => (
        <a
          key={i}
          className="b24-topnav__item"
          href={it.href ?? '#'}
          aria-current={it.active ? 'page' : undefined}
          onClick={it.onClick ? (e) => { e.preventDefault(); it.onClick!(); } : undefined}
        >
          {it.label}
          {it.counter ? <Counter value={it.counter} /> : null}
        </a>
      ))}
    </nav>
  );
}

/* ── Панель счётчиков ── */
export interface CounterPanelProps extends Omit<CounterPanelOptions, 'onClick'> {
  onClick?: (id: string) => void;
}
export function CounterPanel(props: CounterPanelProps) {
  const host = useRef<HTMLDivElement>(null);
  const handle = useRef<CounterPanelHandle | null>(null);
  const onClick = useRef(props.onClick);
  onClick.current = props.onClick;
  // пересоздаём при смене состава счётчиков; одни числа обновляет setCounts
  const shape = props.items.map((i) => `${i.id}|${i.label}|${i.color ?? ''}|${i.disabled ? 1 : 0}`).join(';') + `|${props.maxVisible ?? ''}|${props.light ? 1 : 0}`;
  useEffect(() => {
    if (!host.current) return;
    handle.current = createCounterPanel(host.current, { ...props, onClick: (id) => onClick.current?.(id) });
    return () => { handle.current?.destroy(); handle.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shape]);
  const counts = props.items.map((i) => `${i.id}:${i.count}`).join(';');
  useEffect(() => { handle.current?.setCounts(Object.fromEntries(props.items.map((i) => [i.id, i.count]))); }, [counts]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { handle.current?.setActive(props.active ?? null); }, [props.active]);
  return <div ref={host} style={{ display: 'contents' }} />;
}
