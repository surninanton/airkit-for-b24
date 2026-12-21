import { icon, type IconName } from '../icons';
import { bringToFront, h, html, pushLayer } from './dom';
import { intlLocale, t as tr, plural } from './i18n';
import { showFloat } from './float';
import { openContextMenu, type ContextMenuItem } from './context-menu';
import { readableTextColor } from './color';

/* ── Всплывающая подсказка с текстом и кнопками ──────────── */
export interface PopoverAction { label: string; variant?: 'primary' | 'secondary' | 'plain' | 'link'; onClick?: () => void | boolean; }
export interface PopoverOptions {
  title?: string;
  text?: string;
  /** свой контент (Node) вместо или вместе с text: клавиатура набора, карточка звонка, форма. Закрывается по клику мимо и Esc */
  content?: Node;
  /** ширина в px (по умолчанию по контенту, не шире 320px); перекрывает max-width, но не шире экрана */
  width?: number;
  /** свой класс на .b24-popover */
  className?: string;
  /** кнопки; onClick вернул false — подсказка не закрывается */
  actions?: PopoverAction[];
  placement?: 'bottom' | 'top' | 'right' | 'left';
  dark?: boolean;
  closable?: boolean;
  /** подпись слева от кнопок («Шаг 2 из 4») */
  step?: string;
  /** закрывать по клику мимо (по умолчанию да) */
  closeOnOutside?: boolean;
  onClose?: () => void;
}
export interface PopoverHandle { element: HTMLElement; close(): void; reposition(): void }

export function popover(anchor: HTMLElement, options: PopoverOptions): PopoverHandle {
  const o = options;
  const el = h('div', { class: `b24-popover b24-root${o.dark ? ' b24-popover--dark' : ''}${o.content ? ' b24-popover--content' : ''}${o.className ? ` ${o.className}` : ''}`, role: 'dialog', 'aria-label': o.title ?? o.text ?? (o.content instanceof HTMLElement ? o.content.getAttribute('aria-label') ?? '' : '') });
  if (o.width) { el.style.width = `${o.width}px`; el.style.maxWidth = 'calc(100vw - 16px)'; }
  const arrow = h('span', { class: 'b24-popover__arrow', 'aria-hidden': 'true' });
  el.append(arrow);
  if (o.title) el.append(h('p', { class: 'b24-popover__title' }, o.title));
  if (o.text) el.append(h('p', { class: 'b24-popover__text' }, o.text));
  if (o.content) el.append(o.content);
  if (o.actions?.length || o.step) {
    const row = h('div', { class: 'b24-popover__actions' });
    if (o.step) row.append(h('span', { class: 'b24-popover__step' }, o.step));
    for (const a of o.actions ?? []) {
      const b = h('button', { type: 'button', class: `b24-btn b24-btn--${a.variant ?? 'primary'} b24-btn--sm` }, a.label);
      b.addEventListener('click', () => { if (a.onClick?.() !== false) handle.close(); });
      row.append(b);
    }
    el.append(row);
  }
  if (o.closable !== false) {
    const x = h('button', { type: 'button', class: 'b24-popover__close', 'aria-label': tr('Закрыть') }, html(icon('close')));
    x.addEventListener('click', () => handle.close());
    el.append(x);
  }
  document.body.append(el);
  bringToFront(el);

  const place = () => {
    const r = anchor.getBoundingClientRect();
    const w = el.offsetWidth;
    const hgt = el.offsetHeight;
    const gap = 12;
    let pl = o.placement ?? 'bottom';
    // нет места — на противоположную сторону
    if (pl === 'bottom' && r.bottom + gap + hgt > innerHeight && r.top - gap - hgt > 0) pl = 'top';
    if (pl === 'top' && r.top - gap - hgt < 0) pl = 'bottom';
    if (pl === 'right' && r.right + gap + w > innerWidth) pl = 'left';
    if (pl === 'left' && r.left - gap - w < 0) pl = 'right';
    let top: number; let left: number;
    if (pl === 'bottom' || pl === 'top') {
      top = pl === 'bottom' ? r.bottom + gap : r.top - gap - hgt;
      left = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), innerWidth - w - 8);
      const ax = Math.min(Math.max(14, r.left + r.width / 2 - left - 6), w - 26);
      Object.assign(arrow.style, { left: `${ax}px`, top: pl === 'bottom' ? '-6px' : '', bottom: pl === 'top' ? '-6px' : '' });
    } else {
      left = pl === 'right' ? r.right + gap : r.left - gap - w;
      top = Math.min(Math.max(8, r.top + r.height / 2 - hgt / 2), innerHeight - hgt - 8);
      const ay = Math.min(Math.max(14, r.top + r.height / 2 - top - 6), hgt - 26);
      Object.assign(arrow.style, { top: `${ay}px`, left: pl === 'right' ? '-6px' : '', right: pl === 'left' ? '-6px' : '', bottom: '' });
    }
    el.style.top = `${top + scrollY}px`;
    el.style.left = `${left + scrollX}px`;
  };
  const onDown = (e: MouseEvent) => { if (o.closeOnOutside !== false && !el.contains(e.target as Node) && !anchor.contains(e.target as Node)) handle.close(); };
  const release = pushLayer(() => handle.close());
  let closed = false;
  const handle: PopoverHandle = {
    element: el,
    reposition: place,
    close() {
      if (closed) return;
      closed = true;
      release();
      document.removeEventListener('mousedown', onDown, true);
      removeEventListener('resize', place);
      el.remove();
      o.onClose?.();
    },
  };
  place();
  document.addEventListener('mousedown', onDown, true);
  addEventListener('resize', place);
  (el.querySelector<HTMLElement>('.b24-btn--primary') ?? el.querySelector<HTMLElement>('button'))?.focus({ preventScroll: true });
  return handle;
}

