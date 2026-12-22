/* ── Всплывающее окно браузерного расширения (менеджер паролей) ──
 * createExtPanel(host, { title, portal, role, items, status, links }) — компактная панель ~340px: заголовок с порталом и ролью,
 * карточки найденных записей (аватар, название, логин с копированием, «Заполнить», чипы действий «Код 2FA · Резервный · SMS»),
 * строка статуса с «обновить», подвал со ссылками. Пустое состояние — «Нет записей для этого сайта» + «Создать».
 */
import { icon, type IconName } from '../icons';
import { avatarHtml } from './avatar';
import { destroyable, h, html, type Destroyable } from './dom';
import { t } from './i18n';
import { copyButton } from './passwords';

export interface ExtAction {
  id: string;
  label: string;
  icon?: IconName;
  /** «Резервный · 2» — число приглушённо */
  count?: number | string;
  /** видимая подпись после счётчика: «· только что» */
  hint?: string;
  /** точка новизны в углу чипа */
  dot?: 'warning' | 'danger' | 'success' | 'primary';
  disabled?: boolean;
  /** подсветить как основное (синяя заливка) */
  primary?: boolean;
  /** всплывающая подсказка (title) */
  title?: string;
}

/** строка результата / подтверждения под записью */
export interface ExtNote {
  text: string;
  tone?: 'success' | 'danger' | 'warning' | 'info';
  actions?: Array<{ label: string; primary?: boolean; onClick: () => void | Promise<void> }>;
}

export interface ExtStatus { text: string; /** «через {n} с» — n тикает внутри компонента до нуля */ countdown?: number }
export type ExtState = 'auth' | 'error' | 'loading';
export interface ExtStateOptions { text?: string; action?: { label: string; onClick: () => void | Promise<void> } }

export interface ExtItem {
  id: string;
  title: string;
  login?: string;
  /** адрес сайта/страницы — серым под логином, если нужен */
  url?: string;
  avatar?: string;
  /** цвет-подложка аватара с инициалами */
  color?: string;
  /** чипы под записью: Код 2FA, Резервный · 2, SMS */
  actions?: ExtAction[];
  /** «Заполнить» (по умолчанию есть); false — без кнопки */
  fill?: boolean | string;
  /** пометка справа от названия: «общий», «архив» */
  badge?: string;
  /** строка результата под записью (то же, что handle.setNote) */
  note?: ExtNote | null;
}

export interface ExtLink { id?: string; label: string; href?: string; icon?: IconName; onClick?: () => void }

export interface ExtPanelOptions {
  title?: string;
  /** stage.pizzairoll.ru */
  portal?: string;
  /** Администратор */
  role?: string;
  items: ExtItem[];
  /** строка статуса под списком: «Проверка SMS через 6 с» или { text: 'Проверка SMS через {n} с', countdown: 6 } — тикает сам */
  status?: string | ExtStatus;
  /** «обновить» рядом со статусом */
  onRefresh?: () => void | Promise<void>;
  /** ссылки подвала: слева первая, справа остальные */
  links?: ExtLink[];
  emptyText?: string;
  /** «Создать» в пустом состоянии */
  onCreate?: () => void;
  /** поиск по записям сверху (при items больше 3 — по умолчанию) */
  search?: boolean;
  onFill?: (item: ExtItem) => void | Promise<void>;
  onAction?: (actionId: string, item: ExtItem) => void | Promise<void>;
  onCopyLogin?: (item: ExtItem) => void;
  /** клик по названию записи — открыть карточку */
  onOpen?: (item: ExtItem) => void;
  /** ширина окна, px (340) */
  width?: number;
  /** панель скруглённой карточкой (радиус 16, тень) на светлой подложке с отступом 8px — углы окна читаются, даже если браузер рисует popup прямоугольным; host === document.body получает класс b24-ext-host */
  frame?: boolean;
}

export interface ExtPanelHandle extends Destroyable {
  element: HTMLElement;
  /** заменить записи; emptyText / emptyExtra — текст и доп. блок пустого состояния («Новые SMS для других сайтов: …») */
  setItems(items: ExtItem[], opts?: { emptyText?: string; emptyExtra?: HTMLElement | null }): void;
  setStatus(status: string | ExtStatus | null): void;
  /** строка результата / подтверждения под записью; переживает setItems; null — убрать */
  setNote(itemId: string, note: ExtNote | null): void;
  /** состояние всей панели вместо списка: 'auth' («Войдите…» + кнопка), 'error' (+ «Повторить»), 'loading' (скелет); null — список */
  setState(state: ExtState | null, opts?: ExtStateOptions): void;
  setRole(role: string | null): void;
  setPortal(portal: string | null): void;
  /** обновить чип (счётчик, доступность) у записи */
  setAction(itemId: string, actionId: string, patch: Partial<ExtAction>): void;
  /** состояние «идёт запрос» у записи (кнопки выключены, спиннер у «Заполнить») */
  setBusy(itemId: string | null, busy?: boolean): void;
}

