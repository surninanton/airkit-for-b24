import { icon, type IconName } from '../icons';
import { h, html } from './dom';
import { t } from './i18n';
import { openContextMenu } from './context-menu';
import { createAudioPlayer } from './audio-player';
import { openLightbox, type GalleryItem } from './site';
import { formatChatDay, type ChatDate } from './chat';

/* ── Содержимое правой панели диалога ─────────────────────────
 * createChatAside(host, { tabs, onLoad, onOpen }) внутри .b24-chat__aside: вкладки «Участники · Медиа · Файлы · Ссылки · Голосовые · Закреплённые».
 * «Участники» — ваш контент (tab.content), остальные подгружаются порциями при прокрутке: onLoad(tab, cursor) → { items, next }.
 */
export type ChatAsideTabId = 'members' | 'media' | 'files' | 'links' | 'voices' | 'pinned';

export interface ChatAsideMediaItem { id: string; kind?: 'photo' | 'video'; src: string; thumb?: string; poster?: string; duration?: number; name?: string; date?: ChatDate; author?: string }
export interface ChatAsideFileItem { id: string; name: string; size?: number; mime?: string; date?: ChatDate; author?: string; url?: string }
export interface ChatAsideLinkItem { id: string; url: string; title?: string; domain?: string; date?: ChatDate; author?: string }
export interface ChatAsideVoiceItem { id: string; url: string; duration?: number; author?: string; date?: ChatDate }
/** закреплённое (вкладка «Закреплённые»): текст, автор, цвет метки закрепа */
export interface ChatAsidePinnedItem { id: string; text?: string; author?: string; date?: ChatDate; color?: string; colorName?: string; scope?: 'me' | 'all'; canUnpin?: boolean }
export type ChatAsideItem = ChatAsideMediaItem | ChatAsideFileItem | ChatAsideLinkItem | ChatAsideVoiceItem | ChatAsidePinnedItem;

export interface ChatAsideTab {
  id: ChatAsideTabId;
  /** подпись вкладки (по умолчанию «Участники», «Медиа»…) */
  label?: string;
  /** «Участники» и любая вкладка с готовым содержимым: узел или функция (вызывается при первом показе) */
  content?: HTMLElement | (() => HTMLElement);
  /** своя отрисовка элемента списка вместо встроенной */
  render?: (item: ChatAsideItem) => HTMLElement;
  /** текст пустой вкладки */
  emptyText?: string;
}
export interface ChatAsideOptions {
  tabs: Array<ChatAsideTabId | ChatAsideTab>;
  /** активная вкладка (по умолчанию первая) */
  active?: ChatAsideTabId;
  /** порция элементов вкладки: cursor — `next` из прошлого ответа (у первой порции undefined); `next` не задан или null — больше нет */
  onLoad?: (tab: ChatAsideTabId, cursor: string | number | undefined) => Promise<{ items: ChatAsideItem[]; next?: string | number | null }>;
  /** клик по элементу: прокрутить ленту к сообщению (id элемента) */
  onOpen?: (tab: ChatAsideTabId, item: ChatAsideItem) => void;
  /** клик по плитке «Медиа» открывает лайтбокс (по умолчанию да; тогда onOpen для медиа не вызывается) */
  mediaLightbox?: boolean;
  onTabChange?: (tab: ChatAsideTabId) => void;
  /** закрепы целиком (вкладка «Закреплённые»): список с цветной меткой, фильтр-фишки по цвету, сортировка по цвету или дате, ✕ «Открепить». Обновляется handle.setPinned(list); onLoad для этой вкладки не нужен */
  pinned?: ChatAsidePinnedItem[];
  /** ✕ у закрепа (показывается при item.canUnpin); строка из списка убирается сразу, пришлите свежий список через setPinned */
  onUnpin?: (item: ChatAsidePinnedItem) => void;
}
export interface ChatAsideHandle {
  element: HTMLElement;
  /** переключить вкладку */
  setTab(id: ChatAsideTabId): void;
  readonly tab: ChatAsideTabId;
  /** обновить список закрепов во вкладке «Закреплённые» */
  setPinned(list: ChatAsidePinnedItem[]): void;
  /** сбросить и загрузить заново вкладку (без аргумента — все) */
  refresh(id?: ChatAsideTabId): void;
  destroy(): void;
}

