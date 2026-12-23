import { escapeHtml } from './dom';
import { t } from './i18n';

/** Ключ сортировки: kind 0 — число, 1 — дата/время (мс или секунды), 2 — текст, 3 — пусто */
export interface SortKey { kind: 0 | 1 | 2 | 3; num: number; text: string }
const EMPTY_RE = /^[\s\u00a0—–-]*$/;
const DATE_RE = /^(\d{1,2})\.(\d{1,2})(?:\.(\d{2}|\d{4}))?(?:(?:,|\s|T)+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/;
const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})(?:[T\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/;
const TIME_RE = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/;
/** одно число с необязательным текстом до и после: «1 990 ₽», «от 100 000», «12 350,50 ₽», «-5%», «3 шт», «99+»; «v2.1.3» и телефон — текст */
const NUM_RE = /^[^\d\-+−]*?([-+−]?\d(?:[\d\s\u00a0\u202f]*\d)?(?:[.,]\d+)?)\s*[^\d]*$/;
/**
 * Разобрать текст ячейки в ключ сортировки: деньги и единицы (₽, %, мин, ч, шт…) — число; dd.mm[.yyyy][ HH:MM] и ISO — дата
 * (без года — текущий); HH:MM — время; «», «—», «-» — пусто (встаёт в конец при любом направлении); остальное — текст.
 */
export function sortKey(raw: string): SortKey {
  const s = raw.replace(/\s+/g, ' ').trim();
  if (EMPTY_RE.test(s)) return { kind: 3, num: 0, text: '' };
  let m = ISO_RE.exec(s);
  if (m) return { kind: 1, num: new Date(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0)).getTime(), text: s };
  m = DATE_RE.exec(s);
  if (m && +m[1] >= 1 && +m[1] <= 31 && +m[2] >= 1 && +m[2] <= 12) {
    const year = m[3] == null ? new Date().getFullYear() : m[3].length === 2 ? 2000 + +m[3] : +m[3];
    return { kind: 1, num: new Date(year, +m[2] - 1, +m[1], +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0)).getTime(), text: s };
  }
  m = TIME_RE.exec(s);
  if (m && +m[1] < 24 && +m[2] < 60) return { kind: 1, num: (+m[1] * 60 + +m[2]) * 60 + +(m[3] ?? 0), text: s };
  m = NUM_RE.exec(s);
  if (m) {
    const n = parseFloat(m[1].replace(/[\s\u00a0\u202f]/g, '').replace('−', '-').replace(',', '.'));
    if (!isNaN(n)) return { kind: 0, num: n, text: s };
  }
  return { kind: 2, num: 0, text: s };
}
const sortCollator = () => new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
/** Сравнение ключей одного направления (без учёта пустых): разные виды — число < дата < текст */
export function compareSortKeys(a: SortKey, b: SortKey, collator = sortCollator()): number {
  if (a.kind !== b.kind) return a.kind - b.kind;
  return a.kind === 2 ? collator.compare(a.text, b.text) : a.num - b.num;
}

/**
 * Клиентская сортировка таблицы: <table data-b24-sortable> и <th aria-sort="none">.
 * Значение ячейки берётся из data-sort-value, иначе из текста, и разбирается sortKey(): «1 990 ₽» — число, «15.11 18:27» — дата,
 * «9:05» — время, «—» — пусто. Пустые всегда в конце (th[data-sort-empty="natural"] — как обычное наименьшее значение).
 */
export function initSortableTable(table: HTMLTableElement): void {
  if (table.dataset.b24Ready) return;
  table.dataset.b24Ready = '1';
  const heads = Array.from(table.tHead?.rows[0]?.cells ?? []);
  heads.forEach((th) => {
    if (!th.hasAttribute('aria-sort')) return;
    th.tabIndex = 0;
    const run = () => {
      // номер столбца — на момент клика: грид мог переставить или добавить столбцы
      const index = Array.from(th.parentElement!.children).indexOf(th);
      const allHeads = Array.from(th.parentElement!.children) as HTMLTableCellElement[];
      const dir = th.getAttribute('aria-sort') === 'ascending' ? 'descending' : 'ascending';
      allHeads.forEach((other) => other.hasAttribute('aria-sort') && other.setAttribute('aria-sort', 'none'));
      th.setAttribute('aria-sort', dir);
      const event = new CustomEvent('b24:sort', { detail: { index, key: th.dataset.key, dir }, bubbles: true, cancelable: true });
      if (!table.dispatchEvent(event)) return; // серверная сортировка: preventDefault()
      const body = table.tBodies[0];
      // строка «нет данных» / группа (одна ячейка на всю ширину) не сортируется; дочерние tr[data-parent] идут за родителем
      const all = Array.from(body.rows).filter((r) => !(r.cells.length === 1 && r.cells[0].colSpan > 1));
      const rows = all.filter((r) => r.dataset.parent === undefined);
      const kids = all.filter((r) => r.dataset.parent !== undefined);
      const withKids = (r: HTMLTableRowElement): HTMLTableRowElement[] => [r, ...kids.filter((k) => k.dataset.parent === r.dataset.id).flatMap(withKids)];
      const keys = new Map<HTMLTableRowElement, SortKey>();
      const emptyNatural = th.dataset.sortEmpty === 'natural';
      for (const row of rows) {
        const cell = row.cells[index];
        const k = sortKey(cell?.dataset.sortValue ?? cell?.textContent ?? '');
        keys.set(row, emptyNatural && k.kind === 3 ? { kind: 2, num: 0, text: '' } : k);   // natural: пусто — наименьший текст, как раньше
      }
      const collator = sortCollator();
      rows.sort((a, b) => {
        const ka = keys.get(a)!, kb = keys.get(b)!;
        // пустые — в конец при любом направлении
        if (!emptyNatural && (ka.kind === 3) !== (kb.kind === 3)) return ka.kind === 3 ? 1 : -1;
        const cmp = compareSortKeys(ka, kb, collator);
        return dir === 'ascending' ? cmp : -cmp;
      });
      body.append(...rows.flatMap(withKids));
    };
    th.addEventListener('click', run);
    th.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); run(); } });
  });

  initTableSelection(table);
}

