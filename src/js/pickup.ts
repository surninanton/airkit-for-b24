import { icon } from '../icons';
import { h, html } from './dom';
import { createCounterPanel, type CounterPanelHandle } from './counter-panel';
import { formatMoney } from './editor';
import { t } from './i18n';
import { formatPhone } from './phone';

/* ── Выдача заказов самовывоза ─────────────────────────────
 * createPickupDesk — рабочее место на ресепшене: поиск (№, последние цифры телефона, имя, сканер),
 * очередь с цветом ожидания, карточка заказа с проверкой состава и кнопками «Напечатать ФЧ и выдать» / «Выдать».
 * createQueueBoard — экран очереди для клиентов: «Готовится» и «Готов — заберите».
 * Прогресс приготовления считается по отмеченным позициям состава (items[].done).
 */
export interface PickupItem { name: string; qty?: number; /** позиция приготовлена (отметила кухня): от этого растёт прогресс */ done?: boolean; /** позиция проверена при выдаче (кладёт оператор, в готовом заказе) */ packed?: boolean }
export interface PickupOrder {
  id: string;
  no: number | string;
  name: string;
  phone?: string;
  /** подпись бренда (ПиР, MB) */
  brand?: string;
  total?: number;
  /** способ оплаты: «Картой», «Наличными» */
  pay?: string;
  /** оплачен заранее */
  paid?: boolean;
  /** фискальный чек уже пробит: кнопка «Напечатать ФЧ и выдать» недоступна */
  fiscal?: boolean;
  items?: PickupItem[];
  /** готов целиком (все позиции приготовлены); при отсутствии считается по items */
  ready?: boolean;
  /** когда заказ стал готов (ожидание считается от него) */
  readyAt?: number | string | Date;
  /** оценка, минут до готовности (для «скоро» и экрана очереди) */
  eta?: number;
  /** цвет полосы слева (CSS-цвет) — статус заказа в приложении. Если задан, полоса красится им, цвета ожидания на неё не влияют, а просрочка показывается бейджем «просрочен N мин» */
  accent?: string;
  /** обещанное время готовности: у готовящегося заказа после него появляется бейдж «просрочен N мин» */
  dueAt?: number | string | Date;
  note?: string;
  /** заказ выдан: в очереди не показывается, виден по фильтру «Выдано» и в поиске; карточка без кнопок выдачи */
  issued?: boolean;
  /** когда выдан: «выдан 16:35» в строке и «Выдан в 16:35» в карточке, сортировка фильтра «Выдано» */
  issuedAt?: number | string | Date;
}

const first = (name: string) => (name || '').trim().split(/\s+/)[0] ?? '';
const digits = (s: string | undefined) => (s ?? '').replace(/\D/g, '');
export function pickupProgress(o: PickupOrder): number {
  const items = o.items ?? [];
  if (!items.length) return o.ready ? 100 : 0;
  return Math.round((items.filter((i) => i.done).length / items.length) * 100);
}
export const pickupReady = (o: PickupOrder): boolean => o.ready ?? ((o.items ?? []).length > 0 && (o.items ?? []).every((i) => i.done));

/* ── Рабочее место ─────────────────────────────────────── */
export interface PickupIssueOptions { print: boolean; /** заказ ещё готовится (только при issueCooking) */ cooking: boolean }
export interface PickupIssueLabels {
  /** подпись кнопки «Напечатать ФЧ и выдать» */
  print?: string;
  /** подпись кнопки «Выдать» */
  plain?: string;
  /** не показывать кнопку с печатью чека */
  hidePrint?: boolean;
}
export interface PickupDeskOptions {
  orders?: PickupOrder[];
  /** минут ожидания: после warn — оранжевый, после late — красный и «Просрочено» (по умолчанию 30 и 45) */
  waitWarn?: number;
  waitLate?: number;
  /** состав надо отметить целиком, прежде чем выдавать (по умолчанию да) */
  requireChecklist?: boolean;
  /** «Выдать» / «Напечатать ФЧ и выдать»; промис — ждём, ошибка — заказ остаётся, `false` — тихая отмена (заказ остаётся, кнопки активны, без ошибки в консоли) */
  onIssue?: (order: PickupOrder, options: PickupIssueOptions) => void | boolean | Promise<void | boolean>;
  /** можно выдавать и готовящийся заказ: позиции в карточке кликабельны, кнопки выдачи доступны (при полной отметке состава); «Заказ ещё готовится» остаётся строкой «Готовится: a из b» (по умолчанию нет) */
  issueCooking?: boolean;
  /** вызывается перед onIssue (окно «точно выдать?», выбор оплаты); `false` — выдачу отменили: ничего не делаем, кнопки снова активны */
  beforeIssue?: (order: PickupOrder, options: PickupIssueOptions) => boolean | Promise<boolean>;
  /** подписи кнопок выдачи под заказ; `hidePrint` прячет кнопку с печатью чека */
  issueLabels?: (order: PickupOrder) => PickupIssueLabels | void;
  onCall?: (order: PickupOrder) => void;
  /** оператор отметил позицию при выдаче (проверка состава) */
  onItemToggle?: (order: PickupOrder, index: number, done: boolean) => void;
  /** сканер/Enter в поиске без совпадений */
  onNotFound?: (query: string) => void;
  placeholder?: string;
}
export interface PickupDeskHandle {
  element: HTMLElement;
  setOrders(orders: PickupOrder[]): void;
  select(id: string | null): void;
  focusSearch(): void;
  destroy(): void;
}

