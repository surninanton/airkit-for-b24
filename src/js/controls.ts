import { icon, type IconName } from '../icons';
import { bringToFront, h, html, pushLayer } from './dom';
import { intlLocale, t as tr, plural } from './i18n';
import { showFloat } from './float';
import { openContextMenu, type ContextMenuItem } from './context-menu';
import { readableTextColor } from './color';

/* ── Группа чекбоксов ──────────────────────────────────────
 * .b24-check-group[data-b24-check-group]: счётчик .b24-check-group__count («Выбрано 2 из 7»),
 * ссылки [data-b24-check-group-all] и [data-b24-check-group-none].
 */
export function initCheckGroup(root: HTMLElement): () => void {
  const boxes = () => Array.from(root.querySelectorAll<HTMLInputElement>('.b24-check-group__list input[type="checkbox"]:not(:disabled)'));
  const count = root.querySelector<HTMLElement>('.b24-check-group__count');
  const sync = () => {
    const all = boxes();
    if (count) count.textContent = tr('Выбрано {n} из {total}', { n: all.filter((b) => b.checked).length, total: all.length });
  };
  const set = (on: boolean) => {
    for (const b of boxes()) if (b.checked !== on) { b.checked = on; b.dispatchEvent(new Event('change', { bubbles: true })); }
    sync();
  };
  const onClick = (e: MouseEvent) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-b24-check-group-all]')) { e.preventDefault(); set(true); }
    else if (t.closest('[data-b24-check-group-none]')) { e.preventDefault(); set(false); }
  };
  root.addEventListener('click', onClick);
  root.addEventListener('change', sync);
  sync();
  return () => { root.removeEventListener('click', onClick); root.removeEventListener('change', sync); };
}

/* ── Ползунок ──────────────────────────────────────────────
 * input.b24-range: закраска дорожки до ручки; значение — в .b24-range-field__value рядом (data-suffix — единица).
 * .b24-range-pair: две ручки не пересекаются, отрезок между ними закрашен.
 */
export function initRange(el: HTMLElement): () => void {
  if (el.classList.contains('b24-range-pair')) {
    const [a, b] = Array.from(el.querySelectorAll<HTMLInputElement>('input[type="range"]'));
    if (!a || !b) return () => {};
    const out = el.parentElement?.querySelector<HTMLElement>('.b24-range-field__value');
    const pct = (i: HTMLInputElement) => ((Number(i.value) - Number(i.min || 0)) / ((Number(i.max || 100) - Number(i.min || 0)) || 1)) * 100;
    const sync = (e?: Event) => {
      if (Number(a.value) > Number(b.value)) { if (e?.target === a) a.value = b.value; else b.value = a.value; }
      el.style.setProperty('--_a', `${pct(a)}%`);
      el.style.setProperty('--_b', `${pct(b)}%`);
      if (out) out.textContent = `${a.value}–${b.value}${el.dataset.suffix ?? ''}`;
    };
    el.addEventListener('input', sync);
    sync();
    return () => el.removeEventListener('input', sync);
  }
  const input = el as HTMLInputElement;
  const out = input.parentElement?.querySelector<HTMLElement>('.b24-range-field__value');
  const sync = () => {
    const p = ((Number(input.value) - Number(input.min || 0)) / ((Number(input.max || 100) - Number(input.min || 0)) || 1)) * 100;
    input.style.setProperty('--_p', `${p}%`);
    if (out) out.textContent = `${input.value}${input.dataset.suffix ?? ''}`;
  };
  input.addEventListener('input', sync);
  sync();
  return () => input.removeEventListener('input', sync);
}

/* ── Выбор цвета ───────────────────────────────────────────
 * .b24-colors[data-b24-colors]: свой цвет из .b24-colors__custom > input[type=color] становится
 * отмеченным значением группы (скрытая радиокнопка с тем же name).
 */
/** Цвет галочки на выбранном цвете: тёмная на светлых (жёлтый, белый), белая на тёмных. */
const checkColor = (color: string): string => (readableTextColor(color) === '#ffffff' ? '#fff' : '#1f2329');
const paintChecks = (root: HTMLElement) => root.querySelectorAll<HTMLElement>('.b24-colors__swatch').forEach((el) => {
  const c = el.style.getPropertyValue('--c') || el.getAttribute('data-color') || '';
  if (c) el.style.setProperty('--_ck', checkColor(c));
});