const LABELS: Record<ChatAsideTabId, () => string> = {
  members: () => t('Участники'), media: () => t('Медиа'), files: () => t('Файлы'), links: () => t('Ссылки'), voices: () => t('Голосовые'), pinned: () => t('Закреплённые'),
};
const EMPTY: Record<ChatAsideTabId, () => string> = {
  members: () => t('Участников нет'), media: () => t('Фото и видео пока нет'), files: () => t('Файлов пока нет'), links: () => t('Ссылок пока нет'), voices: () => t('Голосовых пока нет'), pinned: () => t('Закреплённых сообщений нет'),
};
const fmtSize = (n?: number) => (n == null ? '' : n < 1024 ? `${n} ${t('Б')}` : n < 1048576 ? `${Math.round(n / 1024)} ${t('КБ')}` : `${(n / 1048576).toFixed(1).replace('.', ',')} ${t('МБ')}`);
const fmtDur = (s?: number) => (s == null ? '' : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`);
const domainOf = (url: string) => { try { return new URL(url, location.href).hostname.replace(/^www\./, ''); } catch { return url; } };
const dateOf = (d?: ChatDate) => (d == null ? '' : formatChatDay(d));
const meta = (...parts: Array<string | undefined>) => parts.filter(Boolean).join(' · ');
const fileIcon = (f: ChatAsideFileItem): IconName => (/^video\//.test(f.mime ?? '') || /\.(mp4|mov|m4v|webm|mkv|avi)$/i.test(f.name) ? 'video' : /^image\//.test(f.mime ?? '') || /\.(png|jpe?g|gif|webp|heic)$/i.test(f.name) ? 'image' : 'file');

interface TabState { items: ChatAsideItem[]; cursor: string | number | undefined; done: boolean; loading: boolean; error: boolean; started: boolean; list: HTMLElement; panel: HTMLElement; sentinel: HTMLElement; status: HTMLElement }

export function createChatAside(host: HTMLElement, options: ChatAsideOptions): ChatAsideHandle {
  const tabs: ChatAsideTab[] = options.tabs.map((x) => (typeof x === 'string' ? { id: x } : x));
  let active: ChatAsideTabId = options.active && tabs.some((x) => x.id === options.active) ? options.active : tabs[0]?.id ?? 'members';
  const root = h('div', { class: 'b24-chat-aside' });
  const strip = h('div', { class: 'b24-chat-aside__tabs', role: 'tablist', 'aria-label': t('Панель диалога') });
  const body = h('div', { class: 'b24-chat-aside__body' });
  // не поместившиеся вкладки прокручиваются: колесом мыши, кружками ‹ › по краям; у края — затемнение, что дальше есть ещё
  const tabPrev = h('button', { type: 'button', class: 'b24-chat-aside__tabnav b24-chat-aside__tabnav--prev', 'aria-label': t('Назад'), tabindex: '-1', hidden: '' }, html(icon('chevronLeft', { size: 16 })));
  const tabNext = h('button', { type: 'button', class: 'b24-chat-aside__tabnav b24-chat-aside__tabnav--next', 'aria-label': t('Вперёд'), tabindex: '-1', hidden: '' }, html(icon('chevronRight', { size: 16 })));
  const tabsWrap = h('div', { class: 'b24-chat-aside__tabswrap' }, tabPrev, strip, tabNext);
  const syncTabNav = () => {
    const more = strip.scrollWidth > strip.clientWidth + 1;
    const canPrev = more && strip.scrollLeft > 1;
    const canNext = more && strip.scrollLeft + strip.clientWidth < strip.scrollWidth - 1;
    tabPrev.hidden = !canPrev; tabNext.hidden = !canNext;
    tabsWrap.classList.toggle('can-prev', canPrev); tabsWrap.classList.toggle('can-next', canNext);
  };
  const scrollTabs = (dir: number) => strip.scrollBy({ left: dir * Math.max(80, strip.clientWidth * 0.6), behavior: 'smooth' });
  tabPrev.addEventListener('click', () => scrollTabs(-1));
  tabNext.addEventListener('click', () => scrollTabs(1));
  strip.addEventListener('scroll', syncTabNav, { passive: true });
  strip.addEventListener('wheel', (e) => {
    if (strip.scrollWidth <= strip.clientWidth + 1 || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    const before = strip.scrollLeft;
    strip.scrollLeft += e.deltaY;
    if (strip.scrollLeft !== before) e.preventDefault();
  }, { passive: false });
  const tabsRo = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => syncTabNav()) : null;
  tabsRo?.observe(strip);
  const revealTab = (b: HTMLElement) => {
    const pad = 36;
    if (b.offsetLeft < strip.scrollLeft + pad) strip.scrollTo({ left: Math.max(0, b.offsetLeft - pad), behavior: 'smooth' });
    else if (b.offsetLeft + b.offsetWidth > strip.scrollLeft + strip.clientWidth - pad) strip.scrollTo({ left: b.offsetLeft + b.offsetWidth - strip.clientWidth + pad, behavior: 'smooth' });
  };
  root.append(tabsWrap, body);
  host.append(root);
  const states = new Map<ChatAsideTabId, TabState>();
  const btns = new Map<ChatAsideTabId, HTMLButtonElement>();
  const uid = Math.random().toString(36).slice(2, 7);
  const io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { const id = (e.target as HTMLElement).dataset.tab as ChatAsideTabId; void load(id); } }, { root: body, rootMargin: '120px' }) : null;

  const open = (id: ChatAsideTabId, item: ChatAsideItem) => options.onOpen?.(id, item);
  /* вкладка «Закреплённые»: локальный список с фильтром по цвету и сортировкой */
  let pins: ChatAsidePinnedItem[] = options.pinned ?? [];
  const localPins = options.pinned != null;
  let pinFilter: string | null = null;
  let pinSort: 'date' | 'color' = 'date';
  const pinKey = (p: ChatAsidePinnedItem) => p.colorName ?? p.color ?? '';
  const pinBox = h('div', { class: 'b24-chat-aside__pins' });
  let chipsRo: ResizeObserver | null = null;
  const paintPinned = () => {
    const keys: Array<{ key: string; color?: string; n: number }> = [];
    for (const p of pins) { const k = pinKey(p); const e = keys.find((x) => x.key === k); if (e) e.n++; else keys.push({ key: k, color: p.color, n: 1 }); }
    if (pinFilter != null && !keys.some((x) => x.key === pinFilter)) pinFilter = null;
    const chip = (label: string, n: number, key: string | null, color?: string) => {
      const b = h('button', { type: 'button', class: `b24-chat-aside__chip${pinFilter === key ? ' is-on' : ''}`, 'aria-pressed': String(pinFilter === key), 'data-key': key ?? '' },
        ...(color ? [h('span', { class: 'b24-chat-aside__dot', style: `background:${color}`, 'aria-hidden': 'true' })] : []), h('span', {}, label), h('small', {}, String(n)));
      b.addEventListener('click', () => { pinFilter = key; paintPinned(); });
      return b;
    };
    const chips = h('div', { class: 'b24-chat-aside__chips', role: 'group', 'aria-label': t('Фильтр по цвету') }, chip(t('Все'), pins.length, null), ...(keys.length > 1 || keys.some((x) => x.key) ? keys.map((x) => chip(x.key || t('Без цвета'), x.n, x.key, x.color)) : []));
    // не поместившиеся фильтры прячутся в «Ещё ▾» (выбранный остаётся на виду); значок сортировки всегда справа
    const moreBtn = h('button', { type: 'button', class: 'b24-chat-aside__chip b24-chat-aside__chipmore', 'aria-haspopup': 'menu', hidden: '' }, h('span', {}, t('Ещё')), html(icon('chevronDown', { size: 12 })));
    let hiddenChips: Array<{ key: string | null; label: string; n: number }> = [];
    moreBtn.addEventListener('click', () => {
      const r = moreBtn.getBoundingClientRect();
      openContextMenu(r.left, r.bottom + 4, hiddenChips.map((c) => ({ label: `${c.label} · ${c.n}`, checked: pinFilter === c.key, onClick: () => { pinFilter = c.key; paintPinned(); } })));
    });
    chips.append(moreBtn);
    // сортировка — значок ⇅ в конце ряда фильтров; клик открывает выбор «По дате» / «По цвету»
    const sortLabel = pinSort === 'color' ? t('По цвету') : t('По дате');
    const sortBtn = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--icon b24-btn--sm b24-chat-aside__sortbtn', 'data-sort': pinSort, 'aria-haspopup': 'menu', 'aria-label': `${t('Сортировка')}: ${sortLabel}`, title: `${t('Сортировка')}: ${sortLabel}` }, html(icon('sort', { size: 18 })));
    sortBtn.addEventListener('click', () => {
      const r = sortBtn.getBoundingClientRect();
      openContextMenu(r.right - 4, r.bottom + 4, (['date', 'color'] as const).map((id) => ({ label: id === 'date' ? t('По дате') : t('По цвету'), checked: pinSort === id, onClick: () => { pinSort = id; paintPinned(); } })));
    });
    chips.append(sortBtn);
    const fitChips = () => {
      const items = Array.from(chips.querySelectorAll<HTMLElement>(':scope > .b24-chat-aside__chip:not(.b24-chat-aside__chipmore)'));
      items.forEach((x) => { x.hidden = false; });
      moreBtn.hidden = true; hiddenChips = [];
      const avail = chips.clientWidth;
      if (!avail || items.length < 2) return;
      const gap = parseFloat(getComputedStyle(chips).columnGap) || 0;
      const total = items.reduce((a, x) => a + x.offsetWidth, 0) + sortBtn.offsetWidth + gap * items.length;
      if (total <= avail) return;
      moreBtn.hidden = false;
      const room = avail - sortBtn.offsetWidth - moreBtn.offsetWidth - gap * 2;
      const shown = new Set<number>([0]);
      let used = items[0].offsetWidth;
      for (let i = 1; i < items.length; i++) { const w = items[i].offsetWidth + gap; if (used + w > room) break; shown.add(i); used += w; }
      const on = items.findIndex((x) => x.classList.contains('is-on'));
      if (on > 0 && !shown.has(on)) { const need = items[on].offsetWidth + gap; const order = [...shown].filter((i) => i > 0).sort((a, b) => b - a); while (order.length && used + need > room) { const k = order.shift()!; shown.delete(k); used -= items[k].offsetWidth + gap; } shown.add(on); }
      items.forEach((x, i) => { x.hidden = !shown.has(i); });
      hiddenChips = items.map((x, i) => ({ x, i })).filter(({ i }) => !shown.has(i)).map(({ x }) => ({ key: x.dataset.key ?? '', label: x.querySelector('span:not(.b24-chat-aside__dot)')?.textContent ?? '', n: Number(x.querySelector('small')?.textContent ?? 0) }));
    };
    chipsRo?.disconnect();
    chipsRo = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => fitChips()) : null;
    chipsRo?.observe(chips);
    queueMicrotask(fitChips);
    const ts = (p: ChatAsidePinnedItem) => (p.date == null ? 0 : +new Date(p.date));
    let shown = pins.filter((p) => pinFilter == null || pinKey(p) === pinFilter);
    shown = [...shown].sort((a, b) => (pinSort === 'color' ? keys.findIndex((x) => x.key === pinKey(a)) - keys.findIndex((x) => x.key === pinKey(b)) || ts(b) - ts(a) : ts(b) - ts(a)));
    const rows = shown.map((p) => {
      const row = h('div', { class: 'b24-chat-aside__pin', 'data-id': p.id },
        h('button', { type: 'button', class: 'b24-chat-aside__row' },
          h('span', { class: 'b24-chat-aside__ico', 'aria-hidden': 'true', ...(p.color ? { style: `color:${p.color}` } : {}) }, html(icon('pin', { size: 20 }))),
          h('span', { class: 'b24-chat-aside__text' }, h('span', { class: 'b24-chat-aside__name b24-chat-aside__name--wrap' }, p.text ?? ''), h('span', { class: 'b24-chat-aside__meta' }, meta(p.author, dateOf(p.date), p.scope === 'all' ? t('для всех') : p.scope === 'me' ? t('для себя') : undefined)))));
      row.firstElementChild!.addEventListener('click', () => open('pinned', p));
      if (p.canUnpin && options.onUnpin) {
        const x = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--icon b24-btn--sm b24-chat-aside__unpin', 'aria-label': t('Открепить'), title: t('Открепить') }, html(icon('close', { size: 14 })));
        x.addEventListener('click', () => { pins = pins.filter((y) => y !== p); paintPinned(); options.onUnpin!(p); });
        row.append(x);
      }
      return row;
    });
    pinBox.replaceChildren(
      ...(pins.length ? [chips] : []),
      h('div', { class: 'b24-chat-aside__list' }, ...rows),
      ...(!pins.length ? [h('div', { class: 'b24-empty b24-chat-aside__empty' }, h('p', { class: 'b24-empty__text' }, EMPTY.pinned()))] : []));
  };
  const mediaItems = (st: TabState) => st.items as ChatAsideMediaItem[];

  const renderItem = (tab: ChatAsideTab, item: ChatAsideItem, st: TabState): HTMLElement => {
    if (tab.render) return tab.render(item);
    switch (tab.id) {
      case 'media': {
        const m = item as ChatAsideMediaItem;
        const video = m.kind === 'video';
        const cover = video ? m.poster ?? m.thumb : m.thumb ?? m.src;
        const b = h('button', { type: 'button', class: `b24-chat-aside__tile${video ? ' is-video' : ''}`, 'data-id': m.id, 'aria-label': m.name ?? (video ? t('Видео') : t('Фото')) },
          ...(cover ? [h('img', { src: cover, alt: '', loading: 'lazy' })] : []),
          ...(video ? [h('span', { class: 'b24-chat-aside__play', 'aria-hidden': 'true' }, html(icon('play', { size: 16 }))), ...(m.duration != null ? [h('span', { class: 'b24-chat-aside__dur' }, fmtDur(m.duration))] : [])] : []));
        b.addEventListener('click', () => {
          if (options.mediaLightbox === false) { open('media', m); return; }
          const all = mediaItems(st);
          const gallery: GalleryItem[] = all.map((x) => ({ src: x.src, video: x.kind === 'video', poster: x.poster ?? x.thumb, caption: x.name ?? '', alt: x.name ?? (x.kind === 'video' ? t('Видео') : t('Фото')) }));
          openLightbox(gallery, Math.max(0, all.indexOf(m)), { label: t('Просмотр изображения'), prevLabel: t('Предыдущее'), nextLabel: t('Следующее') });
        });
        return b;
      }
      case 'files': {
        const f = item as ChatAsideFileItem;
        const b = h('button', { type: 'button', class: 'b24-chat-aside__row', 'data-id': f.id },
          h('span', { class: 'b24-chat-aside__ico', 'aria-hidden': 'true' }, html(icon(fileIcon(f), { size: 20 }))),
          h('span', { class: 'b24-chat-aside__text' }, h('span', { class: 'b24-chat-aside__name' }, f.name), h('span', { class: 'b24-chat-aside__meta' }, meta(fmtSize(f.size), dateOf(f.date), f.author))));
        b.addEventListener('click', () => open('files', f));
        return b;
      }
      case 'links': {
        const l = item as ChatAsideLinkItem;
        const b = h('button', { type: 'button', class: 'b24-chat-aside__row', 'data-id': l.id, title: l.url },
          h('span', { class: 'b24-chat-aside__ico', 'aria-hidden': 'true' }, html(icon('link', { size: 20 }))),
          h('span', { class: 'b24-chat-aside__text' }, h('span', { class: 'b24-chat-aside__name' }, l.title || l.url), h('span', { class: 'b24-chat-aside__meta' }, meta(l.domain ?? domainOf(l.url), dateOf(l.date)))));
        b.addEventListener('click', () => open('links', l));
        return b;
      }
      case 'voices': {
        const v = item as ChatAsideVoiceItem;
        const player = h('div', { class: 'b24-chat-aside__player' });
        createAudioPlayer(player, { src: v.url, duration: v.duration, compact: true, speeds: [1], preload: 'none', label: t('Голосовое сообщение') });
        const head = h('button', { type: 'button', class: 'b24-chat-aside__vhead' }, h('span', { class: 'b24-chat-aside__name' }, v.author ?? t('Голосовое сообщение')), h('span', { class: 'b24-chat-aside__meta' }, dateOf(v.date)));
        head.addEventListener('click', () => open('voices', v));
        return h('div', { class: 'b24-chat-aside__voice', 'data-id': v.id }, head, player);
      }
      default: {
        const p = item as ChatAsidePinnedItem;
        const b = h('button', { type: 'button', class: 'b24-chat-aside__row', 'data-id': p.id },
          h('span', { class: 'b24-chat-aside__ico', 'aria-hidden': 'true', ...(p.color ? { style: `color:${p.color}` } : {}) }, html(icon('pin', { size: 20 }))),
          h('span', { class: 'b24-chat-aside__text' }, h('span', { class: 'b24-chat-aside__name' }, p.text ?? ''), h('span', { class: 'b24-chat-aside__meta' }, meta(p.author, dateOf(p.date)))));
        b.addEventListener('click', () => open('pinned', p));
        return b;
      }
    }
  };

  const paintStatus = (tab: ChatAsideTab, st: TabState) => {
    if (st.error) {
      const retry = h('button', { type: 'button', class: 'b24-btn b24-btn--link b24-btn--sm' }, t('Повторить'));
      retry.addEventListener('click', () => { st.error = false; paintStatus(tab, st); void load(tab.id); });
      st.status.replaceChildren(h('span', {}, t('Не удалось загрузить')), retry);
    } else if (st.loading) {
      st.status.replaceChildren(h('span', { class: 'b24-spinner b24-spinner--sm', role: 'status', 'aria-label': t('Загрузка') }));
    } else if (st.started && !st.items.length && st.done) {
      st.status.replaceChildren(h('div', { class: 'b24-empty b24-chat-aside__empty' }, h('p', { class: 'b24-empty__text' }, tab.emptyText ?? EMPTY[tab.id]())));
    } else st.status.replaceChildren();
  };

  async function load(id: ChatAsideTabId): Promise<void> {
    const st = states.get(id);
    const tab = tabs.find((x) => x.id === id);
    if (!st || !tab || st.loading || st.done || st.error || !options.onLoad || tab.content || (tab.id === 'pinned' && localPins)) return;
    st.loading = true; st.started = true;
    paintStatus(tab, st);
    try {
      const res = await options.onLoad(id, st.cursor);
      const fresh = res.items ?? [];
      st.items.push(...fresh);
      st.list.append(...fresh.map((x) => renderItem(tab, x, st)));
      const prev = st.cursor;
      st.cursor = res.next ?? undefined;
      st.done = res.next == null || (!fresh.length && res.next === prev);
    } catch (e) {
      console.error('[airkit-for-b24] chat aside onLoad:', e);
      st.error = true;
    }
    st.loading = false;
    paintStatus(tab, st);
    // порция могла не заполнить панель: пусть наблюдатель посмотрит на метку ещё раз
    if (!st.done && !st.error && io && active === id) { io.unobserve(st.sentinel); io.observe(st.sentinel); }
  }

  const reset = (id: ChatAsideTabId) => {
    const st = states.get(id);
    if (!st) return;
    st.items = []; st.cursor = undefined; st.done = false; st.error = false; st.started = false; st.loading = false;
    st.list.replaceChildren(); st.status.replaceChildren();
  };

  for (const tab of tabs) {
    const list = h('div', { class: `b24-chat-aside__list${tab.id === 'media' ? ' is-grid' : ''}` });
    const status = h('div', { class: 'b24-chat-aside__status' });
    const sentinel = h('div', { class: 'b24-chat-aside__sentinel', 'data-tab': tab.id, 'aria-hidden': 'true' });
    const panel = h('div', { class: 'b24-chat-aside__panel', role: 'tabpanel', id: `b24-aside-${uid}-${tab.id}`, 'aria-labelledby': `b24-aside-${uid}-tab-${tab.id}`, hidden: '' });
    if (tab.content) {
      const node = typeof tab.content === 'function' ? null : tab.content;
      if (node) panel.append(node);
    } else if (tab.id === 'pinned' && localPins) { panel.append(pinBox); paintPinned(); } else panel.append(list, status, sentinel);
    body.append(panel);
    states.set(tab.id, { items: [], cursor: undefined, done: false, loading: false, error: false, started: false, list, panel, sentinel, status });
    const btn = h('button', { type: 'button', class: 'b24-chat-aside__tab', role: 'tab', id: `b24-aside-${uid}-tab-${tab.id}`, 'aria-controls': panel.id, 'aria-selected': 'false', tabindex: '-1', 'data-tab': tab.id }, tab.label ?? LABELS[tab.id]()) as HTMLButtonElement;
    btn.addEventListener('click', () => handle.setTab(tab.id));
    strip.append(btn);
    btns.set(tab.id, btn);
  }
  strip.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') return;
    const ids = tabs.map((x) => x.id);
    const i = ids.indexOf(active);
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? ids.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + ids.length) % ids.length;
    e.preventDefault();
    handle.setTab(ids[next]);
    btns.get(ids[next])?.focus();
  });

  const show = (id: ChatAsideTabId, notify: boolean) => {
    active = id;
    for (const tab of tabs) {
      const st = states.get(tab.id)!;
      const on = tab.id === id;
      st.panel.hidden = !on;
      const b = btns.get(tab.id)!;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
      b.classList.toggle('is-active', on);
      if (on) revealTab(b);
      if (io) { if (on) io.observe(st.sentinel); else io.unobserve(st.sentinel); }
    }
    const tab = tabs.find((x) => x.id === id)!;
    const st = states.get(id)!;
    if (typeof tab.content === 'function' && !st.panel.childElementCount) st.panel.append(tab.content());
    if (!io) void load(id);
    else if (!st.started) void load(id);
    btns.get(id)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    if (notify) options.onTabChange?.(id);
  };

  const handle: ChatAsideHandle = {
    element: root,
    get tab() { return active; },
    setTab(id) { if (tabs.some((x) => x.id === id) && id !== active) show(id, true); },
    setPinned(list) { pins = list; paintPinned(); },
    refresh(id) { for (const x of id ? [id] : tabs.map((y) => y.id)) { reset(x); if (x === active) { if (io) { const st = states.get(x)!; io.unobserve(st.sentinel); io.observe(st.sentinel); } void load(x); } } },
    destroy() { io?.disconnect(); tabsRo?.disconnect(); chipsRo?.disconnect(); root.remove(); },
  };
  if (tabs.length) show(active, false);
  return handle;
}