/** Компактная панель расширения. События: b24:ext-fill { item }, b24:ext-action { action, item }. */
export function createExtPanel(host: HTMLElement, options: ExtPanelOptions): ExtPanelHandle {
  let items = options.items.map((i) => ({ ...i, actions: i.actions?.map((a) => ({ ...a })) }));
  let query = '';
  const root = h('section', { class: `b24-ext${options.frame ? ' b24-ext--framed' : ''}`, 'aria-label': options.title ?? t('Пароли'), 'data-b24-ready': true });
  if (options.width) root.style.setProperty('--b24-ext-width', `${options.width}px`);
  if (options.frame && host === document.body) document.body.classList.add('b24-ext-host');
  let portal = options.portal ?? null;
  let role = options.role ?? null;
  const meta = h('span', { class: 'b24-ext__meta' });
  const renderMeta = () => { const s = [portal, role].filter(Boolean).join(' · '); meta.textContent = s; meta.hidden = !s; meta.title = s; };
  const head = h('header', { class: 'b24-ext__head' }, h('h1', { class: 'b24-ext__title' }, options.title ?? t('Пароли')), meta);
  renderMeta();
  const search = h('div', { class: 'b24-ext__search' }, h('span', { class: 'b24-input-group b24-input-group--sm' }, h('span', { class: 'b24-input-group__icon' }, html(icon('search', { size: 16 }))), h('input', { class: 'b24-input b24-input--sm', type: 'search', placeholder: t('Поиск по записям'), 'aria-label': t('Поиск по записям'), autocomplete: 'off' })));
  const list = h('div', { class: 'b24-ext__list' });
  const stateBox = h('div', { class: 'b24-ext__state', hidden: true });
  const statusRow = h('div', { class: 'b24-ext__status' });
  const foot = h('footer', { class: 'b24-ext__foot' });
  root.append(head, search, stateBox, list, statusRow, foot);
  host.append(root);
  const notes = new Map<string, ExtNote>();
  for (const it of items) if (it.note) notes.set(it.id, it.note);
  let emptyText = options.emptyText;
  let emptyExtra: HTMLElement | null = null;
  let panelState: ExtState | null = null;

  const input = search.querySelector('input')!;
  input.addEventListener('input', () => { query = input.value.trim().toLowerCase(); renderList(); });

  const busy = new Set<string>();
  const emit = (name: string, detail: Record<string, unknown>) => root.dispatchEvent(new CustomEvent(name, { detail, bubbles: true }));
  const renderItem = (it: ExtItem): HTMLElement => {
    const isBusy = busy.has(it.id);
    const name = options.onOpen
      ? h('button', { type: 'button', class: 'b24-ext__name b24-ext__name--link', title: it.title }, it.title)
      : h('span', { class: 'b24-ext__name', title: it.title }, it.title);
    if (options.onOpen) name.addEventListener('click', () => options.onOpen!(it));
    const loginRow = it.login ? h('span', { class: 'b24-ext__login' }, h('span', { class: 'b24-ext__login-text', title: it.login }, it.login), copyButton(it.login, { label: t('Скопировать логин'), onCopied: () => options.onCopyLogin?.(it) })) : '';
    const fillLabel = typeof it.fill === 'string' ? it.fill : t('Заполнить');
    const fill = it.fill === false ? '' : h('button', { type: 'button', class: `b24-btn b24-btn--primary b24-ext__fill${isBusy ? ' is-loading' : ''}`, disabled: isBusy }, fillLabel);
    if (fill) fill.addEventListener('click', async () => { if (!options.onFill) { emit('b24:ext-fill', { item: it }); return; } api.setBusy(it.id, true); try { await options.onFill(it); emit('b24:ext-fill', { item: it }); } finally { api.setBusy(it.id, false); } });
    const chips = it.actions?.length ? h('div', { class: 'b24-ext__actions' }, ...it.actions.map((a) => {
      const chip = h('button', { type: 'button', class: `b24-btn b24-btn--sm ${a.primary ? 'b24-btn--primary' : 'b24-btn--tinted'} b24-ext__chip`, disabled: a.disabled || isBusy, title: a.title, 'data-action': a.id },
        ...(a.icon ? [html(icon(a.icon, { size: 16 }))] : []), h('span', {}, a.label),
        ...(a.count != null && a.count !== '' ? [h('span', { class: 'b24-ext__count' }, `· ${a.count}`)] : []),
        ...(a.hint ? [h('span', { class: 'b24-ext__hint' }, `· ${a.hint}`)] : []),
        ...(a.dot ? [h('span', { class: `b24-ext__dot b24-ext__dot--${a.dot}`, 'aria-hidden': 'true' })] : []));
      chip.addEventListener('click', async () => { api.setBusy(it.id, true); try { await options.onAction?.(a.id, it); emit('b24:ext-action', { action: a.id, item: it }); } finally { api.setBusy(it.id, false); } });
      return chip;
    })) : '';
    const note = notes.get(it.id);
    const noteEl = note ? h('div', { class: `b24-ext__note b24-ext__note--${note.tone ?? 'info'}`, role: note.tone === 'danger' ? 'alert' : 'status' },
      h('span', { class: 'b24-ext__note-text' }, note.text),
      ...(note.actions?.length ? [h('span', { class: 'b24-ext__note-actions' }, ...note.actions.map((na) => {
        const b = h('button', { type: 'button', class: `b24-btn b24-btn--sm ${na.primary ? 'b24-btn--primary' : 'b24-btn--secondary'}` }, na.label) as HTMLButtonElement;
        b.addEventListener('click', async () => { b.disabled = true; try { await na.onClick(); } finally { b.disabled = false; } });
        return b;
      }))] : [])) : '';
    return h('article', { class: `b24-ext__item${isBusy ? ' is-busy' : ''}`, 'data-id': it.id },
      h('div', { class: 'b24-ext__row' },
        html(avatarHtml(it.title, it.avatar, 'md')).firstElementChild!,
        h('div', { class: 'b24-ext__body' }, h('div', { class: 'b24-ext__name-row' }, name, it.badge ? h('span', { class: 'b24-badge b24-badge--gray b24-badge--sm' }, it.badge) : ''), loginRow, it.url ? h('span', { class: 'b24-ext__url' }, it.url) : ''),
        fill),
      chips, noteEl);
  };
  const renderList = () => {
    const shown = query ? items.filter((i) => `${i.title} ${i.login ?? ''} ${i.url ?? ''}`.toLowerCase().includes(query)) : items;
    search.hidden = !(options.search ?? items.length > 3);
    if (!shown.length) {
      const empty = h('div', { class: 'b24-empty b24-ext__empty' }, h('div', { class: 'b24-empty__icon' }, html(icon('lock'))), h('p', { class: 'b24-empty__text' }, query ? t('Ничего не найдено') : emptyText ?? t('Для этого сайта записей нет')));
      if (!query && options.onCreate) { const b = h('button', { type: 'button', class: 'b24-btn b24-btn--success b24-btn--sm' }, html(icon('plus', { size: 16 })), h('span', {}, t('Создать'))); b.addEventListener('click', () => options.onCreate!()); empty.append(b); }
      list.replaceChildren(empty, ...(!query && emptyExtra ? [h('div', { class: 'b24-ext__empty-extra' }, emptyExtra)] : []));
      return;
    }
    list.replaceChildren(...shown.map(renderItem));
  };
  let statusTimer: ReturnType<typeof setInterval> | null = null;
  const renderStatus = (s: string | ExtStatus | null | undefined) => {
    if (statusTimer) { clearInterval(statusTimer); statusTimer = null; }
    statusRow.replaceChildren();
    const st = typeof s === 'string' ? { text: s } : s;
    if (!st?.text && !options.onRefresh) { statusRow.hidden = true; return; }
    statusRow.hidden = false;
    if (st?.text) {
      const textEl = h('span', { class: 'b24-ext__status-text', role: 'status' });
      if (st.countdown != null) {
        // тикает внутри: меняется только число, строка не перерисовывается
        const n = h('span', { class: 'b24-ext__status-num' }, String(Math.max(0, Math.ceil(st.countdown))));
        const [before, after] = st.text.includes('{n}') ? st.text.split('{n}') : [`${st.text} `, ''];
        textEl.append(before, n, after ?? '');
        const until = performance.now() + st.countdown * 1000;
        statusTimer = setInterval(() => { const left = Math.max(0, Math.ceil((until - performance.now()) / 1000)); n.textContent = String(left); if (left <= 0 && statusTimer) { clearInterval(statusTimer); statusTimer = null; } }, 250);
      } else textEl.textContent = st.text;
      statusRow.append(textEl);
    }
    if (options.onRefresh) {
      const b = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--icon b24-btn--sm b24-ext__refresh', 'aria-label': t('Обновить'), title: t('Обновить') }, html(icon('refresh', { size: 14 })));
      b.addEventListener('click', async () => { b.classList.add('is-spinning'); try { await options.onRefresh!(); } finally { b.classList.remove('is-spinning'); } });
      statusRow.append(b);
    }
  };
  const renderFoot = () => {
    foot.replaceChildren();
    const links = options.links ?? [];
    foot.hidden = !links.length;
    links.forEach((l, i) => {
      const el = l.href ? h('a', { class: 'b24-ext__link', href: l.href, target: '_blank', rel: 'noopener' }) : h('button', { type: 'button', class: 'b24-ext__link' });
      if (l.icon) el.append(html(icon(l.icon, { size: 14 })));
      el.append(h('span', {}, l.label));
      if (l.onClick) el.addEventListener('click', (e) => { if (l.href) e.preventDefault(); l.onClick!(); });
      if (i === 1) foot.append(h('span', { class: 'b24-ext__spacer' }));
      foot.append(el);
    });
  };
  const renderState = (opts: ExtStateOptions = {}) => {
    stateBox.replaceChildren();
    stateBox.className = `b24-ext__state${panelState ? ` b24-ext__state--${panelState}` : ''}`;
    const on = !!panelState;
    stateBox.hidden = !on;
    list.hidden = on;
    search.hidden = on || !(options.search ?? items.length > 3);
    statusRow.hidden = on || statusRow.childElementCount === 0;
    if (!on) return;
    if (panelState === 'loading') {
      stateBox.append(...[0, 1].map(() => h('div', { class: 'b24-ext__skeleton' }, h('span', { class: 'b24-skeleton b24-skeleton--circle' }), h('span', { class: 'b24-ext__skeleton-lines' }, h('span', { class: 'b24-skeleton', style: 'width:55%' }), h('span', { class: 'b24-skeleton', style: 'width:80%' })), h('span', { class: 'b24-skeleton', style: 'width:84px;height:34px;border-radius:var(--b24-radius-sm)' }))));
      stateBox.setAttribute('aria-busy', 'true');
      return;
    }
    stateBox.removeAttribute('aria-busy');
    const ic: IconName = panelState === 'auth' ? 'lock' : 'warning';
    const text = opts.text ?? (panelState === 'auth' ? t('Войдите в раздел, чтобы видеть пароли') : t('Не удалось загрузить записи'));
    stateBox.append(h('div', { class: 'b24-empty b24-ext__empty' }, h('div', { class: 'b24-empty__icon' }, html(icon(ic))), h('p', { class: 'b24-empty__text' }, text)));
    if (opts.action) {
      const b = h('button', { type: 'button', class: `b24-btn b24-btn--sm ${panelState === 'auth' ? 'b24-btn--primary' : 'b24-btn--secondary'}` }, opts.action.label) as HTMLButtonElement;
      b.addEventListener('click', async () => { b.disabled = true; try { await opts.action!.onClick(); } finally { b.disabled = false; } });
      stateBox.firstElementChild!.append(b);
    }
  };
  renderList(); renderStatus(options.status); renderFoot();

  const api: ExtPanelHandle = Object.assign(destroyable(() => { if (statusTimer) clearInterval(statusTimer); root.remove(); }), {
    element: root,
    setItems(v: ExtItem[], o?: { emptyText?: string; emptyExtra?: HTMLElement | null }) {
      items = v.map((i) => ({ ...i, actions: i.actions?.map((a) => ({ ...a })) }));
      for (const i of items) if (i.note !== undefined) { if (i.note) notes.set(i.id, i.note); else notes.delete(i.id); }
      if (o && 'emptyText' in o) emptyText = o.emptyText;
      if (o && 'emptyExtra' in o) emptyExtra = o.emptyExtra ?? null;
      renderList();
    },
    setStatus(s: string | ExtStatus | null) { renderStatus(s); if (panelState) statusRow.hidden = true; },
    setNote(itemId: string, note: ExtNote | null) { if (note) notes.set(itemId, note); else notes.delete(itemId); renderList(); },
    setState(state: ExtState | null, o?: ExtStateOptions) { panelState = state; renderState(o); },
    setRole(v: string | null) { role = v; renderMeta(); },
    setPortal(v: string | null) { portal = v; renderMeta(); },
    setAction(itemId: string, actionId: string, patch: Partial<ExtAction>) { const a = items.find((i) => i.id === itemId)?.actions?.find((x) => x.id === actionId); if (a) { Object.assign(a, patch); renderList(); } },
    setBusy(itemId: string | null, on = true) { if (itemId == null) busy.clear(); else if (on) busy.add(itemId); else busy.delete(itemId); renderList(); },
  });
  return api;
}
