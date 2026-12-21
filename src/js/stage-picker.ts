import { h } from './dom';
import { t } from './i18n';
import { readableTextColor } from './color';

/* ── Выбор стадии в карточке: одна строка с прокруткой, текущая — по центру ───── */

export interface StagePickerStage { id: string; title: string; color?: string }

export interface StagePickerOptions {
  stages: StagePickerStage[];
  value?: string;
  /** смена стадии; false или исключение — вернуть прежнюю */
  onChange?: (id: string, prev: string | undefined) => void | boolean | Promise<void | boolean>;
  disabled?: boolean;
  label?: string;
}

export interface StagePickerHandle {
  element: HTMLElement;
  getValue: () => string | undefined;
  setValue: (id: string | undefined, smooth?: boolean) => void;
  setStages: (stages: StagePickerStage[], value?: string) => void;
  destroy: () => void;
}

/** Прокручивает строку так, чтобы элемент стоял по центру (у краёв — прижимается к началу/концу). */
export function scrollIntoCenter(row: HTMLElement, item: HTMLElement, smooth = false): void {
  const left = item.offsetLeft - row.offsetLeft * (item.offsetParent === row ? 0 : 1) - (row.clientWidth - item.offsetWidth) / 2;
  const max = row.scrollWidth - row.clientWidth;
  row.scrollTo({ left: Math.max(0, Math.min(max, left)), behavior: smooth ? 'smooth' : 'auto' });
}

export function stagePicker(el: HTMLElement, options: StagePickerOptions): StagePickerHandle {
  let stages = options.stages;
  let value = options.value;
  el.classList.add('b24-stage-picker');
  el.setAttribute('role', 'radiogroup');
  el.setAttribute('aria-label', options.label ?? t('Стадия'));
  el.classList.toggle('is-disabled', !!options.disabled);

  const updateEdges = () => {
    const max = el.scrollWidth - el.clientWidth;
    el.classList.toggle('is-fade-start', el.scrollLeft > 1);
    el.classList.toggle('is-fade-end', el.scrollLeft < max - 1);
  };

  const paint = () => {
    el.querySelectorAll<HTMLButtonElement>('.b24-stage-picker__item').forEach((b) => {
      const on = b.dataset.id === value;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on || (value === undefined && b === el.firstElementChild) ? 0 : -1;
    });
  };

  const center = (smooth: boolean) => {
    const chip = el.querySelector<HTMLElement>('.b24-stage-picker__item.is-active');
    if (chip) scrollIntoCenter(el, chip, smooth);
    updateEdges();
  };

  const render = () => {
    el.replaceChildren(...stages.map((s) => {
      const b = h('button', { type: 'button', class: 'b24-stage-picker__item', role: 'radio', 'data-id': s.id, disabled: options.disabled }, s.title);
      if (s.color) {
        b.style.setProperty('--_c', s.color);
        b.style.setProperty('--_t', readableTextColor(s.color));
      }
      return b;
    }));
    paint();
  };

  const select = async (id: string) => {
    if (id === value || options.disabled) return;
    const prev = value;
    value = id;
    paint();
    center(true);
    try {
      if ((await options.onChange?.(id, prev)) === false) { value = prev; paint(); center(true); }
    } catch (err) {
      value = prev; paint(); center(true);
      throw err;
    }
  };

  const onClick = (e: MouseEvent) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('.b24-stage-picker__item');
    if (b && el.contains(b)) void select(b.dataset.id!);
  };
  const onKey = (e: KeyboardEvent) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    const items = Array.from(el.querySelectorAll<HTMLButtonElement>('.b24-stage-picker__item'));
    const i = items.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    e.preventDefault();
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : Math.max(0, Math.min(items.length - 1, i + (e.key === 'ArrowRight' ? 1 : -1)));
    items[next].focus();
    void select(items[next].dataset.id!);
  };
  // колесо мыши прокручивает строку по горизонтали, пока есть куда
  const onWheel = (e: WheelEvent) => {
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    const max = el.scrollWidth - el.clientWidth;
    if (max <= 0 || (e.deltaY < 0 && el.scrollLeft <= 0) || (e.deltaY > 0 && el.scrollLeft >= max)) return;
    e.preventDefault();
    el.scrollLeft += e.deltaY;
  };
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => center(false)) : null;

  render();
  el.addEventListener('click', onClick);
  el.addEventListener('keydown', onKey);
  el.addEventListener('scroll', updateEdges, { passive: true });
  el.addEventListener('wheel', onWheel, { passive: false });
  ro?.observe(el);
  requestAnimationFrame(() => center(false));

  return {
    element: el,
    getValue: () => value,
    setValue: (id, smooth = true) => { value = id; paint(); center(smooth); },
    setStages: (next, v) => { stages = next; if (v !== undefined) value = v; render(); center(false); },
    destroy: () => {
      el.removeEventListener('click', onClick);
      el.removeEventListener('keydown', onKey);
      el.removeEventListener('scroll', updateEdges);
      el.removeEventListener('wheel', onWheel);
      ro?.disconnect();
      el.classList.remove('is-disabled', 'is-fade-start', 'is-fade-end');
    },
  };
}

