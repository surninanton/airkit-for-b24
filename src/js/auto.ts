import { dropdown } from './dropdown';
import { initTabs } from './tabs';
import { initTabBar } from './tabbar';
import { initEntityOpen } from './entity';
import { enableBlockReorder } from './block-reorder';
import { initSortableTable } from './table';
import { datepicker } from './calendar';
import { parseDate, startOfDay } from './date';
import { enableKanbanDnd, paintKanbanColumns } from './kanban';
import { createFilter, readJsonConfig, type FilterOptions } from './filter';
import { enhanceSelect } from './combobox';
import { createTagSelector, type TagSelectorOptions } from './tag-selector';
import { createUploader } from './uploader';
import { createEntityEditor, type EntityEditorOptions } from './editor';
import { initComposer, initTimelinePin } from './timeline';
import { initStages } from './stages';
import { timepicker } from './timepicker';
import { multiValue, type MultiValueOptions } from './multi-value';
import { createVendor, type VendorOptions } from './vendor';
import { initGrid, type GridOptions } from './grid';
import { createChart, sparkline, type ChartOptions } from './chart';
import { initSettings, initWizard } from './screens';
import { initRepeater } from './repeater';
import { initEmbed, initShellSearch, toggleShellMenu, watchShellMenu } from './shell';
import { initCheckGroup, initColors, initRange, initSecret } from './controls';
import { initPasswordField } from './passwords';
import { copyText } from './logs';
import { initAnchorNav, initCookieNotice, initGallery, initSiteHeader, initThemeSwitch, initToc, initTopnav, initVideo } from './site';
import { t } from './i18n';
import { warnLayout } from './page-header';
import { createRating, getRating } from './rating';
import { setAutoInit, setAutoDestroy } from './dom';
import { initTopnavMore } from './topnav-more';
import { initChatLayout } from './chat-layout';
import { enableStickyHead, watchShellScroll } from './grid-core';
import { installTouchGuard, hasTouch } from './touch';

