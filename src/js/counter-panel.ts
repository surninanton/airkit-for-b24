import { icon } from '../icons';
import { h, html } from './dom';
import { openContextMenu } from './context-menu';
import { t } from './i18n';

/* ── Панель счётчиков ──────────────────────────────────────
 * Как «0 Входящие · 0 Запланированные · 9 Ещё» справа от «Канбан | Список» в Битрикс24.
 * Плашка в стиле b24-tabs--glass, внутри кнопки «число + подпись». Нулевой счётчик серый и неактивный.
 */
export interface CounterPanelItem {
  id: string;
  label: string;
  count: number;
  /** тон кружка: danger | success | warning | primary | gray либо любой CSS-цвет; по умолчанию danger (при нуле — серый) */
  color?: string;
  title?: string;
  /** выключен всегда; при count = 0 кнопка выключается сама (zeroDisabled) */
  disabled?: boolean;
}
export interface CounterPanelOptions {
  items: CounterPanelItem[];
  onClick?: (id: string) => void;
  /** выбранный счётчик (фильтр включён) */
  active?: string | null;
  /** сколько кнопок показывать; остальные — в «Ещё ▾» с суммой (по умолчанию все) */
  maxVisible?: number;
  /** при count = 0 кнопка серая и не нажимается (по умолчанию да) */
  zeroDisabled?: boolean;
  /** на светлом фоне без Air-подложки */
  light?: boolean;
  moreLabel?: string;
}
export interface CounterPanelHandle {
  element: HTMLElement;
  setCounts(counts: Record<string, number>): void;
  setActive(id: string | null): void;
  setItems(items: CounterPanelItem[]): void;
  destroy(): void;
}

const TONES = ['danger', 'success', 'warning', 'primary', 'gray'];

export function createCounterPanel(host: HTMLElement, options: CounterPanelOptions): CounterPanelHandle {
  let items = options.items.map((i) => ({ ...i }));
  let active = options.active ?? null;
  const zeroOff = options.zeroDisabled !== false;
  const el = h('div', { class: `b24-counter-panel${options.light ? ' b24-counter-panel--light' : ''}`, role: 'group', 'aria-label': t('Счётчики') });
  let closeMenu: (() => void) | undefined;

  const isOff = (i: CounterPanelItem) => !!i.disabled || (zeroOff && !i.count);
  const badge = (i: CounterPanelItem) => {
    const c = i.color ?? 'danger';
    const tone = TONES.includes(c) ? c : '';
    const b = h('span', { class: `b24-counter b24-counter--${i.count ? (tone || 'primary') : 'gray'}` }, String(i.count));
    if (i.count && !tone) b.style.setProperty('--_bg', c);
    return b;
  };

  const render = () => {
    closeMenu?.();
    el.textContent = '';
    const max = options.maxVisible ?? items.length;
    const shown = items.length > max ? items.slice(0, max) : items;
    const rest = items.length > max ? items.slice(max) : [];
    for (const i of shown) {
      const b = h('button', {
        type: 'button', class: `b24-counter-panel__item${i.id === active ? ' is-active' : ''}${isOff(i) ? ' is-zero' : ''}`,
        'data-id': i.id, 'aria-pressed': String(i.id === active),
      }, badge(i), h('span', { class: 'b24-counter-panel__label' }, i.label)) as HTMLButtonElement;
      if (i.title) b.title = i.title;
      if (isOff(i)) b.disabled = true;
      b.addEventListener('click', () => options.onClick?.(i.id));
      el.append(b);
    }
    if (rest.length) {
      const total = rest.reduce((s, i) => s + i.count, 0);
      const more = h('button', {
        type: 'button', class: `b24-counter-panel__item b24-counter-panel__more${rest.some((i) => i.id === active) ? ' is-active' : ''}`,
        'aria-haspopup': 'menu', 'data-more': '',
      }, badge({ id: '', label: '', count: total, color: 'primary' }), h('span', { class: 'b24-counter-panel__label' }, options.moreLabel ?? t('Ещё')), h('span', { class: 'b24-counter-panel__chev', 'aria-hidden': 'true' }, html(icon('chevronDown', { size: 14 })))) as HTMLButtonElement;
      more.addEventListener('click', () => {
        const r = more.getBoundingClientRect();
        closeMenu = openContextMenu(r.left, r.bottom + 4, rest.map((i) => ({
          label: i.label, hint: String(i.count), disabled: isOff(i), checked: i.id === active,
          onClick: () => options.onClick?.(i.id),
        })));
      });
      el.append(more);
    }
  };

  render();
  host.append(el);
  return {
    element: el,
    setCounts(counts) {
      let changed = false;
      for (const i of items) if (i.id in counts && counts[i.id] !== i.count) { i.count = counts[i.id]; changed = true; }
      if (changed) render();
    },
    setActive(id) { active = id; render(); },
    setItems(next) { items = next.map((i) => ({ ...i })); render(); },
    destroy() { closeMenu?.(); el.remove(); },
  };
}
