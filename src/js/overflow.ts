/* ── «Ещё ▾» для не поместившихся элементов ────────────────────
 * Один алгоритм для чипов фильтров, вкладок и кнопок: сбросить hidden, измерить, показывать слева направо,
 * пока помещается рядом с кнопкой «Ещё»; активный элемент остаётся на виду (вытесняет последние показанные).
 * Меню раздела (topnav-more.ts) и футер панели (sidepanel.ts) живут своей логикой: там считаются счётчики и строки.
 */
export interface FitOverflowOptions {
  /** контейнер, по ширине которого считаем (clientWidth, columnGap) */
  container: HTMLElement;
  /** элементы, которые можно прятать (в порядке показа) */
  items: HTMLElement[];
  /** кнопка «Ещё»: показывается, когда что-то спрятано */
  more: HTMLElement;
  /** элементы, которые всегда видны и занимают место (например, значок сортировки) */
  reserve?: HTMLElement[];
  /** первый элемент не прячется никогда («Все») */
  keepFirst?: boolean;
  /** активный элемент — остаётся на виду, даже если не помещается по порядку */
  isActive?: (el: HTMLElement) => boolean;
}
/** Возвращает спрятанные элементы (в исходном порядке). Контейнер без ширины (display:none) — ничего не прячет. */
export function fitOverflow(o: FitOverflowOptions): HTMLElement[] {
  const { container, items, more } = o;
  items.forEach((x) => { x.hidden = false; });
  more.hidden = true;
  const avail = container.clientWidth;
  if (!avail || items.length < 2) return [];
  const gap = parseFloat(getComputedStyle(container).columnGap) || 0;
  const reserve = (o.reserve ?? []).reduce((a, x) => a + x.offsetWidth + gap, 0);
  const widths = items.map((x) => x.offsetWidth);
  const total = widths.reduce((a, w) => a + w, 0) + gap * (items.length - 1) + reserve;
  if (total <= avail) return [];
  more.hidden = false;
  const room = avail - more.offsetWidth - gap - reserve;
  const shown = new Set<number>();
  let used = 0;
  const take = (i: number) => { shown.add(i); used += widths[i] + (shown.size > 1 ? gap : 0); };
  if (o.keepFirst) take(0);
  for (let i = o.keepFirst ? 1 : 0; i < items.length; i++) {
    const w = widths[i] + (shown.size ? gap : 0);
    if (used + w > room) break;
    take(i);
  }
  const ai = o.isActive ? items.findIndex(o.isActive) : -1;
  if (ai >= 0 && !shown.has(ai)) {
    const need = widths[ai] + (shown.size ? gap : 0);
    const order = [...shown].filter((i) => !(o.keepFirst && i === 0)).sort((a, b) => b - a);
    while (order.length && used + need > room) { const k = order.shift()!; shown.delete(k); used -= widths[k] + gap; }
    shown.add(ai);
  }
  items.forEach((x, i) => { x.hidden = !shown.has(i); });
  return items.filter((_, i) => !shown.has(i));
}