/**
 * Декларативная инициализация по data-атрибутам (удобно для PHP/Jinja-шаблонов):
 *   data-b24-dropdown="#menu-id"   — кнопка открывает .b24-popup
 *   data-b24-tabs                  — контейнер вкладок
 *   data-b24-sortable              — сортировка таблицы
 *   data-b24-dismiss               — кнопка закрытия ближайшего .b24-alert / [data-b24-dismissible]
 *   data-b24-shell-toggle          — свернуть сайдбар / открыть меню на мобильном;
 *                                    бургер в строке логотипа: <button class="b24-sidebar__toggle" data-b24-shell-toggle>
 *   input[data-b24-datepicker]     — календарь; ="range" — диапазон в одном поле,
 *                                    data-b24-to="#id" — второе поле диапазона, data-min / data-max (дата или today), data-time
 *   [data-b24-kanban]              — drag & drop; событие b24:kanban-move (preventDefault → откат)
 *   [data-b24-filter]              — фильтр; конфиг FilterOptions в <script type="application/json"> внутри
 *                                    или data-b24-filter="#config-id"; событие b24:filter-apply
 *   select.b24-select              — всегда поле кита с поиском и тегами (data-search="false" — без поиска, data-typeahead="false" — поиск
 *                                    внутри списка, data-b24-native — оставить системный список); select[data-b24-combobox] — то же вне класса
 *   [data-b24-entity-selector]     — поле с тегами + диалог; JSON-конфиг TagSelectorOptions внутри
 *   [data-b24-uploader]            — загрузчик; data-name, data-url, data-accept, data-max-size (МБ), data-single, data-view="grid"
 *   [data-b24-editor]              — карточка с полями; JSON-конфиг EntityEditorOptions (без onSave), событие b24:editor-save
 *   [data-b24-composer]            — композер таймлайна; событие b24:composer-submit
 *   input[data-b24-timepicker]     — выбор времени HH:MM; data-step (1/5/10/15/30), data-min, data-max, data-strict="false"
 *   [data-b24-multi]               — несколько значений тегами; data-type="time|select", data-name, data-max (кол-во),
 *                                    data-step, data-min-time / data-max-time (HH:MM),
 *                                    data-values="09:00,14:30", data-unique="false", data-sort="false";
 *                                    варианты select — <option> внутри или JSON-конфиг; событие b24:multi-change
 *   [data-b24-vendor]              — блок разработчика (правило кита); JSON-конфиг VendorOptions внутри;
 *                                    data-counter — непрочитанные обращения; потом getVendor(el).setCounter(n) или событие b24:vendor-counter
 *   [data-b24-gallery]             — галерея скриншотов: a.b24-gallery__item → лайтбокс (←/→, Esc)
 *   .b24-topnav[data-b24-topnav]   — верхнее меню сайта: на ≤768px пункты прячутся в «☰»
 *   .b24-chat[data-b24-chat]       — каркас чата: «назад» на телефоне ([data-b24-chat-back]), карточка ([data-b24-chat-aside])
 *   .b24-page-header__menu, .b24-topnav[data-b24-more] — меню раздела: не поместившиеся пункты в «Ещё ▾»
 *   .b24-site-header[data-b24-site-header] — липкая шапка сайта: бургер на ≤960px, группы меню (details)
 *   .b24-anchor-nav[data-b24-anchor-nav]   — якорное меню: подсветка текущей секции
 *   a.b24-video[data-b24-video]    — видео: по клику плеер на месте постера (data-embed — iframe)
 *   .b24-toc[data-b24-toc]         — оглавление статьи: подсветка раздела; пустой <ol> + data-source — собрать из h2/h3
 *   [data-b24-cookie]              — уведомление о cookie (показывается, пока не принято)
 *   [data-b24-theme-switch]        — переключатель светлой/тёмной темы (запоминается)
 *   [data-b24-rating]              — оценка звёздами: data-name (скрытое поле), data-value, data-max, data-readonly,
 *                                    data-disabled, data-size="sm|lg", data-clearable="false"; событие b24:rating-change { value }
 *   table[data-b24-grid][data-row-open] — открыть запись кликом по строке (или tr[data-href]); событие b24:row-open
 *   .b24-table__expander[aria-controls] — раскрыть строку .b24-table__details (событие b24:row-expand)
 *   .b24-check-group[data-b24-check-group] — «Выбрано N из M», ссылки [data-b24-check-group-all/none]
 *   input.b24-range[data-b24-range], .b24-range-pair[data-b24-range] — закраска дорожки и значение рядом
 *   .b24-colors[data-b24-colors]   — палитра со своим цветом (input[type=color])
 *   .b24-secret[data-b24-secret]   — поле секрета с «глазом»; data-saved — значение уже сохранено
 *   input[data-b24-password]       — поле пароля: «глаз», data-generate (data-length, data-symbols="false"), стойкость (data-strength="false")
 *   [data-b24-repeater]            — повторяющиеся строки серверной формы: <template> строки, [data-b24-repeater-add],
 *                                    [data-b24-repeater-remove]; имена rows[0][key] перенумеровываются; data-max
 *   select[data-b24-combobox][data-creatable][data-counter] — свободный ввод и счётчик «N из M»
 *   [data-b24-chart]               — график: JSON-конфиг ChartOptions внутри или data-b24-chart="#id"
 *   [data-b24-sparkline="3,5,4,8"] — спарклайн (data-color — свой цвет)
 *   .b24-settings[data-b24-settings] — страница настроек: подсветка раздела, панель сохранения, событие b24:settings-save
 *   .b24-wizard[data-b24-wizard]   — мастер по шагам: проверка полей, события b24:wizard-next / b24:wizard-finish
 *   .b24-table-wrap > table.b24-table — шапка липнет под шапку оболочки при прокрутке страницы (data-sticky-head="false" — выключить)
 *   table[data-b24-grid="ключ"]    — грид: ширина/порядок/видимость столбцов th[data-key] (сохраняются), меню ☰ строк,
 *                                    групповые действия; JSON-конфиг GridOptions в <script> внутри .b24-table-wrap
 *                                    или data-b24-grid-config="#id"; data-resizable / data-reorderable / data-settings="false"
 * В конце init() проверяет компоновку шапки (checkLayout): основная кнопка или фильтр справа — console.warn.
 * Повторный вызов безопасен.
 */
