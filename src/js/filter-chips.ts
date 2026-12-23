/* ── Чипы в строке фильтра: сколько помещается ───────────────
 * Поле ввода ужимается до своего min-width первым; чипы не сжимаются и не режутся: те, что не влезли,
 * прячутся (hidden), а их число — на чипе «ещё N». Один чип всегда виден (если надо — с многоточием).
 * Общее для createFilter и <Filter>.
 */
const px = (v: string) => parseFloat(v) || 0;

export function fitFilterChips(bar: HTMLElement): void {
  const chipsEl = bar.querySelector<HTMLElement>('.b24-filter__chips');
  const input = bar.querySelector<HTMLElement>('.b24-filter__input');
  if (!chipsEl || !input) return;
  const chips = Array.from(chipsEl.querySelectorAll<HTMLElement>('.b24-filter__chip:not(.b24-filter__chip--more)'));
  const more = chipsEl.querySelector<HTMLElement>('.b24-filter__chip--more');
  const total = Number(more?.dataset.total) || chips.length;
  chips.forEach((c) => { c.hidden = false; c.style.maxWidth = ''; });
  if (!chips.length) { if (more) more.hidden = true; return; }
  const barW = bar.clientWidth;
  if (!barW) return;
  const cs = getComputedStyle(bar);
  const gap = px(cs.columnGap);
  let other = 0;
  for (const el of Array.from(bar.children) as HTMLElement[]) {
    if (el === chipsEl || el === input || el.hidden) continue;
    other += el.getBoundingClientRect().width + gap;
  }
  const inputMin = px(getComputedStyle(input).minWidth) || 60;
  const avail = barW - px(cs.paddingLeft) - px(cs.paddingRight) - other - inputMin - gap;
  const cgap = px(getComputedStyle(chipsEl).columnGap);
  const widths = chips.map((c) => c.getBoundingClientRect().width);
  let moreW = 0;
  if (more) { more.hidden = false; more.textContent = more.dataset.label!.replace('{n}', String(total)); moreW = more.getBoundingClientRect().width; }
  const fits = (k: number) => {
    const hiddenN = total - k;
    let w = 0;
    for (let i = 0; i < k; i++) w += widths[i] + (i ? cgap : 0);
    if (hiddenN > 0) w += moreW + (k ? cgap : 0);
    return w <= avail + 0.5;
  };
  let k = chips.length;
  while (k > 1 && !fits(k)) k--;
  if (k === 1 && !fits(1)) {
    // даже первый не влез: режем его многоточием, но крестик остаётся
    const reserve = total > 1 ? moreW + cgap : 0;
    chips[0].style.maxWidth = `${Math.max(64, Math.floor(avail - reserve))}px`;
  }
  chips.forEach((c, i) => { c.hidden = i >= k; });
  if (more) {
    const hiddenN = total - k;
    more.hidden = hiddenN <= 0;
    more.textContent = more.dataset.label!.replace('{n}', String(hiddenN));
  }
}

/** Пересчитывать при изменении ширины строки и после загрузки шрифтов; вернёт функцию остановки. */
export function watchFilterChips(bar: HTMLElement): () => void {
  let raf = 0;
  const schedule = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => fitFilterChips(bar)); };
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null;
  ro?.observe(bar);
  void document.fonts?.ready.then(schedule);
  return () => { cancelAnimationFrame(raf); ro?.disconnect(); };
}