const selectionReady = new WeakSet<HTMLTableElement>();
/** Пересчитать «выбрать все» (thead input[data-b24-check-all]), aria-selected строк и послать b24:selection { count } */
export function syncTableSelection(table: HTMLTableElement): number {
  const boxes = Array.from(table.querySelectorAll<HTMLInputElement>('tbody input[type="checkbox"]'));
  const n = boxes.filter((b) => b.checked).length;
  const all = table.querySelector<HTMLInputElement>('thead input[data-b24-check-all]');
  if (all) { all.checked = n > 0 && n === boxes.length; all.indeterminate = n > 0 && n < boxes.length; }
  boxes.forEach((b) => b.closest('tr')?.setAttribute('aria-selected', String(b.checked)));
  table.dispatchEvent(new CustomEvent('b24:selection', { detail: { count: n }, bubbles: true }));
  return n;
}
/** Выделение строк чекбоксами: «выбрать все» в шапке и событие b24:selection. Одна инициализация на таблицу
 *  (вызывают initSortableTable и initGrid — грид больше не зависит от data-b24-sortable). */
export function initTableSelection(table: HTMLTableElement): void {
  if (selectionReady.has(table)) return;
  selectionReady.add(table);
  const all = table.querySelector<HTMLInputElement>('thead input[data-b24-check-all]');
  all?.addEventListener('change', () => { table.querySelectorAll<HTMLInputElement>('tbody input[type="checkbox"]').forEach((b) => { b.checked = all.checked; }); syncTableSelection(table); });
  table.addEventListener('change', (e) => { if ((e.target as HTMLElement).closest('tbody')) syncTableSelection(table); });
}

/* ── Богатые ячейки ─────────────────────────────────────── */
export interface DiffOptions {
  /** подпись поля перед значениями */
  field?: string;
  /** текст пустого значения */
  emptyText?: string;
}

const isEmptyValue = (v: unknown) => v == null || v === '';

/** «Поле: ~~было~~ → станет»; одинаковые — «значение (без изменений)», пустые — «пусто» */
export function diffHtml(before: unknown, after: unknown, options: DiffOptions = {}): string {
  const empty = `<span class="b24-diff__empty">${escapeHtml(options.emptyText ?? t('пусто'))}</span>`;
  const val = (v: unknown) => (isEmptyValue(v) ? empty : escapeHtml(String(v)));
  const field = options.field ? `<span class="b24-diff__field">${escapeHtml(options.field)}</span>` : '';
  if (String(before ?? '') === String(after ?? '')) return `<span class="b24-diff b24-diff--same">${field}<span class="b24-diff__value">${val(after)}</span></span>`;
  // «пусто» не зачёркиваем и не подсвечиваем — это не значение
  const old = isEmptyValue(before) ? empty : `<del>${val(before)}</del>`;
  const next = isEmptyValue(after) ? empty : `<ins>${val(after)}</ins>`;
  return `<span class="b24-diff">${field}${old}<span class="b24-diff__arrow" aria-label="${escapeHtml(t('станет'))}">→</span>${next}</span>`;
}

/** Ссылка-чип на карточку: «#123 ООО Ромашка» */
export function chipHtml(title: string, options: { href?: string; id?: string | number; avatar?: string } = {}): string {
  const tag = options.href ? 'a' : 'span';
  const href = options.href ? ` href="${escapeHtml(options.href)}" target="_top"` : '';
  const id = options.id != null ? `<span class="b24-chip__id">#${escapeHtml(String(options.id))}</span>` : '';
  const avatar = options.avatar ? `<img class="b24-avatar" src="${escapeHtml(options.avatar)}" alt="">` : '';
  return `<${tag} class="b24-chip"${href}>${avatar}${id}<span>${escapeHtml(title)}</span></${tag}>`;
}