/* Реестр того, что создала авто-инициализация: handle с destroy() или функция-отписка.
 * getAuto(el) — достать handle (например, setState у [data-b24-filter]); destroyAuto(root) — снять всё внутри
 * (modal/openSidePanel делают это сами при закрытии, если содержимое инициализировалось автоматически). */
type AutoHandle = { destroy(): void } | (() => void);
const autoRegistry = new WeakMap<Element, AutoHandle>();
const keep = <T>(el: Element, handle: T): T => {
  if (typeof handle === 'function' || (handle && typeof (handle as { destroy?: unknown }).destroy === 'function')) autoRegistry.set(el, handle as unknown as AutoHandle);
  return handle;
};
export function getAuto<T = unknown>(el: Element | null | undefined): T | undefined {
  return el ? (autoRegistry.get(el) as T | undefined) : undefined;
}
export function destroyAuto(root: ParentNode): void {
  const els = Array.from(root.querySelectorAll<HTMLElement>('[data-b24-ready], [data-b24-grid-ready], [data-b24-reorder-ready]'));
  if (root instanceof HTMLElement && (root.dataset.b24Ready || root.dataset.b24GridReady || root.dataset.b24ReorderReady)) els.unshift(root);
  for (const el of els) {
    const h = autoRegistry.get(el);
    if (!h) continue;
    autoRegistry.delete(el);
    try { if (typeof h === 'function') h(); else h.destroy(); } catch (err) { console.error('[airkit-for-b24] destroyAuto:', err); }
    delete el.dataset.b24Ready; delete el.dataset.b24GridReady; delete el.dataset.b24ReorderReady;
  }
}

const SELECT_SEL = 'select[data-b24-combobox], select.b24-select:not([data-b24-native]):not(.b24-combobox__native)';
/** Все select.b24-select — поле кита (data-b24-native — оставить системный список) */
function initSelects(root: ParentNode): void {
  const list: HTMLSelectElement[] = root instanceof HTMLSelectElement && root.matches(SELECT_SEL) ? [root] : [];
  list.push(...root.querySelectorAll<HTMLSelectElement>(SELECT_SEL));
  for (const select of list) {
    if (select.dataset.b24Ready) continue;
    select.dataset.b24Ready = '1';
    keep(select, enhanceSelect(select));
  }
}
/** select, добавленные на страницу после init() (innerHTML, шаблоны, свой JS), тоже становятся полем кита — после того, как скрипт страницы их заполнит */
let selectWatcher: MutationObserver | null = null;
function watchSelects(): void {
  if (selectWatcher || typeof MutationObserver === 'undefined' || !document.body) return;
  const pending = new Set<Element>();
  let queued = false;
  selectWatcher = new MutationObserver((muts) => {
    for (const m of muts) for (const n of Array.from(m.addedNodes)) if (n.nodeType === 1) pending.add(n as Element);
    if (queued || !pending.size) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      const nodes = Array.from(pending);
      pending.clear();
      for (const n of nodes) if (n.isConnected) initSelects(n);
    });
  });
  selectWatcher.observe(document.body, { childList: true, subtree: true });
}

