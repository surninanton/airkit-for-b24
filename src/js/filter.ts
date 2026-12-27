import { icon } from '../icons';
import { datepicker, type DatePickerHandle } from './calendar';
import { PERIOD_OPTIONS, type PeriodType, type PeriodValue } from './date';
import { bringToFront, h, html, onOutside, placeNear, pushLayer } from './dom';
import { modal } from './modal';
import { selectField } from './combobox';
import { openMenuUnder } from './context-menu';
import type { IconName } from '../icons';
import {
  chips, cleanValues, countActive, countText, isMode, optionText, toBitrixFilter, toQuery, type FilterCounts,
  type FilterField, type FilterMode, type FilterPreset, type FilterPresetAction, type FilterState, type FilterValues, type NumberRange,
} from './filter-model';
import { t } from './i18n';
import { fitFilterChips, watchFilterChips } from './filter-chips';

export interface FilterOptions {
  fields: FilterField[];
  presets?: FilterPreset[];
  /** начальное состояние (например, из $_GET, отрендеренного PHP в JSON) */
  state?: Partial<FilterState>;
  placeholder?: string;
  glass?: boolean;
  /** наибольшая ширина строки: по умолчанию 800px; число — px, 'none' — вся ширина контейнера */
  maxWidth?: number | string;
  /**
   * 'event' — только событие b24:filter-apply + onApply
   * 'get'   — перейти на ?filter[...] (удобно для PHP-страниц)
   */
  submit?: 'event' | 'get';
  queryPrefix?: string;
  /** поиск по мере ввода (мс задержки, по умолчанию 400) при submit: 'event'; 0 — только по Enter. Если onApply перезагружает страницу, ставьте 0 — иначе ввод оборвётся через 0,4 с */
  searchDebounce?: number;
  onApply?: (state: FilterState, restFilter: Record<string, unknown>) => void;
  /** пресеты изменились: сохранён новый, удалён, или сохранена настройка (порядок, имена, закреплённый); meta.forAll — чекбокс «Для всех» */
  onPresetsChange?: (presets: FilterPreset[], meta: { forAll: boolean }) => void;
  /** какие поля показаны в попапе (id); по умолчанию — поля с default !== false. Меняется через «Добавить поле» → onFieldsChange */
  visible?: string[];
  onFieldsChange?: (visible: string[]) => void;
  /** крестик «Скрыть поле» справа от каждого поля попапа: одним кликом убирает поле вместе со значением (как снятая галка в «Добавить поле»); по умолчанию да */
  fieldsRemovable?: boolean;
  /** настройка пресетов по ⚙ (порядок, закрепить, переименовать, удалить, «Вернуть по умолчанию»); по умолчанию да */
  presetsEditable?: boolean;
  /**
   * Панель быстрых фильтров — избранные пресеты (favorite) чипами: клик применяет пресет, повторный — снимает; активный подсвечен.
   * Контейнер (элемент или селектор) или { host, glass }; стекло по умолчанию — как у фильтра. Хэндл — filter.quickBar; отдельно — createFilterQuickBar(filter, host).
   */
  quickBar?: HTMLElement | string | { host: HTMLElement | string; glass?: boolean };
  /** в настройке пресетов — чекбокс «Для всех» (сохранить всем пользователям): onPresetsChange получит { forAll: true } */
  forAll?: boolean;
  /** действия над пресетом в настройке (⚙): у строки кнопка «⋯» с этими пунктами (одно действие с icon — кнопка-иконка); пусто — без кнопки */
  presetActions?: (preset: FilterPreset) => FilterPresetAction[];
  /** выбран пункт из presetActions; preset — копия сохранённого пресета */
  onPresetAction?: (actionId: string, preset: FilterPreset) => void;
}

export interface FilterHandle {
  /** контейнер фильтра — на нём события b24:filter-apply, b24:filter-change { state }, b24:filter-presets { presets } */
  element: HTMLElement;
  /** панель быстрых фильтров, если задана опцией quickBar */
  quickBar?: FilterQuickBarHandle;
  getState(): FilterState;
  /** без второго аргумента — только перерисовать фишки; `{ apply: true }` (или true) — применить (onApply, b24:filter-apply) */
  setState(state: Partial<FilterState>, apply?: boolean | { apply?: boolean }): void;
  /** открыть параметры; { focus: false } — не переносить фокус в первое поле (по умолчанию переносится) */
  open(options?: { focus?: boolean }): void;
  close(): void;
  /** обновить числа у пресетов и вариантов полей (undefined — убрать) */
  setCounts(counts: FilterCounts): void;
  getPresets(): FilterPreset[];
  /** обновить список пресетов снаружи без пересоздания фильтра (например, после сохранения общего пресета на сервере): текущее состояние и выбранный пресет сохраняются */
  setPresets(presets: FilterPreset[]): void;
  /** какие поля показаны в попапе */
  getVisibleFields(): string[];
  setVisibleFields(ids: string[]): void;
  destroy(): void;
}

