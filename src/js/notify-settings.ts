import { h } from './dom';
import { t } from './i18n';
import { openSidePanel, type SidePanelHandle } from './sidepanel';
import { timepicker, type TimePickerHandle } from './timepicker';
import { toast } from './toast';

/* ── Настройки уведомлений ──────────────────────────────────
 * Таблица «тип уведомления × канал доставки» с переключателями: строки — типы (с заголовками групп),
 * столбцы — каналы («В центре», «Звук», «На сайте», «В приложении», «Telegram / MAX»). Шапка столбцов липкая;
 * в узком месте (телефон) строки становятся карточками: название типа, под ним каналы списком.
 * Сверху — «Не беспокоить» и «Тихие часы с … до …».
 * createNotifySettings(host) — содержимое; openNotifySettings() — то же в слайдере (из «•••» центра уведомлений).
 */
export interface NotifySettingsChannel {
  id: string;
  label: string;
  /** подсказка у заголовка столбца (title) */
  hint?: string;
  /** весь канал недоступен: переключатели выключены и заблокированы */
  disabled?: boolean;
  /** метка у заголовка: true — «скоро», строка — свой текст; вместе с disabled — канал ещё не готов */
  soon?: boolean | string;
}
export interface NotifySettingsType {
  id: string;
  label: string;
  /** пояснение под названием типа */
  hint?: string;
}
export interface NotifySettingsGroup {
  title: string;
  types: NotifySettingsType[];
}
/** values[тип][канал] = вкл/выкл */
export type NotifySettingsValues = Record<string, Record<string, boolean>>;
export interface NotifyQuietHours {
  on: boolean;
  /** «22:00» */
  from: string;
  /** «08:00» */
  to: string;
}
export interface NotifySettingsState {
  values: NotifySettingsValues;
  dnd: boolean;
  quiet: NotifyQuietHours | null;
}
export interface NotifySettingsOptions {
  groups: NotifySettingsGroup[];
  channels: NotifySettingsChannel[];
  values?: NotifySettingsValues;
  /** нельзя изменить: locked[тип][канал] = true или строка-подсказка («Важные всегда приходят в центр») */
  locked?: Record<string, Record<string, true | string>>;
  /** подсказки ячеек (title): hints[тип][канал] */
  hints?: Record<string, Record<string, string>>;
  /** «Не беспокоить»: без onDndChange и onSave переключателя нет */
  dnd?: boolean;
  onDndChange?: (on: boolean) => void;
  /** каналы, которые глушит «Не беспокоить» (столбцы приглушаются), например ['sound', 'popup'] */
  dndChannels?: string[];
  /** «Тихие часы с … до …»: null / не задано и нет onQuietChange — блока нет */
  quiet?: NotifyQuietHours | null;
  onQuietChange?: (quiet: NotifyQuietHours) => void;
  /** переключили ячейку (сразу, автосохранение) */
  onChange?: (type: string, channel: string, on: boolean, values: NotifySettingsValues) => void;
  /** режим «Сохранить / Отмена» (только openNotifySettings): вернуть false — слайдер не закрывается */
  onSave?: (state: NotifySettingsState) => void | boolean | Promise<unknown>;
  /** подпись над таблицей */
  description?: string;
}
export interface NotifySettingsHandle {
  element: HTMLElement;
  getState(): NotifySettingsState;
  getValues(): NotifySettingsValues;
  setValues(values: NotifySettingsValues): void;
  setDnd(on: boolean): void;
  setQuiet(quiet: NotifyQuietHours | null): void;
  destroy(): void;
}

const clone = (v: NotifySettingsValues = {}): NotifySettingsValues => Object.fromEntries(Object.entries(v).map(([k, x]) => [k, { ...x }]));

const switchEl = (checked: boolean, label: string, attrs: Record<string, string> = {}) => {
  const input = h('input', { type: 'checkbox', role: 'switch', 'aria-label': label, ...attrs }) as HTMLInputElement;
  input.checked = checked;
  return { input, el: h('label', { class: 'b24-switch' }, input) };
};