export function init(root: ParentNode = document): void {
  if (root === document) { watchShellScroll(); watchShellMenu(); }
  if (root === document) initEmbed();     // ?embed=1, window.name='b24-embed' или <html data-b24-embed>: страница без оболочки
  // сенсорный экран: прокрутка пальцем и остановка инерции не нажимают кнопки и строки (<html data-b24-touch-guard="off"> — выключить)
  if (root === document && hasTouch() && document.documentElement.dataset.b24TouchGuard !== 'off') installTouchGuard();
  root.querySelectorAll<HTMLElement>('[data-b24-dropdown]').forEach((trigger) => {
    if (trigger.dataset.b24Ready) return;
    const popup = document.querySelector<HTMLElement>(trigger.dataset.b24Dropdown!);
    if (!popup) return;
    trigger.dataset.b24Ready = '1';
    keep(trigger, dropdown(trigger, popup, {
      placement: (trigger.dataset.b24Placement as 'bottom-start') ?? 'bottom-start',
    }));
  });
  root.querySelectorAll<HTMLElement>('.b24-shell__search--collapsible, .b24-shell__search--collapsible-mobile').forEach((el) => initShellSearch(el));
  root.querySelectorAll<HTMLElement>('[data-b24-tabs]').forEach((el) => initTabs(el));
  root.querySelectorAll<HTMLElement>('.b24-tabbar').forEach((el) => { if (!el.dataset.b24Ready) keep(el, initTabBar(el)); });
  root.querySelectorAll<HTMLElement>('.b24-timeline').forEach((el) => initTimelinePin(el));
  initEntityOpen();
  initStages(root);
  root.querySelectorAll<HTMLElement>('.b24-stages').forEach((el) => {
    const cur = el.querySelector<HTMLElement>('.is-current');
    if (cur && el.scrollWidth > el.clientWidth) el.scrollLeft = cur.offsetLeft - (el.clientWidth - cur.offsetWidth) / 2;
  });
  root.querySelectorAll<HTMLTableElement>('table[data-b24-sortable]').forEach(initSortableTable);

  root.querySelectorAll<HTMLInputElement>('input[data-b24-datepicker]').forEach((input) => {
    if (input.dataset.b24Ready) return;
    input.dataset.b24Ready = '1';
    const d = input.dataset;
    keep(input, datepicker(input, {
      mode: d.b24Datepicker === 'range' || d.b24To ? 'range' : 'single',
      inputTo: d.b24To ? document.querySelector<HTMLInputElement>(d.b24To) ?? undefined : undefined,
      min: dateAttr(d.min),
      max: dateAttr(d.max),
      withTime: d.time !== undefined,
    }));
  });

  root.querySelectorAll<HTMLElement>('[data-b24-kanban]').forEach((board) => {
    paintKanbanColumns(board);
    if (board.dataset.b24Ready) return;
    board.dataset.b24Ready = '1';
    keep(board, enableKanbanDnd(board));
  });

  // блоки карточки сущности и любого контейнера [data-b24-reorder] переставляются Ctrl + перетаскивание
  root.querySelectorAll<HTMLElement>('.b24-entity__main, [data-b24-reorder]').forEach((el) => {
    if (el.dataset.b24Reorder === 'off' || el.dataset.b24ReorderReady) return;
    el.dataset.b24ReorderReady = '1';
    keep(el, enableBlockReorder(el, { key: el.dataset.b24Reorder && el.dataset.b24Reorder !== '' && el.dataset.b24Reorder !== 'on' ? el.dataset.b24Reorder : null }));
  });

  root.querySelectorAll<HTMLElement>('[data-b24-filter]').forEach((el) => {
    if (el.dataset.b24Ready) return;
    const config = readJsonConfig<FilterOptions>(el);
    if (!config) return;
    el.dataset.b24Ready = '1';
    keep(el, createFilter(el, config));
  });

  initSelects(root);
  if (root === document) watchSelects();

  root.querySelectorAll<HTMLElement>('[data-b24-entity-selector]').forEach((el) => {
    if (el.dataset.b24Ready) return;
    const config = readJsonConfig<TagSelectorOptions>(el, 'b24EntitySelector');
    if (!config) return;
    el.dataset.b24Ready = '1';
    keep(el, createTagSelector(el, config));
  });

  root.querySelectorAll<HTMLElement>('[data-b24-uploader]').forEach((el) => {
    if (el.dataset.b24Ready) return;
    el.dataset.b24Ready = '1';
    const d = el.dataset;
    keep(el, createUploader(el, {
      name: d.name,
      url: d.url,
      accept: d.accept,
      maxSize: d.maxSize ? Number(d.maxSize) * 1024 * 1024 : undefined,
      maxFiles: d.maxFiles ? Number(d.maxFiles) : undefined,
      multiple: d.single === undefined,
      view: d.view === 'grid' ? 'grid' : 'list',
      compact: d.compact !== undefined,
      files: readJsonConfig(el, 'b24Uploader') ?? undefined,
    }));
  });

  root.querySelectorAll<HTMLElement>('[data-b24-editor]').forEach((el) => {
    if (el.dataset.b24Ready) return;
    const config = readJsonConfig<EntityEditorOptions>(el, 'b24Editor');
    if (!config) return;
    el.dataset.b24Ready = '1';
    keep(el, createEntityEditor(el, {
      ...config,
      // отдаём сохранение наружу: слушайте b24:editor-save и вызывайте detail.resolve() / detail.reject(err)
      onSave: (values, changed) => new Promise((resolve, reject) => {
        const handled = !el.dispatchEvent(new CustomEvent('b24:editor-save', { detail: { values, changed, resolve, reject }, bubbles: true, cancelable: true }));
        if (!handled) resolve();
      }),
    }));
  });

  root.querySelectorAll<HTMLElement>('[data-b24-composer]').forEach((el) => {
    if (el.dataset.b24Ready) return;
    el.dataset.b24Ready = '1';
    keep(el, initComposer(el));
  });

  root.querySelectorAll<HTMLInputElement>('input[data-b24-timepicker]').forEach((input) => {
    if (input.dataset.b24Ready) return;
    input.dataset.b24Ready = '1';
    const d = input.dataset;
    keep(input, timepicker(input, { step: d.step ? Number(d.step) : undefined, min: d.min, max: d.max, strict: d.strict !== 'false', hideDisabled: d.hideDisabled === 'true' }));
  });

  root.querySelectorAll<HTMLElement>('[data-b24-multi]').forEach((el) => {
    if (el.dataset.b24Ready) return;
    el.dataset.b24Ready = '1';
    const d = el.dataset;
    const json = readJsonConfig<MultiValueOptions>(el, 'b24Multi') ?? {};
    // варианты для select можно задать разметкой: <option value="mon">Пн</option>
    const optionEls = Array.from(el.querySelectorAll('option'));
    const fromOptions = optionEls.map((o) => ({ value: o.value, label: o.textContent ?? o.value }));
    const selectedFromOptions = optionEls.filter((o) => o.selected || o.hasAttribute('selected')).map((o) => o.value);
    optionEls.forEach((o) => o.remove());
    el.querySelectorAll('script[type="application/json"]').forEach((s) => s.remove());
    const bool = (v?: string) => (v === undefined ? undefined : v !== 'false');
    keep(el, multiValue(el, {
      ...json,
      type: (d.type as 'time' | 'select') ?? json.type,
      name: d.name ?? json.name,
      max: d.max ? Number(d.max) : json.max,
      step: d.step ? Number(d.step) : json.step,
      minTime: d.minTime ?? json.minTime,
      maxTime: d.maxTime ?? json.maxTime,
      unique: bool(d.unique) ?? json.unique,
      sort: bool(d.sort) ?? json.sort,
      addLabel: d.addLabel ?? json.addLabel,
      options: json.options ?? (fromOptions.length ? fromOptions : undefined),
      values: d.values !== undefined ? d.values.split(',').map((v) => v.trim()).filter(Boolean) : json.values ?? selectedFromOptions,
    }));
  });

  root.querySelectorAll<HTMLElement>('[data-b24-vendor]').forEach((el) => {
    if (el.dataset.b24Ready) return;
    const config = readJsonConfig<VendorOptions>(el, 'b24Vendor');
    if (!config) return;
    el.dataset.b24Ready = '1';
    el.querySelectorAll('script[type="application/json"]').forEach((s) => s.remove());
    const counter = el.dataset.counter !== undefined ? Number(el.dataset.counter) : config.counter;
    keep(el, createVendor(el, { ...config, counter }));
  });

  root.querySelectorAll<HTMLTableElement>('table[data-b24-grid]').forEach((table) => {
    if (table.dataset.b24GridReady) return;
    table.dataset.b24GridReady = '1';
    const d = table.dataset;
    const wrap = table.closest<HTMLElement>('.b24-table-wrap');
    const config = (d.b24GridConfig ? readJsonConfig<GridOptions>(table, 'b24GridConfig') : wrap ? readJsonConfig<GridOptions>(wrap, 'b24GridConfigInline') : null) ?? {};
    wrap?.querySelectorAll(':scope > script[type="application/json"]').forEach((s) => s.remove());
    const flag = (v?: string) => (v === undefined ? undefined : v !== 'false');
    keep(table, initGrid(table, {
      ...config,
      id: d.b24Grid || config.id,
      resizable: flag(d.resizable) ?? config.resizable,
      reorderable: flag(d.reorderable) ?? config.reorderable,
      settings: flag(d.settings) ?? config.settings,
      stickyHead: flag(d.stickyHead ?? wrap?.dataset.stickyHead) ?? config.stickyHead,
    }));
  });
  // простые таблицы (без грида): шапка липнет под шапку оболочки при прокрутке страницы; data-sticky-head="false" на обёртке или таблице — выключить
  root.querySelectorAll<HTMLTableElement>('.b24-table-wrap > table.b24-table:not([data-b24-grid])').forEach((table) => {
    const wrap = table.parentElement as HTMLElement;
    if (wrap.dataset.b24Ready || !table.tHead) return;
    if (wrap.dataset.stickyHead === 'false' || table.dataset.stickyHead === 'false') return;
    wrap.dataset.b24Ready = '1';
    keep(wrap, enableStickyHead(wrap, table));
  });
  root.querySelectorAll<HTMLElement>('[data-b24-gallery]').forEach((el) => {
    if (el.dataset.b24Ready) return;
    el.dataset.b24Ready = '1';
    initGallery(el);
  });

  root.querySelectorAll<HTMLElement>('.b24-chat[data-b24-chat]').forEach((el) => {
    if (el.dataset.b24Ready) return;
    el.dataset.b24Ready = '1';
    keep(el, initChatLayout(el, { asideOpen: el.dataset.b24ChatAsideOpen !== 'false' }));
  });

  // меню раздела: не поместившиеся пункты — в «Ещё ▾» (data-b24-more="off" — выключить)
  root.querySelectorAll<HTMLElement>('.b24-page-header__menu, .b24-topnav[data-b24-more]').forEach((el) => {
    if (el.dataset.b24More === 'off' || el.matches('[data-b24-topnav]')) return;
    initTopnavMore(el);
  });

  root.querySelectorAll<HTMLElement>('.b24-topnav[data-b24-topnav]').forEach((el) => {
    if (el.dataset.b24Ready) return;
    el.dataset.b24Ready = '1';
    initTopnav(el);
  });

  root.querySelectorAll<HTMLElement>('.b24-site-header[data-b24-site-header]').forEach((el) => {
    if (el.dataset.b24Ready) return;
    el.dataset.b24Ready = '1';
    initSiteHeader(el);
  });

  root.querySelectorAll<HTMLElement>('.b24-anchor-nav[data-b24-anchor-nav]').forEach((el) => {
    if (el.dataset.b24Ready) return;
    el.dataset.b24Ready = '1';
    initAnchorNav(el);
  });

  root.querySelectorAll<HTMLAnchorElement>('a.b24-video[data-b24-video]').forEach((el) => {
    if (el.dataset.b24Ready) return;
    el.dataset.b24Ready = '1';
    initVideo(el);
  });

  root.querySelectorAll<HTMLElement>('.b24-toc[data-b24-toc]').forEach((el) => {
    if (el.dataset.b24Ready) return;
    el.dataset.b24Ready = '1';
    initToc(el);
  });

  root.querySelectorAll<HTMLElement>('[data-b24-cookie]').forEach((el) => {
    if (el.dataset.b24Ready) return;
    el.dataset.b24Ready = '1';
    initCookieNotice(el);
  });

  const once = (sel: string, fn: (el: HTMLElement) => unknown) => root.querySelectorAll<HTMLElement>(sel).forEach((el) => {
    if (el.dataset.b24Ready) return;
    el.dataset.b24Ready = '1';
    keep(el, fn(el));
  });
  once('.b24-check-group[data-b24-check-group]', initCheckGroup);
  once('[data-b24-range]', initRange);
  once('.b24-colors[data-b24-colors]', initColors);
  once('.b24-secret[data-b24-secret]', initSecret);
  once('input[data-b24-password]', (el) => {
    const input = el as HTMLInputElement;
    const d = input.dataset;
    return initPasswordField(input, {
      generate: d.generate !== undefined ? { length: Number(d.length) || undefined, symbols: d.symbols !== 'false' } : false,
      strength: d.strength !== 'false',
    });
  });
  root.querySelectorAll<HTMLElement>('[data-b24-repeater]').forEach((el) => {
    if (el.dataset.b24Ready) return;
    el.dataset.b24Ready = '1';
    keep(el, initRepeater(el));
  });
  root.querySelectorAll<HTMLElement>('[data-b24-chart]').forEach((el) => {
    if (el.dataset.b24Ready) return;
    const cfg = readJsonConfig<ChartOptions>(el, 'b24Chart');
    if (!cfg) return;
    el.dataset.b24Ready = '1';
    keep(el, createChart(el, cfg));
  });
  root.querySelectorAll<HTMLElement>('[data-b24-sparkline]').forEach((el) => {
    if (el.dataset.b24Ready) return;
    el.dataset.b24Ready = '1';
    sparkline(el, el.dataset.b24Sparkline!.split(',').map(Number).filter((n) => !Number.isNaN(n)), { color: el.dataset.color });
  });
  root.querySelectorAll<HTMLElement>('.b24-settings[data-b24-settings]').forEach((el) => {
    if (el.dataset.b24Ready) return;
    el.dataset.b24Ready = '1';
    keep(el, initSettings(el));
  });
  root.querySelectorAll<HTMLElement>('.b24-wizard[data-b24-wizard]').forEach((el) => {
    if (el.dataset.b24Ready) return;
    el.dataset.b24Ready = '1';
    keep(el, initWizard(el));
  });
  root.querySelectorAll<HTMLElement>('[data-b24-theme-switch]').forEach((el) => {
    if (el.dataset.b24Ready) return;
    el.dataset.b24Ready = '1';
    initThemeSwitch(el);
  });

  root.querySelectorAll<HTMLElement>('[data-b24-rating]').forEach((el) => {
    if (el.dataset.b24Ready || getRating(el)) return;
    el.dataset.b24Ready = '1';
    const d = el.dataset;
    keep(el, createRating(el, {
      name: d.name, value: Number(d.value ?? 0), max: d.max ? Number(d.max) : undefined,
      readonly: d.readonly !== undefined && d.readonly !== 'false', disabled: d.disabled !== undefined && d.disabled !== 'false',
      clearable: d.clearable !== 'false', size: d.size as 'sm' | 'lg' | undefined, label: d.label,
    }));
  });

  // правила компоновки шапки (dist/AGENTS.md): замечания в консоль; <html data-b24-layout-check="off"> — выключить
  if (document.documentElement.dataset.b24LayoutCheck !== 'off') warnLayout(root);
}
setAutoInit(init);
setAutoDestroy(destroyAuto);