/** Фильтр в духе main.ui.filter: строка с чипами + попап с пресетами и полями. */
export function createFilter(container: HTMLElement, options: FilterOptions): FilterHandle {
  const { placeholder = t('Фильтр и поиск'), glass, submit = 'event', queryPrefix = 'filter', searchDebounce = 400 } = options;
  let presets = [...(options.presets ?? [])];
  /** для «Вернуть по умолчанию» в настройке пресетов */
  const initialPresets = structuredClone(presets);
  /** пресеты изменились (сохранён, удалён, настроены, setPresets/setCounts) — панель быстрых фильтров перерисовывается */
  const emitPresets = () => container.dispatchEvent(new CustomEvent('b24:filter-presets', { detail: { presets } }));
  let fields = options.fields;
  let state: FilterState = { presetId: null, values: {}, search: '', ...options.state };
  // закреплённый пресет — начальное состояние пустого фильтра (как в портале)
  const pinned = presets.find((p) => p.pinned);
  if (pinned && !state.presetId && !Object.keys(state.values).length && !state.search) state = { ...state, presetId: pinned.id, values: structuredClone(pinned.values) };
  // черновик значений в попапе, применяется по «Найти»
  let draft: FilterState = structuredClone(state);
  const defaultFieldIds = () => fields.filter((f) => f.default !== false).map((f) => f.id);
  let visibleFields = new Set(options.visible ?? defaultFieldIds());
  const emitFields = () => options.onFieldsChange?.(fields.filter((f) => visibleFields.has(f.id)).map((f) => f.id));
  // настройка пресетов (⚙): черновик списка, пока не нажали «Сохранить»
  let editing = false;
  let draftPresets: FilterPreset[] = [];
  let renaming: string | null = null;
  let opened = false;
  let releaseLayer = () => {};
  const pickers: DatePickerHandle[] = [];

  /* ── Bar ── */
  const bar = h('div', { class: `b24-filter${glass ? ' b24-filter--glass' : ''}${options.maxWidth === 'none' ? ' b24-filter--full' : ''}`, role: 'search' });
  if (options.maxWidth != null && options.maxWidth !== 'none') bar.style.maxWidth = typeof options.maxWidth === 'number' ? `${options.maxWidth}px` : options.maxWidth;
  const chipsEl = h('div', { class: 'b24-filter__chips' });
  const input = h('input', { class: 'b24-filter__input', type: 'search', placeholder, 'aria-label': t('Поиск'), autocomplete: 'off', name: 'b24-filter-search', 'data-1p-ignore': '', 'data-lpignore': 'true' });
  const filterBtn = h('button', { type: 'button', class: 'b24-filter__icon', 'aria-label': t('Открыть фильтр'), 'aria-haspopup': 'dialog' }, html(icon('filter')));
  const clearBtn = h('button', { type: 'button', class: 'b24-filter__icon', 'aria-label': t('Сбросить фильтр') }, html(icon('close')));
  bar.append(chipsEl, input, filterBtn, clearBtn);
  container.append(bar);

  /* ── Popup ── */
  const popup = h('div', { class: 'b24-popup b24-root b24-filter-popup', hidden: true, role: 'dialog', 'aria-label': t('Фильтр'), style: 'background:var(--b24-bg-surface)' });
  const presetsEl = h('div', { class: 'b24-filter-popup__presets' });
  const fieldsEl = h('div', { class: 'b24-filter-popup__fields' });
  const main = h('div', { class: 'b24-filter-popup__main' }, fieldsEl);
  const footer = h('div', { class: 'b24-filter-popup__footer' });
  const applyBtn = h('button', { type: 'button', class: 'b24-btn b24-btn--primary' }, html(icon('search')), h('span', {}, t('Найти')));
  const resetBtn = h('button', { type: 'button', class: 'b24-btn b24-btn--link' }, t('Сбросить'));
  footer.append(applyBtn, resetBtn);
  // футер настройки пресетов: [Для всех] Сохранить · Отменить
  const editFooter = h('div', { class: 'b24-filter-popup__footer b24-filter-popup__footer--edit', hidden: '' });
  const forAllCb = h('input', { type: 'checkbox' }) as HTMLInputElement;
  const forAllLabel = h('label', { class: 'b24-check b24-filter-popup__for-all' }, forAllCb, h('span', {}, t('Для всех')));
  const saveEditBtn = h('button', { type: 'button', class: 'b24-btn b24-btn--success' }, t('Сохранить'));
  const cancelEditBtn = h('button', { type: 'button', class: 'b24-btn' }, t('Отменить'));
  if (options.forAll) editFooter.append(forAllLabel);
  editFooter.append(saveEditBtn, cancelEditBtn);
  main.append(footer, editFooter);
  popup.append(presetsEl, main);

  /* ── «Добавить поле»: попап со всеми полями чекбоксами в три колонки ── */
  const fieldsPopup = h('div', { class: 'b24-popup b24-root b24-filter-fields', hidden: true, role: 'dialog', 'aria-label': t('Добавить поле') });
  const fieldsGrid = h('div', { class: 'b24-filter-fields__grid' });
  fieldsPopup.append(fieldsGrid);
  let fieldsOpen = false;
  let offFieldsOutside = () => {};
  let releaseFieldsLayer = () => {};
  const addBtnEl = () => fieldsEl.querySelector<HTMLElement>('.b24-filter-popup__add');
  const renderFieldsGrid = () => {
    fieldsGrid.textContent = '';
    for (const f of fields) {
      const cb = h('input', { type: 'checkbox', value: f.id, checked: visibleFields.has(f.id) || draft.values[f.id] != null });
      cb.addEventListener('change', () => {
        if (cb.checked) visibleFields.add(f.id);
        else {
          visibleFields.delete(f.id);
          if (draft.values[f.id] != null) { const values = { ...draft.values }; delete values[f.id]; draft.values = values; }
        }
        emitFields();
        renderFields();
      });
      fieldsGrid.append(h('label', { class: 'b24-check b24-filter-fields__item' }, cb, h('span', {}, f.label)));
    }
  };
  const placeFields = () => { const a = addBtnEl(); if (a) placeNear(a, fieldsPopup); };
  const closeFields = () => {
    if (!fieldsOpen) return;
    fieldsOpen = false;
    fieldsPopup.hidden = true;
    offFieldsOutside();
    releaseFieldsLayer();
    addBtnEl()?.setAttribute('aria-expanded', 'false');
  };
  const openFields = () => {
    if (fieldsOpen) return;
    fieldsOpen = true;
    renderFieldsGrid();
    document.body.append(fieldsPopup);
    fieldsPopup.hidden = false;
    bringToFront(fieldsPopup);
    placeFields();
    addBtnEl()?.setAttribute('aria-expanded', 'true');
    offFieldsOutside = onOutside([fieldsPopup, '.b24-filter-popup__add'], () => closeFields());
    releaseFieldsLayer = pushLayer(closeFields);
    fieldsGrid.querySelector<HTMLElement>('input')?.focus();
  };

  const renderBar = () => {
    chipsEl.textContent = '';
    const list = chips(fields, state, presets);
    // все чипы в разметке; сколько видно — считает fitFilterChips (поле ввода ужимается первым, лишние — в «ещё N»)
    for (const c of list) {
      const remove = h('button', { type: 'button', class: 'b24-filter__chip-remove', 'aria-label': t('Убрать {name}', { name: c.label }) }, html(icon('close')));
      remove.addEventListener('click', (e) => {
        e.stopPropagation();
        if (c.key.startsWith('preset:')) setState({ presetId: null, values: {} }, true);
        else { const values = { ...state.values }; delete values[c.key]; setState({ presetId: null, values }, true); }
      });
      const chip = h('span', { class: 'b24-filter__chip', title: c.label }, h('span', {}, c.label), remove);
      chip.addEventListener('click', () => open());
      chipsEl.append(chip);
    }
    if (list.length > 1) {
      const more = h('span', { class: 'b24-filter__chip b24-filter__chip--more', hidden: '', 'data-total': String(list.length), 'data-label': t('ещё {n}', { n: '{n}' }) });
      more.addEventListener('click', () => open());
      chipsEl.append(more);
    }
    if (input.value !== state.search) input.value = state.search;
    clearBtn.hidden = !list.length && !state.search;
    input.placeholder = list.length ? '' : placeholder;
    fitFilterChips(bar);
    container.dispatchEvent(new CustomEvent('b24:filter-change', { detail: { state } }));
  };
  const stopChips = watchFilterChips(bar);

  /* ── Пресеты: список, «Сохранить фильтр», ⚙ настройка (порядок, закрепить, переименовать, удалить) ── */
  const editable = options.presetsEditable !== false;
  const startEdit = () => { editing = true; draftPresets = structuredClone(presets); renaming = null; closeFields(); render(); };
  const stopEdit = () => { editing = false; renaming = null; render(); };
  const render = () => { footer.hidden = editing; editFooter.hidden = !editing; popup.classList.toggle('is-editing', editing); renderPresets(); };
  const movePreset = (id: string, to: number) => {
    const from = draftPresets.findIndex((p) => p.id === id);
    if (from < 0 || to < 0 || to >= draftPresets.length || from === to) return;
    const [it] = draftPresets.splice(from, 1);
    draftPresets.splice(to, 0, it);
    renderPresets();
  };
  let dragId: string | null = null;
  // название и подпись (note) пресета — одним блоком, чтобы подпись шла второй строкой
  const nameEl = (p: FilterPreset) => (p.note
    ? h('span', { class: 'b24-filter-popup__preset-text' }, h('span', { class: 'b24-filter-popup__preset-name' }, p.name), h('span', { class: 'b24-filter-popup__preset-note' }, p.note))
    : h('span', { class: 'b24-filter-popup__preset-name' }, p.name));
  const renderPresets = () => {
    presetsEl.textContent = '';
    const list = editing ? draftPresets : presets;
    list.forEach((p, idx) => {
      const row = h('div', { class: `b24-filter-popup__preset${!editing && draft.presetId === p.id ? ' is-active' : ''}${p.pinned ? ' is-pinned' : ''}`, 'data-id': p.id });
      if (editing) {
        // ☰ — перетащить; с клавиатуры — стрелки вверх и вниз
        const grip = h('button', { type: 'button', class: 'b24-filter-popup__grip', 'aria-label': `${t('Переместить: стрелки вверх и вниз')}: ${p.name}` }, html(icon('menu', { size: 14 })));
        grip.addEventListener('keydown', (e) => {
          if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
          e.preventDefault();
          movePreset(p.id, idx + (e.key === 'ArrowUp' ? -1 : 1));
          presetsEl.querySelector<HTMLElement>(`[data-id="${p.id}"] .b24-filter-popup__grip`)?.focus();
        });
        row.setAttribute('draggable', 'true');
        row.addEventListener('dragstart', (e) => { dragId = p.id; row.classList.add('is-dragging'); e.dataTransfer?.setData('text/plain', p.id); if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'; });
        row.addEventListener('dragend', () => { dragId = null; row.classList.remove('is-dragging'); });
        row.addEventListener('dragover', (e) => {
          if (!dragId || dragId === p.id) return;
          e.preventDefault();
          const r = row.getBoundingClientRect();
          const after = e.clientY > r.top + r.height / 2;
          const from = draftPresets.findIndex((x) => x.id === dragId);
          let to = idx + (after ? 1 : 0);
          if (from < to) to--;
          if (from !== to) movePreset(dragId, to);
        });
        row.addEventListener('drop', (e) => e.preventDefault());
        row.append(grip);
        if (renaming === p.id) {
          const inp = h('input', { class: 'b24-input b24-input--sm b24-filter-popup__rename', value: p.name, 'aria-label': t('Название фильтра') }) as HTMLInputElement;
          const done = (commit: boolean) => { if (commit && inp.value.trim()) p.name = inp.value.trim(); renaming = null; renderPresets(); };
          inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); done(true); } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(false); } });
          inp.addEventListener('blur', () => { if (renaming === p.id) done(true); });
          row.append(inp);
          queueMicrotask(() => { inp.focus(); inp.select(); });
        } else {
          row.append(nameEl(p));
        }
        const tool = (name: 'pin' | 'star' | 'edit' | 'close', label: string, fn: () => void, cls = '') => {
          const b = h('button', { type: 'button', class: `b24-filter-popup__ptool${cls}`, 'aria-label': `${label}: ${p.name}`, title: label }, html(icon(name, { size: 14 })));
          b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
          row.append(b);
        };
        tool('pin', p.pinned ? t('Открепить') : t('Закрепить'), () => { const on = !p.pinned; draftPresets.forEach((x) => { x.pinned = false; }); p.pinned = on; renderPresets(); }, p.pinned ? ' is-on' : '');
        tool('star', p.favorite ? t('Убрать из избранного') : t('В избранное'), () => { p.favorite = !p.favorite; renderPresets(); }, p.favorite ? ' is-on' : '');
        if (!p.locked) tool('edit', t('Переименовать'), () => { renaming = p.id; renderPresets(); });
        if (!p.system && !p.locked) tool('close', t('Удалить'), () => { draftPresets = draftPresets.filter((x) => x.id !== p.id); renderPresets(); });
        // действия приложения над пресетом: «⋯» с меню или кнопка-иконка, если действие одно; колбэку — копия сохранённого пресета
        const acts = options.presetActions?.(p) ?? [];
        if (acts.length) {
          const single = acts.length === 1 && acts[0].icon ? acts[0] : null;
          const label = single ? single.label : t('Действия');
          const more = h('button', { type: 'button', class: 'b24-filter-popup__ptool b24-filter-popup__ptool--more', 'aria-label': `${label}: ${p.name}`, title: label, 'aria-haspopup': single ? undefined : 'menu' }, html(icon((single?.icon ?? 'more') as IconName, { size: 14 })));
          const src = () => structuredClone(presets.find((x) => x.id === p.id) ?? p);
          more.addEventListener('click', (e) => {
            e.stopPropagation();
            if (single) { options.onPresetAction?.(single.id, src()); return; }
            openMenuUnder(more, acts.map((a) => ({ label: a.label, icon: a.icon as IconName | undefined, danger: a.danger, onClick: () => options.onPresetAction?.(a.id, src()) })), { align: 'end' });
          });
          row.append(more);
        }
      } else {
        row.setAttribute('role', 'button');
        row.setAttribute('tabindex', '0');
        row.append(nameEl(p));
        if (p.pinned) row.append(html(icon('pin', { size: 12 })));
        if (p.favorite) row.append(html(icon('star', { size: 12 })));
        if (p.count != null) row.append(h('span', { class: `b24-counter b24-counter--${p.tone ?? 'gray'} b24-filter-popup__pcount` }, countText(p.count)));
        if (!p.system && !p.locked) {
          const del = h('span', { class: 'b24-filter__chip-remove b24-filter-popup__preset-remove', role: 'button', 'aria-label': t('Удалить пресет {name}', { name: p.name }) }, html(icon('close')));
          del.addEventListener('click', (e) => {
            e.stopPropagation();
            presets = presets.filter((x) => x.id !== p.id);
            if (draft.presetId === p.id) draft.presetId = null;
            options.onPresetsChange?.(presets, { forAll: false }); emitPresets();
            renderPresets();
          });
          row.append(del);
        }
        const pick = () => {
          draft = { ...draft, presetId: p.id, values: structuredClone(p.values) };
          for (const id of Object.keys(p.values)) visibleFields.add(id);
          renderPresets();
          renderFields();
        };
        row.addEventListener('click', pick);
        row.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
      }
      presetsEl.append(row);
    });
    const bottom = h('div', { class: 'b24-filter-popup__presets-bottom' });
    if (editing) {
      const restore = h('button', { type: 'button', class: 'b24-btn b24-btn--link b24-btn--sm b24-filter-popup__restore' }, t('Вернуть по умолчанию'));
      restore.addEventListener('click', () => { draftPresets = structuredClone(initialPresets); renaming = null; renderPresets(); });
      bottom.append(restore);
    } else {
      const save = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--sm b24-filter-popup__save' }, html(icon('plus')), h('span', {}, t('Сохранить фильтр')));
      save.addEventListener('click', async () => {
        const nameInput = h('input', { class: 'b24-input', value: t('Мой фильтр'), 'aria-label': t('Название фильтра'), autofocus: true });
        const m = modal({
          title: t('Сохранить фильтр'),
          size: 'sm',
          content: nameInput,
          buttons: [
            { text: t('Сохранить'), variant: 'primary', value: true },
            { text: t('Отмена'), variant: 'link', value: false },
          ],
        });
        nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') void m.close(true); });
        const ok = await m.result;
        const name = nameInput.value.trim();
        if (!ok || !name) return;
        const preset: FilterPreset = { id: `user_${Date.now()}`, name, values: cleanValues(fields, draft.values) };
        presets = [...presets, preset];
        draft.presetId = preset.id;
        options.onPresetsChange?.(presets, { forAll: false }); emitPresets();
        renderPresets();
      });
      bottom.append(save);
    }
    if (editable) {
      const gear = h('button', { type: 'button', class: 'b24-filter-popup__gear', 'aria-label': t('Настроить фильтры'), title: t('Настроить фильтры'), 'aria-pressed': String(editing) }, html(icon('settings', { size: 16 })));
      gear.addEventListener('click', () => (editing ? stopEdit() : startEdit()));
      bottom.append(gear);
    }
    presetsEl.append(bottom);
  };
  saveEditBtn.addEventListener('click', () => {
    presets = structuredClone(draftPresets);
    if (draft.presetId && !presets.some((p) => p.id === draft.presetId)) draft.presetId = null;
    options.onPresetsChange?.(presets, { forAll: !!(options.forAll && forAllCb.checked) }); emitPresets();
    forAllCb.checked = false;
    stopEdit();
  });
  cancelEditBtn.addEventListener('click', () => { forAllCb.checked = false; stopEdit(); });

  const setDraft = (id: string, value: unknown) => {
    draft.values = { ...draft.values, [id]: value as never };
    draft.presetId = null;
    presetsEl.querySelectorAll('.is-active').forEach((el) => el.classList.remove('is-active'));
  };

  const removable = options.fieldsRemovable !== false;
  const renderFields = () => {
    pickers.splice(0).forEach((p) => p.destroy());
    fieldsEl.textContent = '';
    for (const f of fields) {
      if (!visibleFields.has(f.id) && draft.values[f.id] == null) continue;
      const id = `b24f-${f.id}-${Math.random().toString(36).slice(2, 6)}`;
      const labelRow = h('div', { class: 'b24-filter-popup__label-row' }, h('label', { class: 'b24-field__label', for: id }, f.label));
      const wrap = h('div', { class: 'b24-filter-popup__field' }, labelRow);
      // контрол и крестик «Скрыть поле» справа от него в одной строке (у nullable в режиме «Не заполнено» контрола нет — крестик у подписи)
      const body = h('div', { class: 'b24-filter-popup__control' });
      const removeBtn = () => {
        const b = h('button', { type: 'button', class: 'b24-filter-popup__remove', 'aria-label': `${t('Скрыть поле')}: ${f.label}`, title: t('Скрыть поле') }, html(icon('close', { size: 16 })));
        b.addEventListener('click', () => {
          visibleFields.delete(f.id);
          if (draft.values[f.id] != null) { const values = { ...draft.values }; delete values[f.id]; draft.values = values; }
          emitFields();
          renderFields();
          addBtnEl()?.focus({ preventScroll: true });
        });
        return b;
      };
      const raw = draft.values[f.id];
      const mode: FilterMode | null = isMode(raw) ? raw : null;
      const v = mode ? undefined : raw;
      // поиск по отсутствию значения (nullable): у select — пункты в списке, у остальных — выбор «Значение / Не заполнено / Заполнено» у подписи
      const inSelect = f.type === 'select' || f.type === 'checkbox';
      if (f.nullable && !inSelect) {
        const ms = h('select', { class: 'b24-select b24-select--sm b24-filter-popup__mode', 'aria-label': `${f.label}: ${t('Значение')}` },
          h('option', { value: '' }, t('Значение')), h('option', { value: 'empty', selected: mode?.mode === 'empty' }, t('Не заполнено')), h('option', { value: 'filled', selected: mode?.mode === 'filled' }, t('Заполнено')));
        ms.addEventListener('change', () => { setDraft(f.id, ms.value ? { mode: ms.value as FilterMode['mode'] } : undefined); renderFields(); });
        labelRow.append(selectField(ms));
      }
      if (mode && !inSelect) { if (removable) labelRow.append(removeBtn()); fieldsEl.append(wrap); continue; }
      switch (f.type) {
        case 'text': {
          const el = h('input', { id, class: 'b24-input', value: (v as string) ?? '', placeholder: f.placeholder });
          el.addEventListener('input', () => setDraft(f.id, el.value));
          body.append(el);
          break;
        }
        case 'select':
        case 'checkbox': {
          const opts = f.type === 'checkbox' ? [{ value: 'Y', label: t('Да') }, { value: 'N', label: t('Нет') }] : f.options ?? [];
          const el = h('select', { id, class: 'b24-select' }, h('option', { value: '' }, t('Не выбрано')));
          if (f.nullable) el.append(h('option', { value: '__empty', selected: mode?.mode === 'empty' }, t('Не заполнено')), h('option', { value: '__filled', selected: mode?.mode === 'filled' }, t('Заполнено')));
          for (const o of opts) el.append(h('option', { value: o.value, selected: o.value === v }, optionText(o)));
          el.addEventListener('change', () => setDraft(f.id, el.value === '__empty' ? { mode: 'empty' } : el.value === '__filled' ? { mode: 'filled' } : el.value));
          body.append(selectField(el));
          break;
        }
        case 'multiselect': {
          const selected = new Set((v as string[]) ?? []);
          const row = h('div', { class: 'b24-row', id });
          for (const o of f.options ?? []) {
            const cb = h('input', { type: 'checkbox', value: o.value, checked: selected.has(o.value) });
            cb.addEventListener('change', () => {
              if (cb.checked) selected.add(o.value); else selected.delete(o.value);
              setDraft(f.id, [...selected]);
            });
            row.append(h('label', { class: 'b24-check' }, cb, h('span', {}, o.label, o.count != null ? h('span', { class: 'b24-filter-popup__count' }, countText(o.count)) : '')));
          }
          body.append(row);
          break;
        }
        case 'number': {
          const r = (v as NumberRange) ?? {};
          const from = h('input', { id, class: 'b24-input', inputmode: 'decimal', placeholder: t('от'), value: r.from ?? '' });
          const to = h('input', { class: 'b24-input', inputmode: 'decimal', placeholder: t('до'), value: r.to ?? '', 'aria-label': `${f.label} ${t('до')}` });
          const upd = () => setDraft(f.id, { from: from.value, to: to.value });
          from.addEventListener('input', upd);
          to.addEventListener('input', upd);
          body.append(h('div', { class: 'b24-filter-popup__field-row' }, from, h('span', { class: 'b24-filter-popup__sep' }, '—'), to));
          break;
        }
        case 'date': {
          const p = (v as PeriodValue) ?? { type: 'any' };
          const sel = h('select', { id, class: 'b24-select' });
          for (const o of PERIOD_OPTIONS) sel.append(h('option', { value: o.value, selected: o.value === p.type }, o.label));
          const row = h('div', { class: 'b24-filter-popup__field-row' }, selectField(sel));
          const addPicker = (key: 'from' | 'to', label: string) => {
            const inp = h('input', { class: 'b24-input', value: p[key] ?? '', 'aria-label': `${f.label}: ${label}` });
            const group = h('div', { class: 'b24-input-group b24-datepicker' }, inp, h('span', { class: 'b24-input-group__icon', 'data-b24-datepicker-toggle': true }, html(icon('calendar'))));
            row.append(group);
            pickers.push(datepicker(inp, {
              onChange: () => {
                const cur = (draft.values[f.id] as PeriodValue) ?? p;
                setDraft(f.id, { ...cur, [key]: inp.value });
              },
            }));
          };
          if (p.type === 'exact') addPicker('from', t('дата'));
          if (p.type === 'range') { addPicker('from', t('с')); row.append(h('span', { class: 'b24-filter-popup__sep' }, '—')); addPicker('to', t('по')); }
          sel.addEventListener('change', () => {
            setDraft(f.id, { type: sel.value as PeriodType });
            renderFields();
          });
          body.append(row);
          break;
        }
      }
      if (removable) body.append(removeBtn());
      wrap.append(body);
      fieldsEl.append(wrap);
    }

    const links = h('div', { class: 'b24-filter-popup__links' });
    const add = h('button', { type: 'button', class: 'b24-btn b24-btn--link b24-btn--sm b24-filter-popup__add', 'aria-haspopup': 'dialog', 'aria-expanded': String(fieldsOpen) }, t('Добавить поле'));
    add.addEventListener('click', () => (fieldsOpen ? closeFields() : openFields()));
    links.append(add);
    const restore = h('button', { type: 'button', class: 'b24-btn b24-btn--link b24-btn--sm b24-filter-popup__restore-fields' }, t('Вернуть поля по умолчанию'));
    restore.addEventListener('click', () => { visibleFields = new Set(defaultFieldIds()); emitFields(); renderFields(); });
    links.append(restore);
    fieldsEl.append(links);
    if (fieldsOpen) { renderFieldsGrid(); placeFields(); }
  };

  const position = () => { placeNear(bar, popup); };
  let offOutside = () => {};

  function open(opts: { focus?: boolean } = {}) {
    if (opened) return;
    opened = true;
    draft = structuredClone(state);
    for (const id of Object.keys(state.values)) visibleFields.add(id);
    render();
    renderFields();
    document.body.append(popup);
    popup.hidden = false;
    bringToFront(popup);
    bar.classList.add('is-open');
    filterBtn.setAttribute('aria-expanded', 'true');
    position();
    // клики в списках select, попапах календаря и времени, в окнах и меню считаем «внутри»
    offOutside = onOutside([popup, bar, '.b24-dialog, .b24-datepicker-popup, .b24-timepicker-popup, .b24-overlay, .b24-filter-fields, .b24-context-menu'], () => close());
    addEventListener('resize', position);
    releaseLayer = pushLayer(() => { close(); container.dispatchEvent(new CustomEvent('b24:filter-esc', { bubbles: true })); });
    if (opts.focus !== false) popup.querySelector<HTMLElement>('input,select')?.focus();
  }
  function close() {
    if (!opened) return;
    opened = false;
    closeFields();
    if (editing) { editing = false; renaming = null; forAllCb.checked = false; }
    popup.hidden = true;
    pickers.splice(0).forEach((p) => p.destroy());
    bar.classList.remove('is-open');
    filterBtn.setAttribute('aria-expanded', 'false');
    offOutside();
    removeEventListener('resize', position);
    releaseLayer();
  }

  function apply() {
    state = { ...state, values: cleanValues(fields, state.values) };
    renderBar();
    const rest = toBitrixFilter(fields, state);
    if (submit === 'get') {
      const url = new URL(location.href);
      [...url.searchParams.keys()].filter((k) => k.startsWith(`${queryPrefix}[`)).forEach((k) => url.searchParams.delete(k));
      toQuery(state, queryPrefix).forEach((v, k) => url.searchParams.append(k, v));
      location.href = url.toString();
      return;
    }
    container.dispatchEvent(new CustomEvent('b24:filter-apply', { detail: { state, filter: rest }, bubbles: true }));
    options.onApply?.(state, rest);
  }

  function setState(next: Partial<FilterState>, doApply: boolean | { apply?: boolean } = false) {
    state = { ...state, ...next };
    renderBar();
    if (typeof doApply === 'object' ? doApply.apply : doApply) apply();
  }

  applyBtn.addEventListener('click', () => {
    state = { ...draft, search: state.search };
    close();
    apply();
  });
  resetBtn.addEventListener('click', () => {
    draft = { presetId: null, values: {}, search: '' };
    render();
    renderFields();
  });
  filterBtn.addEventListener('click', (e) => { e.stopPropagation(); if (opened) close(); else open(); });
  clearBtn.addEventListener('click', (e) => { e.stopPropagation(); setState({ presetId: null, values: {}, search: '' }, true); });
  bar.addEventListener('click', (e) => { if (e.target === bar || e.target === chipsEl) input.focus(); });

  let timer: ReturnType<typeof setTimeout> | undefined;
  input.addEventListener('input', () => {
    state.search = input.value;
    clearBtn.hidden = !input.value && !countActive(fields, state.values);
    clearTimeout(timer);
    if (searchDebounce > 0 && submit === 'event') timer = setTimeout(apply, searchDebounce);
  });
  // параметры открываются сразу, как только курсор встал в строку поиска; фокус остаётся в строке, можно печатать
  input.addEventListener('focus', () => open({ focus: false }));
  input.addEventListener('click', () => open({ focus: false }));     // курсор уже в строке (после Esc) — клик открывает снова
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); clearTimeout(timer); close(); apply(); }
    if (e.key === 'Backspace' && !input.value && Object.keys(state.values).length) {
      const keys = Object.keys(cleanValues(fields, state.values));
      const values = { ...state.values };
      delete values[keys[keys.length - 1]];
      setState({ presetId: null, values }, true);
    }
  });

  renderBar();
  const handle: FilterHandle = {
    element: container,
    getState: () => structuredClone(state),
    setState,
    open,
    close,
    setCounts(c) {
      if (c.presets) presets = presets.map((p) => (p.id in c.presets! ? { ...p, count: c.presets![p.id] } : p));
      if (c.fields) fields = fields.map((f) => {
        const m = c.fields![f.id];
        return m && f.options ? { ...f, options: f.options.map((o) => (o.value in m ? { ...o, count: m[o.value] } : o)) } : f;
      });
      if (opened) { render(); renderFields(); }
      emitPresets();
    },
    getPresets: () => structuredClone(presets),
    setPresets(list) { presets = structuredClone(list); if (editing) draftPresets = structuredClone(list); if (opened) render(); emitPresets(); },
    getVisibleFields: () => fields.filter((f) => visibleFields.has(f.id)).map((f) => f.id),
    setVisibleFields(ids) { visibleFields = new Set(ids); if (opened) renderFields(); },
    destroy() { close(); stopChips(); popup.remove(); fieldsPopup.remove(); bar.remove(); clearTimeout(timer); handle.quickBar?.destroy(); },
  };
  if (options.quickBar) {
    const q = options.quickBar;
    const cfg = typeof q === 'object' && !(q instanceof Element) ? q : { host: q as HTMLElement | string };
    const host = typeof cfg.host === 'string' ? document.querySelector<HTMLElement>(cfg.host) : cfg.host;
    if (host) handle.quickBar = createFilterQuickBar(handle, host, { glass: cfg.glass ?? glass });
    else console.warn('[airkit-for-b24] createFilter: контейнер quickBar не найден', cfg.host);
  }
  return handle;
}