export function createNotifySettings(host: HTMLElement, options: NotifySettingsOptions): NotifySettingsHandle {
  let values = clone(options.values);
  let dnd = !!options.dnd;
  let quiet: NotifyQuietHours | null = options.quiet ?? (options.onQuietChange ? { on: false, from: '22:00', to: '08:00' } : null);
  const dndSet = new Set(options.dndChannels ?? []);
  const pickers: TimePickerHandle[] = [];
  const cells = new Map<string, HTMLInputElement>();
  const key = (type: string, ch: string) => `${type}\u0000${ch}`;
  const lockOf = (type: string, ch: string) => options.locked?.[type]?.[ch];

  /* общий блок: «Не беспокоить», «Тихие часы» */
  const general = h('div', { class: 'b24-nset__general' });
  let dndInput: HTMLInputElement | null = null;
  if (options.onDndChange || options.onSave || options.dnd !== undefined) {
    const sw = switchEl(dnd, t('Не беспокоить'), { 'data-nset': 'dnd' });
    dndInput = sw.input;
    sw.input.addEventListener('change', () => { dnd = sw.input.checked; options.onDndChange?.(dnd); render(); });
    general.append(h('div', { class: 'b24-nset__opt' },
      h('div', { class: 'b24-nset__opt-text' }, h('b', {}, t('Не беспокоить')), h('span', {}, t('Без звука и всплывающих уведомлений; в центре уведомлений всё сохраняется'))),
      sw.el));
  }
  let quietInput: HTMLInputElement | null = null;
  let quietTimes: HTMLElement | null = null;
  if (quiet) {
    const sw = switchEl(quiet.on, t('Тихие часы'), { 'data-nset': 'quiet' });
    quietInput = sw.input;
    const emit = () => { if (quiet) options.onQuietChange?.({ ...quiet }); };
    const time = (field: 'from' | 'to', label: string) => {
      const input = h('input', { type: 'text', class: 'b24-input b24-input--sm b24-nset__time', inputmode: 'numeric', 'aria-label': label, 'data-nset': `quiet-${field}`, value: quiet![field] }) as HTMLInputElement;
      pickers.push(timepicker(input, { step: 30, onChange: (v) => { if (quiet && v) { quiet[field] = v; emit(); } } }));
      return input;
    };
    quietTimes = h('span', { class: 'b24-nset__times' }, t('с'), time('from', t('Тихие часы с')), t('до'), time('to', t('Тихие часы до')));
    sw.input.addEventListener('change', () => { quiet!.on = sw.input.checked; emit(); render(); });
    general.append(h('div', { class: 'b24-nset__opt' },
      h('div', { class: 'b24-nset__opt-text' }, h('b', {}, t('Тихие часы')), h('span', {}, t('В это время — как «Не беспокоить»')), quietTimes),
      sw.el));
  }

  /* таблица: шапка — каналы, строки — типы по группам */
  const chs = options.channels;
  const headRow = h('tr', {}, h('th', { class: 'b24-nset__type-h', scope: 'col' }, t('Уведомление')),
    ...chs.map((c) => h('th', { scope: 'col', 'data-channel': c.id, title: c.hint },
      h('span', { class: 'b24-nset__ch' }, c.label),
      ...(c.soon ? [h('span', { class: 'b24-badge b24-badge--gray b24-badge--sm b24-nset__soon' }, typeof c.soon === 'string' ? c.soon : t('скоро'))] : []))));
  const body = h('tbody', {});
  for (const g of options.groups) {
    body.append(h('tr', { class: 'b24-nset__group' }, h('th', { colspan: String(chs.length + 1), scope: 'colgroup' }, g.title)));
    for (const ty of g.types) {
      const row = h('tr', { class: 'b24-nset__row', 'data-type': ty.id },
        h('th', { scope: 'row', class: 'b24-nset__type' }, h('span', {}, ty.label), ...(ty.hint ? [h('small', {}, ty.hint)] : [])));
      for (const c of chs) {
        const lock = lockOf(ty.id, c.id);
        const on = c.disabled ? false : (values[ty.id]?.[c.id] ?? !!lock);
        const sw = switchEl(on, `${ty.label} — ${c.label}`, { 'data-type': ty.id, 'data-channel': c.id });
        if (c.disabled || lock) sw.input.disabled = true;
        const hint = typeof lock === 'string' ? lock : options.hints?.[ty.id]?.[c.id] ?? (c.disabled && c.soon ? (typeof c.soon === 'string' ? c.soon : t('Скоро')) : undefined);
        cells.set(key(ty.id, c.id), sw.input);
        sw.input.addEventListener('change', () => {
          (values[ty.id] ??= {})[c.id] = sw.input.checked;
          options.onChange?.(ty.id, c.id, sw.input.checked, clone(values));
        });
        row.append(h('td', { 'data-channel': c.id, 'data-label': c.soon ? `${c.label} · ${typeof c.soon === 'string' ? c.soon : t('скоро')}` : c.label, title: hint, class: lock ? 'is-locked' : undefined }, sw.el));
      }
      body.append(row);
    }
  }
  const table = h('table', { class: 'b24-nset__table' }, h('thead', {}, headRow), body);
  const root = h('div', { class: 'b24-nset b24-root' },
    ...(general.childElementCount ? [general] : []),
    ...(options.description ? [h('p', { class: 'b24-nset__desc' }, options.description)] : []),
    h('div', { class: 'b24-nset__scroll' }, table));
  host.append(root);

  const render = () => {
    for (const c of chs) root.querySelectorAll<HTMLElement>(`[data-channel="${CSS.escape(c.id)}"]:is(th, td)`).forEach((el) => el.classList.toggle('is-muted', dnd && dndSet.has(c.id)));
    root.classList.toggle('is-dnd', dnd);
    if (quietTimes) quietTimes.classList.toggle('is-off', !quiet?.on);
  };
  const sync = () => {
    for (const g of options.groups) for (const ty of g.types) for (const c of chs) {
      const input = cells.get(key(ty.id, c.id));
      if (input && !c.disabled) input.checked = values[ty.id]?.[c.id] ?? !!lockOf(ty.id, c.id);
    }
  };
  render();

  return {
    element: root,
    getState: () => ({ values: clone(values), dnd, quiet: quiet ? { ...quiet } : null }),
    getValues: () => clone(values),
    setValues(v) { values = clone(v); sync(); },
    setDnd(on) { dnd = on; if (dndInput) dndInput.checked = on; render(); },
    setQuiet(q) {
      if (!q || !quiet || !quietInput) return;
      quiet = { ...q };
      quietInput.checked = q.on;
      root.querySelector<HTMLInputElement>('[data-nset="quiet-from"]')!.value = q.from;
      root.querySelector<HTMLInputElement>('[data-nset="quiet-to"]')!.value = q.to;
      render();
    },
    destroy() { pickers.forEach((p) => p.destroy()); root.remove(); },
  };
}