/** data-min / data-max: дата или «today» */
const dateAttr = (v?: string) => (v === 'today' ? startOfDay(new Date()) : parseDate(v));

let delegated = false;
export function delegateGlobalEvents(): void {
  if (delegated || typeof document === 'undefined') return;
  delegated = true;
  document.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const dismiss = target.closest<HTMLElement>('[data-b24-dismiss]');
    if (dismiss) {
      dismiss.closest('.b24-alert, [data-b24-dismissible]')?.remove();
      return;
    }
    // копирование блока кода: [data-b24-copy] внутри .b24-code или с текстом в атрибуте
    const copyBtn = target.closest<HTMLElement>('[data-b24-copy]');
    if (copyBtn) {
      const text = copyBtn.dataset.b24Copy || copyBtn.closest('.b24-code')?.querySelector('pre')?.textContent || '';
      void copyText(text).then((ok) => { copyBtn.classList.toggle('is-done', ok); setTimeout(() => copyBtn.classList.remove('is-done'), 1200); });
      return;
    }
    // раскрывающаяся строка таблицы: кнопка с aria-controls → строка .b24-table__details
    const expander = target.closest<HTMLButtonElement>('.b24-table__expander[aria-controls]');
    if (expander) {
      const row = document.getElementById(expander.getAttribute('aria-controls')!);
      if (!row) return;
      const open = expander.getAttribute('aria-expanded') !== 'true';
      expander.setAttribute('aria-expanded', String(open));
      expander.setAttribute('aria-label', open ? t('Скрыть подробности') : t('Показать подробности'));
      row.hidden = !open;
      expander.dispatchEvent(new CustomEvent('b24:row-expand', { bubbles: true, detail: { open, row } }));
      return;
    }
    const toggle = target.closest<HTMLElement>('[data-b24-shell-toggle]');
    if (toggle) {
      const shell = toggle.closest('.b24-shell') ?? document.querySelector('.b24-shell');
      if (!shell) return;
      toggleShellMenu(shell as HTMLElement);
    }
  });

}