export interface ColorsOptions {
  /** палитра: массив цветов (#rrggbb) или { value, name }: name — подпись цвета (подсказка и aria-label вместо hex) */
  colors: Array<string | { value: string; name?: string }>;
  value?: string;
  /** добавить «свой цвет» (по умолчанию да) */
  custom?: boolean;
  name?: string;
  ariaLabel?: string;
  onChange?: (value: string) => void;
}
export interface ColorsHandle { element: HTMLElement; getValue(): string; setValue(value: string): void; destroy(): void }

/** Палитра из массива: `createColors(el, { colors: ['#2fc6f6', '#faa72c'], value, onChange })` — разметку .b24-colors собирает кит. */
export function createColors(host: HTMLElement, options: ColorsOptions): ColorsHandle {
  const name = options.name ?? `b24-color-${Math.random().toString(36).slice(2, 7)}`;
  const root = h('div', { class: 'b24-colors', role: 'radiogroup', 'aria-label': options.ariaLabel ?? tr('Цвет') });
  let value = options.value ?? '';
  const list = options.colors.map((c) => (typeof c === 'string' ? { value: c, name: c } : { value: c.value, name: c.name ?? c.value }));
  for (const c of list) {
    const input = h('input', { type: 'radio', name, value: c.value, 'aria-label': c.name }) as HTMLInputElement;
    input.checked = c.value.toLowerCase() === value.toLowerCase();
    const sw = h('label', { class: 'b24-colors__swatch', title: c.name }, input);
    sw.style.setProperty('--c', c.value);
    root.append(sw);
  }
  const isCustom = !!value && !list.some((c) => c.value.toLowerCase() === value.toLowerCase());
  if (options.custom !== false) {
    const picker = h('input', { type: 'color', 'aria-label': tr('Свой цвет') }) as HTMLInputElement;
    picker.value = isCustom ? value : '#0075ff';
    const cu = h('label', { class: `b24-colors__custom${isCustom ? ' is-active' : ''}`, title: tr('Свой цвет') }, picker);
    if (isCustom) cu.style.setProperty('--c', value);
    root.append(cu);
  }
  host.append(root);
  paintChecks(root);
  const off = initColors(root);
  const onChange = (e: Event) => {
    const t = e.target as HTMLInputElement;
    if (t.type !== 'radio' || !t.checked || !t.value) return;
    value = t.value;
    options.onChange?.(value);
    root.dispatchEvent(new CustomEvent('b24:colors-change', { detail: { value }, bubbles: true }));
  };
  root.addEventListener('change', onChange);
  return {
    element: root,
    getValue: () => value,
    setValue(v) {
      value = v;
      const radio = Array.from(root.querySelectorAll<HTMLInputElement>('.b24-colors__swatch input')).find((r) => r.value.toLowerCase() === v.toLowerCase());
      root.querySelectorAll<HTMLInputElement>('input[type="radio"]').forEach((r) => { r.checked = r === radio; });
      root.querySelector('.b24-colors__custom')?.classList.remove('is-active');
    },
    destroy() { off(); root.removeEventListener('change', onChange); root.remove(); },
  };
}

export interface SegmentedItem { value: string; label: string; icon?: IconName; /** картинка 20 px (логотип бренда) вместо значка кита */ src?: string; disabled?: boolean; /** цвет акцента (бренд): выбранный пункт заливается им */ color?: string }
export interface SegmentedOptions { items: SegmentedItem[]; value?: string; wide?: boolean; ariaLabel?: string; onChange?: (value: string) => void }
export interface SegmentedHandle { element: HTMLElement; getValue(): string; setValue(value: string): void; destroy(): void }

/** Переключатель-«таблетка» со значками и цветом акцента: `createSegmented(el, { items: [{ value: 'tg', label: 'Telegram', icon: 'chat', color: '#2aabee' }], onChange })`. */
export function createSegmented(host: HTMLElement, options: SegmentedOptions): SegmentedHandle {
  const name = `b24-seg-${Math.random().toString(36).slice(2, 7)}`;
  const root = h('div', { class: `b24-segmented${options.wide ? ' b24-segmented--wide' : ''}`, role: 'radiogroup', 'aria-label': options.ariaLabel });
  let value = options.value ?? options.items.find((i) => !i.disabled)?.value ?? '';
  for (const it of options.items) {
    const input = h('input', { type: 'radio', name, value: it.value }) as HTMLInputElement;
    input.checked = it.value === value;
    input.disabled = !!it.disabled;
    const label = h('label', {}, input, h('span', {}, it.src ? h('img', { class: 'b24-segmented__img', src: it.src, alt: '' }) : it.icon ? html(icon(it.icon)) : '', it.label));
    if (it.color) { label.style.setProperty('--accent', it.color); label.style.setProperty('--on-accent', readableTextColor(it.color)); }
    root.append(label);
  }
  host.append(root);
  root.addEventListener('change', (e) => { const t = e.target as HTMLInputElement; if (t.checked) { value = t.value; options.onChange?.(value); root.dispatchEvent(new CustomEvent('b24:segmented-change', { detail: { value }, bubbles: true })); } });
  return {
    element: root,
    getValue: () => value,
    setValue(v) { value = v; root.querySelectorAll<HTMLInputElement>('input').forEach((i) => { i.checked = i.value === v; }); },
    destroy() { root.remove(); },
  };
}