export interface FilterQuickBarOptions {
  /** стекло на тёмной шапке; по умолчанию — если контейнер внутри .b24-shell__header или шапки раздела без --light */
  glass?: boolean;
  /** aria-label панели (по умолчанию «Быстрые фильтры») */
  label?: string;
}
export interface FilterQuickBarHandle {
  element: HTMLElement;
  /** перерисовать (панель сама следит за b24:filter-change и b24:filter-presets) */
  refresh(): void;
  destroy(): void;
}

/**
 * Панель быстрых фильтров: избранные пресеты (preset.favorite) чипами, как сегменты «Канбан | Список» на шапке.
 * Клик применяет пресет (как выбор в попапе), повторный клик по активному — снимает; счётчик — preset.count (цвет — preset.tone),
 * обновляется через filter.setCounts({ presets: { id: n } }). Пустая панель (нет избранных) скрыта.
 */
export function createFilterQuickBar(filter: FilterHandle, host: HTMLElement, opts: FilterQuickBarOptions = {}): FilterQuickBarHandle {
  const glass = opts.glass ?? !!host.closest('.b24-shell__header, .b24-page-header:not(.b24-page-header--light)');
  const el = h('div', { class: `b24-filter-quick${glass ? ' b24-filter-quick--glass' : ''}`, role: 'group', 'aria-label': opts.label ?? t('Быстрые фильтры') });
  host.append(el);
  const refresh = () => {
    el.textContent = '';
    const state = filter.getState();
    const favs = filter.getPresets().filter((p) => p.favorite);
    el.hidden = !favs.length;
    for (const p of favs) {
      const active = state.presetId === p.id;
      const b = h('button', { type: 'button', class: `b24-filter-quick__item${active ? ' is-active' : ''}`, 'aria-pressed': String(active), 'data-id': p.id }, h('span', { class: 'b24-filter-quick__label' }, p.name));
      if (p.count != null) b.append(h('span', { class: `b24-counter b24-counter--${p.tone ?? 'gray'}` }, countText(p.count)));
      b.addEventListener('click', () => {
        if (active) filter.setState({ presetId: null, values: {} }, true);
        else filter.setState({ presetId: p.id, values: structuredClone(p.values) }, true);
      });
      el.append(b);
    }
  };
  const src = filter.element;
  src.addEventListener('b24:filter-change', refresh);
  src.addEventListener('b24:filter-presets', refresh);
  refresh();
  const bar: FilterQuickBarHandle = {
    element: el,
    refresh,
    destroy() { src.removeEventListener('b24:filter-change', refresh); src.removeEventListener('b24:filter-presets', refresh); el.remove(); if (filter.quickBar === bar) filter.quickBar = undefined; },
  };
  if (!filter.quickBar) filter.quickBar = bar;   // filter.destroy() уберёт и панель
  return bar;
}

/** Прочитать JSON-конфиг из <script type="application/json"> для data-b24-filter. */
export function readJsonConfig<T>(el: HTMLElement, attr = 'b24Filter'): T | null {
  const ref = el.dataset[attr];
  const script = ref ? document.querySelector<HTMLScriptElement>(ref) : el.querySelector<HTMLScriptElement>('script[type="application/json"]');
  try { return script ? (JSON.parse(script.textContent ?? '') as T) : null; } catch { return null; }
}

export type { FilterField, FilterPreset, FilterState, FilterValues };