/** Настройки уведомлений в слайдере. С onSave — «Сохранить / Отмена», без — автосохранение через onChange и «Закрыть». */
export function openNotifySettings(options: NotifySettingsOptions & { title?: string; width?: number; onClose?: () => void }): NotifySettingsHandle & { panel: SidePanelHandle } {
  const host = h('div', { class: 'b24-nset-host' });
  const handle = createNotifySettings(host, options);
  const footer = document.createDocumentFragment();
  if (options.onSave) {
    const save = h('button', { type: 'button', class: 'b24-btn b24-btn--success', 'data-nset': 'save' }, t('Сохранить')) as HTMLButtonElement;
    const cancel = h('button', { type: 'button', class: 'b24-btn b24-btn--link', 'data-nset': 'cancel' }, t('Отмена'));
    save.addEventListener('click', async () => {
      save.disabled = true;
      save.classList.add('b24-btn--loading');
      try {
        const r = await options.onSave!(handle.getState());
        if (r !== false) void panel.close();
      } catch (err) {
        toast(err instanceof Error && err.message ? err.message : t('Не удалось сохранить'), { type: 'danger' });
      } finally { save.disabled = false; save.classList.remove('b24-btn--loading'); }
    });
    cancel.addEventListener('click', () => void panel.close());
    footer.append(save, cancel);
  } else {
    const close = h('button', { type: 'button', class: 'b24-btn b24-btn--secondary', 'data-nset': 'close' }, t('Закрыть'));
    close.addEventListener('click', () => void panel.close());
    footer.append(close);
  }
  const panel = openSidePanel({
    title: options.title ?? t('Настройки уведомлений'),
    content: host,
    footer,
    width: options.width ?? 880,
    onClose: () => { handle.destroy(); options.onClose?.(); },
  });
  panel.element.classList.add('b24-nset-panel', 'b24-sidepanel--full-mobile');
  return Object.assign(handle, { panel });
}