export function initColors(root: HTMLElement): () => void {
  paintChecks(root);
  const custom = root.querySelector<HTMLElement>('.b24-colors__custom');
  const picker = custom?.querySelector<HTMLInputElement>('input[type="color"]');
  const name = root.querySelector<HTMLInputElement>('.b24-colors__swatch input[type="radio"]')?.name;
  if (!custom || !picker || !name) return () => {};
  let radio = custom.querySelector<HTMLInputElement>('input[type="radio"]');
  if (!radio) {
    radio = h('input', { type: 'radio', name, hidden: '', tabindex: '-1' }) as HTMLInputElement;
    custom.append(radio);
  }
  picker.setAttribute('aria-label', picker.getAttribute('aria-label') ?? tr('Свой цвет'));
  const onPick = () => {
    radio!.value = picker.value;
    radio!.checked = true;
    custom.style.setProperty('--c', picker.value);
    custom.classList.add('is-active');
    radio!.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const onChange = (e: Event) => { if (e.target !== radio && (e.target as HTMLInputElement).name === name) custom.classList.remove('is-active'); };
  picker.addEventListener('input', onPick);
  root.addEventListener('change', onChange);
  return () => { picker.removeEventListener('input', onPick); root.removeEventListener('change', onChange); };
}

/* ── Поле секрета ──────────────────────────────────────────
 * .b24-secret[data-b24-secret] > input.b24-input. Кнопка-«глаз» показывает введённое.
 * data-saved — значение уже сохранено на сервере: поле пустое, в подсказке маска и «введите новый, чтобы заменить».
 */
export function initSecret(root: HTMLElement): () => void {
  const input = root.querySelector<HTMLInputElement>('input');
  if (!input) return () => {};
  input.type = 'password';
  input.autocomplete = input.autocomplete || 'new-password';
  if (root.dataset.saved !== undefined && root.dataset.saved !== 'false') {
    root.classList.add('is-saved');
    input.placeholder = root.dataset.mask ?? '••••••••••••';
    input.title = tr('Значение сохранено. Введите новое, чтобы заменить');
    const hint = root.parentElement?.querySelector<HTMLElement>('.b24-field__hint');
    if (hint && !hint.textContent?.trim()) hint.textContent = tr('Сохранено. Введите новое значение, чтобы заменить');
  }
  const btn = h('button', { type: 'button', class: 'b24-secret__toggle', 'aria-pressed': 'false', 'aria-label': tr('Показать значение') }, html(icon('eye'))) as HTMLButtonElement;
  btn.addEventListener('click', () => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    btn.setAttribute('aria-pressed', String(show));
    btn.setAttribute('aria-label', show ? tr('Скрыть значение') : tr('Показать значение'));
    input.focus();
  });
  root.append(btn);
  return () => btn.remove();
}

/* Дерево, всплывающая подсказка, тур, ссылки CRM и ошибки сервера живут в своих модулях — отсюда реэкспорт для совместимости */
export { createTree, type TreeItem, type TreeAction, type TreeMove, type TreeBadge, type TreeValueOption, type TreeOptions, type TreeHandle } from './tree';
export { popover, startTour, type PopoverAction, type PopoverOptions, type PopoverHandle, type TourStep, type TourHandle } from './popover';
export { crmEntityUrl, type CrmEntityType } from './crm-url';
export { applyServerErrors, clearServerErrors } from './server-errors';

/* ── Мелочи ───────────────────────────────────────────────── */
export { plural }; // живёт в i18n.ts, отсюда — для совместимости
/** «5 записей», с разделителем тысяч */
export const formatCount = (n: number, forms: [string, string, string]) => `${new Intl.NumberFormat(intlLocale()).format(n)} ${plural(n, forms)}`;