const minutesSince = (v: PickupOrder['readyAt']): number => (v == null ? 0 : Math.max(0, Math.floor((Date.now() - +new Date(v)) / 60000)));
const pad2 = (n: number) => String(n).padStart(2, '0');
const hhmm = (v: PickupOrder['issuedAt']): string => { if (v == null) return ''; const d = new Date(v); return Number.isNaN(+d) ? '' : `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
const isIssued = (o: PickupOrder) => o.issued === true;

export function createPickupDesk(host: HTMLElement, options: PickupDeskOptions = {}): PickupDeskHandle {
  const warn = options.waitWarn ?? 30;
  const late = options.waitLate ?? 45;
  let orders = (options.orders ?? []).map((o) => ({ ...o, items: o.items?.map((i) => ({ ...i })) }));
  let selected: string | null = null;
  let query = '';
  let filter: 'ready' | 'late' | 'soon' | 'issued' | null = null;
  const root = h('div', { class: 'b24-pickup' });
  const input = h('input', { type: 'search', class: 'b24-pickup__search', placeholder: options.placeholder ?? t('Номер, 4 цифры телефона, имя — или сканируйте QR'), 'aria-label': t('Поиск заказа'), autocomplete: 'off', inputmode: 'search' }) as HTMLInputElement;
  const searchBox = h('label', { class: 'b24-pickup__searchbox' }, h('span', { class: 'b24-pickup__searchicon', 'aria-hidden': 'true' }, html(icon('search', { size: 22 }))), input);
  const countersHost = h('div', { class: 'b24-pickup__counters' });
  const list = h('div', { class: 'b24-pickup__list' });
  const detail = h('div', { class: 'b24-pickup__detail' });
  root.append(h('div', { class: 'b24-pickup__left' }, searchBox, countersHost, list), detail);
  host.append(root);
  let counters: CounterPanelHandle | undefined;

  const kind = (o: PickupOrder): 'soon' | 'ready' | 'late' => (!pickupReady(o) ? 'soon' : minutesSince(o.readyAt) >= late ? 'late' : 'ready');
  const matches = (o: PickupOrder) => {
    if (!query) return true;
    const q = query.trim().toLowerCase();
    const d = digits(q);
    // до 3 цифр — номер заказа, от 4 — ещё и конец телефона
    if (d && q === d) return String(o.no) === d || (d.length >= 4 && digits(o.phone).endsWith(d));
    return o.name.toLowerCase().includes(q) || String(o.no) === q.replace(/^№\s*/, '');
  };
  const byIssued = (a: PickupOrder, b: PickupOrder) => +new Date(b.issuedAt ?? 0) - +new Date(a.issuedAt ?? 0);
  /** очередь — невыданные; фильтр «Выдано» — только выданные (новые сверху); поиск без фильтра ищет и среди выданных */
  const visible = () => {
    if (filter === 'issued') return orders.filter(isIssued).filter(matches).sort(byIssued);
    const queue = orders.filter((o) => !isIssued(o)).filter(matches).filter((o) => !filter || kind(o) === filter || (filter === 'ready' && kind(o) === 'late'));
    return query && !filter ? [...queue, ...orders.filter(isIssued).filter(matches).sort(byIssued)] : queue;
  };

  const card = (o: PickupOrder) => {
    const k = kind(o);
    const issued = isIssued(o);
    const wait = minutesSince(o.readyAt);
    const tone = issued ? 'issued' : k === 'soon' ? 'soon' : k === 'late' ? 'late' : wait >= warn ? 'warn' : 'ok';
    const at = hhmm(o.issuedAt);
    const right = issued ? (at ? t('выдан {t}', { t: at }) : t('выдан')) : k === 'soon' ? (o.eta != null ? t('через {n} мин').replace('{n}', String(o.eta)) : t('готовится')) : t('{n} мин').replace('{n}', String(wait));
    // просрочка бейджем: готовый — сверх waitLate (при accent), готовящийся — после dueAt
    const lateMin = issued ? 0 : k === 'late' && o.accent ? Math.max(1, wait - late) : k === 'soon' && o.dueAt != null && Date.now() > +new Date(o.dueAt) ? Math.max(1, minutesSince(o.dueAt)) : 0;
    const el = h('button', { type: 'button', class: `b24-pickup__order is-${tone}${o.accent ? ' has-accent' : ''}${o.id === selected ? ' is-selected' : ''}`, 'data-id': o.id },
      h('span', { class: 'b24-pickup__no' }, `№${o.no}`),
      h('span', { class: 'b24-pickup__who' }, o.name),
      h('span', { class: 'b24-pickup__wait' }, right),
      ...(lateMin ? [h('span', { class: 'b24-pickup__overdue' }, t('просрочен {n} мин', { n: lateMin }))] : []),
      h('span', { class: 'b24-pickup__meta' }, [o.total != null ? formatMoney(o.total) : '', o.pay ?? '', o.paid ? t('оплачен') : ''].filter(Boolean).join(' · ')),
      ...(k === 'soon' && !issued ? [h('span', { class: 'b24-pickup__bar' }, h('i', { style: `width:${pickupProgress(o)}%` }))] : []));
    if (o.accent && !issued) el.style.borderLeftColor = o.accent;
    el.addEventListener('click', () => select(o.id));
    return el;
  };
  const section = (title: string, items: PickupOrder[], cls = '') => items.length ? [h('div', { class: `b24-pickup__sec ${cls}` }, title), ...items.map(card)] : [];

  const paintList = () => {
    const all = visible();
    const byWait = (a: PickupOrder, b: PickupOrder) => +new Date(a.readyAt ?? 0) - +new Date(b.readyAt ?? 0);
    const live = all.filter((o) => !isIssued(o));
    const issuedL = all.filter(isIssued);
    const ready = live.filter((o) => kind(o) === 'ready').sort(byWait);
    const lateL = live.filter((o) => kind(o) === 'late').sort(byWait);
    const soon = live.filter((o) => kind(o) === 'soon').sort((a, b) => (a.eta ?? 999) - (b.eta ?? 999));
    list.replaceChildren(
      ...section(query ? t('Найдено') : t('Ждут клиента'), ready),
      ...section(t('Просрочено'), lateL, 'is-late'),
      ...section(t('Скоро будут готовы'), soon),
      ...section(query && filter !== 'issued' ? t('Найдено среди выданных') : t('Выдано'), issuedL, 'is-issued'),
    );
    if (!all.length) list.append(h('div', { class: 'b24-pickup__empty' }, query ? t('Ничего не найдено') : filter === 'issued' ? t('Выданных заказов нет') : t('Заказов нет')));
    const cnt = (k: string) => orders.filter((o) => !isIssued(o) && kind(o) === k).length;
    const items = [
      { id: 'ready', label: t('Ждут клиента'), count: cnt('ready') + cnt('late'), color: 'success' },
      { id: 'late', label: t('Просрочено'), count: cnt('late'), color: 'danger' },
      { id: 'soon', label: t('Скоро'), count: cnt('soon'), color: 'warning' },
      { id: 'issued', label: t('Выдано'), count: orders.filter(isIssued).length, color: 'gray' },
    ];
    if (!counters) counters = createCounterPanel(countersHost, { items, active: filter, onClick: (id) => { filter = filter === id ? null : (id as typeof filter); counters?.setActive(filter); paintList(); } });
    else counters.setItems(items);
    counters.setActive(filter);
  };

  const paintDetail = () => {
    const o = orders.find((x) => x.id === selected);
    detail.replaceChildren();
    if (!o) { detail.append(h('div', { class: 'b24-pickup__hint' }, t('Найдите заказ по номеру, телефону или имени — карточка откроется здесь'))); return; }
    const k = kind(o);
    const issued = isIssued(o);
    const items = o.items ?? [];
    const cooking = k === 'soon' && !issued;
    const packMode = !issued && (!cooking || !!options.issueCooking);
    // выданный заказ: состав только для чтения, все позиции отмечены
    const mark = (i: PickupItem) => (issued ? true : packMode ? i.packed : i.done);
    const done = items.filter(mark).length;
    const needCheck = (options.requireChecklist ?? true) && items.length > 0;
    const allChecked = done === items.length;
    const canIssue = (k !== 'soon' || !!options.issueCooking) && (!needCheck || allChecked);
    const cookedCount = items.filter((i) => i.done).length;
    const head = h('div', { class: 'b24-pickup__dhead' },
      h('div', {}, h('div', { class: 'b24-pickup__dno' }, `№${o.no}`, o.brand ? h('span', { class: 'b24-pickup__brand' }, o.brand) : ''),
        h('div', { class: 'b24-pickup__dname' }, o.name)));
    if (o.phone) {
      const call = h('button', { type: 'button', class: 'b24-btn b24-btn--success b24-btn--round b24-btn--icon', 'aria-label': t('Позвонить'), title: t('Позвонить') }, html(icon('phone', { size: 22 })));
      call.addEventListener('click', () => options.onCall?.(o));
      head.append(h('div', { class: 'b24-pickup__phone' }, h('span', {}, formatPhone(o.phone)), call));
    }
    const pay = h('div', { class: `b24-pickup__pay${o.paid ? ' is-paid' : ' is-due'}` },
      h('b', {}, o.total != null ? formatMoney(o.total) : ''),
      h('span', {}, o.paid ? `● ${t('Оплачен')}${o.pay ? ` · ${o.pay}` : ''}` : `${t('К оплате')}${o.pay ? ` · ${o.pay}` : ''}`));
    const checklist = h('div', { class: 'b24-pickup__items' });
    items.forEach((it, i) => {
      const row = h('button', { type: 'button', class: `b24-pickup__item${mark(it) ? ' is-done' : ''}`, 'aria-pressed': String(!!mark(it)), disabled: !packMode },
        h('span', { class: 'b24-pickup__box', 'aria-hidden': 'true' }, mark(it) ? html(icon('check', { size: 16 })) : ''),
        h('span', { class: 'b24-pickup__iname' }, it.name), it.qty && it.qty > 1 ? h('span', { class: 'b24-pickup__qty' }, `× ${it.qty}`) : '');
      if (packMode) row.addEventListener('click', () => { it.packed = !it.packed; options.onItemToggle?.(o, i, !!it.packed); paintDetail(); });
      checklist.append(row);
    });
    if (issued) {
      const at = hhmm(o.issuedAt);
      const badge = h('div', { class: 'b24-pickup__issued', role: 'status' }, h('span', { class: 'b24-pickup__issued-icon', 'aria-hidden': 'true' }, html(icon('check', { size: 20 }))), h('span', {}, at ? t('Выдан в {t}', { t: at }) : t('Выдан')));
      detail.append(head, pay, checklist, ...(o.note ? [h('div', { class: 'b24-pickup__note' }, o.note)] : []), badge);
      return;
    }
    const progress = h('div', { class: 'b24-pickup__dprog' }, h('span', {}, k === 'soon' ? t('Готовится: {a} из {b}').replace('{a}', String(cookedCount)).replace('{b}', String(items.length)) : t('Состав: {a} из {b}').replace('{a}', String(done)).replace('{b}', String(items.length))),
      h('span', { class: 'b24-pickup__bar' }, h('i', { style: `width:${pickupProgress(o)}%` })));
    const labels = options.issueLabels?.(o) ?? {};
    const mk = (print: boolean, label: string, cls: string) => {
      const b = h('button', { type: 'button', class: `b24-btn b24-btn--lg ${cls}`, 'data-issue': print ? 'print' : 'plain' }, label) as HTMLButtonElement;
      b.disabled = !canIssue || (print && !!o.fiscal);
      b.addEventListener('click', async () => {
        const opts: PickupIssueOptions = { print, cooking };
        actions.querySelectorAll('button').forEach((x) => { x.disabled = true; });
        try {
          if (options.beforeIssue && (await options.beforeIssue(o, opts)) === false) { paintDetail(); return; }
          if ((await options.onIssue?.(o, opts)) === false) { paintDetail(); return; }
          // выданный остаётся в данных как issued: счётчик «Выдано» и поиск видят его сразу, до setOrders из приложения
          o.issued = true; o.issuedAt = o.issuedAt ?? Date.now();
          selected = null; input.value = ''; query = ''; paintList(); paintDetail(); input.focus();
        } catch (e) { console.error(e); paintDetail(); }
      });
      return b;
    };
    const actions: HTMLElement = h('div', { class: 'b24-pickup__actions' }, ...(labels.hidePrint ? [] : [mk(true, labels.print ?? t('Напечатать ФЧ и выдать'), 'b24-btn--success')]), mk(false, labels.plain ?? t('Выдать'), 'b24-btn--secondary'));
    const hint = !canIssue ? h('div', { class: 'b24-pickup__lock' }, k === 'soon' && !options.issueCooking ? t('Заказ ещё готовится') : t('Отметьте весь состав — тогда можно выдавать')) : '';
    detail.append(head, pay, progress, checklist, ...(o.note ? [h('div', { class: 'b24-pickup__note' }, o.note)] : []), hint, actions);
  };

  const select = (id: string | null) => { selected = id; paintList(); paintDetail(); };
  input.addEventListener('input', () => {
    query = input.value;
    const m = visible();
    if (m.length === 1) selected = m[0].id; else if (selected && !m.some((o) => o.id === selected)) selected = null;
    paintList(); paintDetail();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { input.value = ''; query = ''; select(null); }
    if (e.key !== 'Enter') return;
    const m = visible();
    if (m.length) select(m[0].id); else if (query) options.onNotFound?.(query);
  });
  paintList(); paintDetail();

  return {
    element: root,
    setOrders(next) {
      // отметки проверки состава (packed) живут на выдаче и не сбрасываются обновлением данных
      const packed = new Map(orders.map((o) => [o.id, (o.items ?? []).map((i) => !!i.packed)]));
      orders = next.map((o) => ({ ...o, items: o.items?.map((i, n) => ({ ...i, packed: i.packed ?? packed.get(o.id)?.[n] })) })); if (selected && !orders.some((o) => o.id === selected)) selected = null; paintList(); paintDetail(); },
    select, focusSearch: () => input.focus(),
    destroy() { counters?.destroy(); root.remove(); },
  };
}

/* ── Экран очереди ─────────────────────────────────────── */
export interface QueueBoardOptions {
  cooking?: PickupOrder[];
  ready?: PickupOrder[];
  /** заказов в колонке на странице; больше — листается (по умолчанию 5) */
  pageSize?: number;
  /** пауза между страницами, с (по умолчанию 8) */
  pageSeconds?: number;
  /** писать «≈ N мин» у готовящихся (по умолчанию нет) */
  showMinutes?: boolean;
  /** короткий сигнал, когда появился новый готовый заказ (по умолчанию нет); функция — свой звук */
  sound?: boolean | (() => void);
  /** только имя без фамилии (по умолчанию да) */
  firstNameOnly?: boolean;
  cookingTitle?: string;
  readyTitle?: string;
  /** подпись под готовым заказом, например «Заберите на стойке» (по умолчанию без неё: заголовок колонки уже говорит) */
  readyHint?: string;
  /** бренды кухни по order.brand: логотип (`logo` — адрес картинки) или цветная плашка с названием; на одной кухне их бывает два */
  brands?: Record<string, { logo?: string; color?: string; label?: string }>;
  /** подсказка в пузыре внизу справа: тексты по кругу и «талисман» (картинка или буквы) */
  promo?: { messages: string[]; seconds?: number; mascot?: string; mascotText?: string };
}
export interface QueueBoardHandle {
  element: HTMLElement;
  setOrders(orders: { cooking: PickupOrder[]; ready: PickupOrder[] }): void;
  destroy(): void;
}

function beep() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination); o.type = 'sine'; o.frequency.value = 880; g.gain.setValueAtTime(0.15, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    o.start(); o.stop(ctx.currentTime + 0.6); o.onended = () => void ctx.close();
  } catch { /* звук недоступен */ }
}

export function createQueueBoard(host: HTMLElement, options: QueueBoardOptions = {}): QueueBoardHandle {
  const size = options.pageSize ?? 5;
  let cooking = options.cooking ?? [];
  let ready = options.ready ?? [];
  let page = 0;
  const known = new Set(ready.map((o) => o.id));
  const fresh = new Set<string>();
  const root = h('div', { class: 'b24-queue', role: 'status', 'aria-live': 'polite' });
  host.append(root);
  const nm = (o: PickupOrder) => (options.firstNameOnly === false ? o.name : first(o.name));
  const pages = () => Math.max(1, Math.ceil(Math.max(cooking.length, ready.length) / size));

  const col = (cls: string, title: string, items: PickupOrder[], isReady: boolean) => {
    const part = items.slice(page * size, page * size + size);
    return h('div', { class: 'b24-queue__col' },
      h('div', { class: `b24-queue__stage ${cls}` }, title, h('span', {}, String(items.length))),
      ...part.map((o) => h('div', { class: `b24-queue__card${isReady && fresh.has(o.id) ? ' is-new' : ''}${o.brand && options.brands ? ' has-brand' : ''}`, 'data-id': o.id },
        ...(o.brand && options.brands ? [brandBadge(o.brand)] : []),
        h('span', { class: 'b24-queue__no' }, `№${o.no}`), h('span', { class: 'b24-queue__name' }, nm(o)),
        ...(isReady ? (options.readyHint ? [h('span', { class: 'b24-queue__ok' }, options.readyHint)] : [])
          : [...(options.showMinutes && o.eta != null ? [h('span', { class: 'b24-queue__min' }, `≈ ${o.eta} ${t('мин')}`)] : []),
            h('span', { class: 'b24-queue__bar' }, h('i', { style: `width:${pickupProgress(o)}%` }))]))));
  };
  const brandBadge = (key: string) => {
    const b = options.brands?.[key];
    const el = h('span', { class: 'b24-queue__brand', title: b?.label ?? key });
    if (b?.logo) el.append(h('img', { src: b.logo, alt: b.label ?? key })); else { el.textContent = b?.label ?? key; if (b?.color) el.style.background = b.color; el.classList.add('is-text'); }
    return el;
  };
  let promoIdx = 0;
  const promo = () => {
    const p = options.promo;
    if (!p?.messages.length) return [];
    const mascot = h('span', { class: 'b24-queue__mascot', 'aria-hidden': 'true' }, p.mascot ? h('img', { src: p.mascot, alt: '' }) : (p.mascotText ?? ''));
    return [h('div', { class: 'b24-queue__promo' }, h('div', { class: 'b24-queue__bubble' }, p.messages[promoIdx % p.messages.length]), mascot)];
  };
  const paint = () => {
    const dots = pages() > 1 ? [h('div', { class: 'b24-queue__dots' }, ...Array.from({ length: pages() }, (_, i) => h('i', { class: i === page ? 'is-on' : '' })))] : [];
    root.replaceChildren(h('div', { class: 'b24-queue__cols' }, col('is-cook', options.cookingTitle ?? t('Готовится'), cooking, false), col('is-ready', options.readyTitle ?? t('Готов — заберите'), ready, true)), ...promo(), ...dots);
  };
  paint();
  const timer = window.setInterval(() => { if (pages() > 1) { page = (page + 1) % pages(); paint(); } }, Math.max(1, options.pageSeconds ?? 8) * 1000);
  const freshTimers = new Set<number>();

  const promoTimer = options.promo && options.promo.messages.length > 1 ? window.setInterval(() => { promoIdx++; const b = root.querySelector('.b24-queue__bubble'); if (b) b.textContent = options.promo!.messages[promoIdx % options.promo!.messages.length]; }, (options.promo.seconds ?? 12) * 1000) : 0;

  return {
    element: root,
    setOrders(next) {
      cooking = next.cooking; ready = next.ready;
      const added = ready.filter((o) => !known.has(o.id));
      ready.forEach((o) => known.add(o.id));
      if (added.length) {
        added.forEach((o) => { fresh.add(o.id); const id = window.setTimeout(() => { freshTimers.delete(id); fresh.delete(o.id); paint(); }, 15000); freshTimers.add(id); });
        page = 0;
        if (typeof options.sound === 'function') options.sound(); else if (options.sound) beep();
      }
      if (page >= pages()) page = 0;
      paint();
    },
    destroy() { clearInterval(timer); clearInterval(promoTimer); freshTimers.forEach((id) => clearTimeout(id)); root.remove(); },
  };
}