/* ── Обучение по шагам ─────────────────────────────────────
 * Затемнение с «окном» вокруг элемента и подсказка «Назад / Далее / Готово». Esc — закрыть.
 */
export interface TourStep { target: string | HTMLElement; title: string; text?: string; placement?: PopoverOptions['placement'] }
export interface TourHandle { close(): void; go(index: number): void }

export function startTour(steps: TourStep[], options: { onFinish?: (completed: boolean) => void; doneLabel?: string } = {}): TourHandle {
  let index = 0;
  let pop: PopoverHandle | null = null;
  const spot = h('div', { class: 'b24-spotlight', 'aria-hidden': 'true' });
  document.body.append(spot);
  bringToFront(spot);
  let finished = false;
  const finish = (completed: boolean) => {
    if (finished) return;
    finished = true;
    pop?.close();
    spot.remove();
    removeEventListener('resize', reflow);
    options.onFinish?.(completed);
  };
  const targetOf = (s: TourStep) => (typeof s.target === 'string' ? document.querySelector<HTMLElement>(s.target) : s.target);
  const reflow = () => {
    const t = targetOf(steps[index]);
    if (!t) return;
    const r = t.getBoundingClientRect();
    Object.assign(spot.style, { top: `${r.top + scrollY - 4}px`, left: `${r.left + scrollX - 4}px`, width: `${r.width + 8}px`, height: `${r.height + 8}px` });
    pop?.reposition();
  };
  const show = (i: number) => {
    index = Math.max(0, Math.min(steps.length - 1, i));
    const step = steps[index];
    const t = targetOf(step);
    if (!t) { if (index < steps.length - 1) show(index + 1); else finish(true); return; }
    t.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
    if (pop) { const old = pop; pop = null; old.close(); }
    reflow();
    const last = index === steps.length - 1;
    pop = popover(t, {
      title: step.title, text: step.text, placement: step.placement, step: tr('{n} из {total}', { n: index + 1, total: steps.length }), closeOnOutside: false,
      actions: [
        ...(index > 0 ? [{ label: tr('Назад'), variant: 'plain' as const, onClick: () => { show(index - 1); return false; } }] : []),
        { label: last ? (options.doneLabel ?? tr('Готово')) : tr('Далее'), onClick: () => { if (last) finish(true); else show(index + 1); return false; } },
      ],
      onClose: () => { if (pop) finish(false); },
    });
    reflow();
  };
  addEventListener('resize', reflow);
  show(0);
  return { close: () => finish(false), go: show };
}

