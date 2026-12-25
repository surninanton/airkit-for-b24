import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PeriodValue } from '../js/date';
import {
  chips, cleanValues, countActive, countText, isMode, optionText, toBitrixFilter,
  type FilterField, type FilterMode, type FilterPreset, type FilterPresetAction, type FilterState, type FilterValue, type NumberRange,
} from '../js/filter-model';
import { openMenuUnder } from '../js/context-menu';
import type { IconName } from '../icons';
import { Button } from './Button';
import { Checkbox, Input, Select } from './Form';
import { Icon } from './Icon';
import { Modal, Popover } from './Overlay';
import { PeriodPicker } from './DatePicker';
import { cx } from './utils';
import { t } from '../js/i18n';
import { fitFilterChips, watchFilterChips } from '../js/filter-chips';

export interface FilterProps {
  fields: FilterField[];
  presets?: FilterPreset[];
  /** пресеты изменились: сохранён новый, удалён или сохранена настройка (⚙: порядок, имена, закреплённый); meta.forAll — чекбокс «Для всех» */
  onPresetsChange?: (presets: FilterPreset[], meta: { forAll: boolean }) => void;
  /** какие поля показаны в попапе; по умолчанию — с default !== false; меняется через «Добавить поле» → onFieldsChange */
  visible?: string[];
  onFieldsChange?: (visible: string[]) => void;
  /** крестик «Скрыть поле» справа от каждого поля: убирает поле вместе со значением одним кликом; по умолчанию да */
  fieldsRemovable?: boolean;
  /** настройка пресетов по ⚙; по умолчанию да (если есть onPresetsChange) */
  presetsEditable?: boolean;
  /** действия над пресетом в настройке (⚙): кнопка «⋯» с меню (одно действие с icon — кнопка-иконка) */
  presetActions?: (preset: FilterPreset) => FilterPresetAction[];
  onPresetAction?: (actionId: string, preset: FilterPreset) => void;
  /** чекбокс «Для всех» в настройке пресетов */
  forAll?: boolean;
  /** контролируемое состояние. Закреплённый пресет (pinned) для начального состояния — pinnedState(presets) */
  value: FilterState;
  onChange: (state: FilterState, restFilter: Record<string, unknown>) => void;
  placeholder?: string;
  glass?: boolean;
  /** наибольшая ширина строки: по умолчанию 800px; число — px, 'none' — вся ширина контейнера */
  maxWidth?: number | string;
  /** задержка поиска при вводе, мс; 0 — только Enter */
  searchDebounce?: number;
  className?: string;
}

export const emptyFilterState: FilterState = { presetId: null, values: {}, search: '' };
/** начальное состояние по закреплённому пресету (pinned), иначе пустое — для value контролируемого <Filter> */
export const pinnedState = (presets: FilterPreset[]): FilterState => {
  const p = presets.find((x) => x.pinned);
  return p ? { presetId: p.id, values: structuredClone(p.values), search: '' } : emptyFilterState;
};

export function Filter({
  fields, presets = [], onPresetsChange, value, onChange, placeholder = t('Фильтр и поиск'), glass, searchDebounce = 400, className, maxWidth,
  visible: visibleProp, onFieldsChange, fieldsRemovable = true, presetsEditable = true, forAll, presetActions, onPresetAction,
}: FilterProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<FilterState>(value);
  const [search, setSearch] = useState(value.search);
  const defaultIds = () => fields.filter((f) => f.default !== false).map((f) => f.id);
  const [visible, setVisibleRaw] = useState<Set<string>>(() => new Set(visibleProp ?? defaultIds()));
  const setVisible = (upd: (v: Set<string>) => Set<string>, notify = false) => setVisibleRaw((v) => { const n = upd(v); if (notify) onFieldsChange?.(fields.filter((f) => n.has(f.id)).map((f) => f.id)); return n; });
  const [fieldsOpen, setFieldsOpen] = useState(false);
  const addRef = useRef<HTMLButtonElement>(null);
  // настройка пресетов (⚙)
  const [editing, setEditing] = useState(false);
  const [draftPresets, setDraftPresets] = useState<FilterPreset[]>([]);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [forAllOn, setForAllOn] = useState(false);
  const startEdit = () => { setDraftPresets(structuredClone(presets)); setRenaming(null); setFieldsOpen(false); setEditing(true); };
  const stopEdit = () => { setEditing(false); setRenaming(null); setForAllOn(false); };
  const movePreset = (id: string, to: number) => setDraftPresets((list) => {
    const from = list.findIndex((p) => p.id === id);
    if (from < 0 || to < 0 || to >= list.length || from === to) return list;
    const next = [...list]; const [it] = next.splice(from, 1); next.splice(to, 0, it); return next;
  });
  const dragId = useRef<string | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);
  const [presetName, setPresetName] = useState(() => t('Мой фильтр'));
  const barRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => setSearch(value.search), [value.search]);
  // чипы: поле ввода ужимается первым, лишние чипы — в «ещё N» (см. filter-chips.ts)
  useLayoutEffect(() => (barRef.current ? watchFilterChips(barRef.current) : undefined), []);
  useLayoutEffect(() => { if (barRef.current) fitFilterChips(barRef.current); });

  const emit = (next: FilterState) => {
    const clean = { ...next, values: cleanValues(fields, next.values) };
    onChange(clean, toBitrixFilter(fields, clean));
  };

  const openPopup = () => {
    setDraft(value);
    setVisible((v) => new Set([...v, ...Object.keys(value.values)]));
    setOpen(true);
  };

  const setField = (id: string, v: FilterValue) => setDraft((d) => ({ ...d, presetId: null, values: { ...d.values, [id]: v } }));

  const list = chips(fields, value, presets);
  const hasAny = list.length > 0 || !!value.search;

  const renderField = (f: FilterField) => {
    const raw = draft.values[f.id];
    const mode: FilterMode | null = isMode(raw) ? raw : null;
    const v = mode ? undefined : raw;
    const id = `b24f-${f.id}`;
    const inSelect = f.type === 'select' || f.type === 'checkbox';
    let control: React.ReactNode = null;
    switch (mode && !inSelect ? 'none' : f.type) {
      case 'text':
        control = <Input id={id} value={(v as string) ?? ''} placeholder={f.placeholder} onChange={(e) => setField(f.id, e.target.value)} />;
        break;
      case 'select':
      case 'checkbox':
        control = (
          <Select
            id={id}
            value={mode ? `__${mode.mode}` : (v as string) ?? ''}
            onChange={(e) => setField(f.id, e.target.value === '__empty' ? { mode: 'empty' } : e.target.value === '__filled' ? { mode: 'filled' } : e.target.value)}
            options={[{ value: '', label: t('Не выбрано') }, ...(f.nullable ? [{ value: '__empty', label: t('Не заполнено') }, { value: '__filled', label: t('Заполнено') }] : []), ...(f.type === 'checkbox' ? [{ value: 'Y', label: t('Да') }, { value: 'N', label: t('Нет') }] : (f.options ?? []).map((o) => ({ value: o.value, label: optionText(o) })))]}
          />
        );
        break;
      case 'multiselect': {
        const sel = new Set((v as string[]) ?? []);
        control = (
          <div className="b24-row" id={id} style={{ ['--b24-gap' as string]: '14px' }}>
            {f.options?.map((o) => (
              <Checkbox
                key={o.value}
                label={o.count != null ? <>{o.label}<span className="b24-filter-popup__count">{countText(o.count)}</span></> : o.label}
                checked={sel.has(o.value)}
                onChange={(e) => {
                  const next = new Set(sel);
                  if (e.target.checked) next.add(o.value); else next.delete(o.value);
                  setField(f.id, [...next]);
                }}
              />
            ))}
          </div>
        );
        break;
      }
      case 'number': {
        const r = (v as NumberRange) ?? {};
        control = (
          <div className="b24-filter-popup__field-row">
            <Input id={id} inputMode="decimal" placeholder={t('от')} value={r.from ?? ''} onChange={(e) => setField(f.id, { ...r, from: e.target.value })} />
            <span className="b24-filter-popup__sep">—</span>
            <Input inputMode="decimal" placeholder={t('до')} aria-label={t('{label} до', { label: f.label })} value={r.to ?? ''} onChange={(e) => setField(f.id, { ...r, to: e.target.value })} />
          </div>
        );
        break;
      }
      case 'date':
        control = <PeriodPicker id={id} value={(v as PeriodValue) ?? { type: 'any' }} onChange={(p) => setField(f.id, p)} />;
        break;
    }
    // крестик «Скрыть поле» справа от контрола: поле уходит вместе со значением (как снятая галка в «Добавить поле»)
    const remove = fieldsRemovable ? (
      <button
        type="button"
        className="b24-filter-popup__remove"
        aria-label={`${t('Скрыть поле')}: ${f.label}`}
        title={t('Скрыть поле')}
        onClick={() => {
          setDraft((d) => { const values = { ...d.values }; delete values[f.id]; return { ...d, values }; });
          setVisible((s) => { const n = new Set(s); n.delete(f.id); return n; }, true);
          addRef.current?.focus({ preventScroll: true });
        }}
      >
        <Icon name="close" size={16} />
      </button>
    ) : null;
    return (
      <div className="b24-filter-popup__field" key={f.id}>
        <div className="b24-filter-popup__label-row">
          <label className="b24-field__label" htmlFor={id}>{f.label}</label>
          {f.nullable && !inSelect && (
            <select className="b24-select b24-select--sm b24-filter-popup__mode" aria-label={`${f.label}: ${t('Значение')}`} value={mode?.mode ?? ''}
              onChange={(e) => setField(f.id, e.target.value ? { mode: e.target.value as FilterMode['mode'] } : undefined)}>
              <option value="">{t('Значение')}</option>
              <option value="empty">{t('Не заполнено')}</option>
              <option value="filled">{t('Заполнено')}</option>
            </select>
          )}
          {!control && remove}
        </div>
        {control && <div className="b24-filter-popup__control">{control}{remove}</div>}
      </div>
    );
  };

  const presetTool = (p: FilterPreset, name: 'pin' | 'star' | 'edit' | 'close', label: string, fn: () => void, on = false) => (
    <button type="button" className={cx('b24-filter-popup__ptool', on && 'is-on')} aria-label={`${label}: ${p.name}`} title={label} onClick={(e) => { e.stopPropagation(); fn(); }}><Icon name={name} size={14} /></button>
  );
  const presetTitle = (p: FilterPreset) => (p.note
    ? <span className="b24-filter-popup__preset-text"><span className="b24-filter-popup__preset-name">{p.name}</span><span className="b24-filter-popup__preset-note">{p.note}</span></span>
    : <span className="b24-filter-popup__preset-name">{p.name}</span>);
  // действия приложения над пресетом (presetActions): «⋯» с меню или кнопка-иконка, если действие одно
  const presetMore = (p: FilterPreset) => {
    const acts = presetActions?.(p) ?? [];
    if (!acts.length) return null;
    const single = acts.length === 1 && acts[0].icon ? acts[0] : null;
    const label = single ? single.label : t('Действия');
    const src = () => structuredClone(presets.find((x) => x.id === p.id) ?? p);
    return (
      <button type="button" className="b24-filter-popup__ptool b24-filter-popup__ptool--more" aria-label={`${label}: ${p.name}`} title={label} aria-haspopup={single ? undefined : 'menu'}
        onClick={(e) => {
          e.stopPropagation();
          if (single) { onPresetAction?.(single.id, src()); return; }
          openMenuUnder(e.currentTarget, acts.map((a) => ({ label: a.label, icon: a.icon as IconName | undefined, danger: a.danger, onClick: () => onPresetAction?.(a.id, src()) })), { align: 'end' });
        }}>
        <Icon name={(single?.icon ?? 'more') as IconName} size={14} />
      </button>
    );
  };

  return (
    <>
      <div
        ref={barRef}
        role="search"
        data-b24-filter-count={list.length + (value.search ? 1 : 0)}
        className={cx('b24-filter', glass && 'b24-filter--glass', maxWidth === 'none' && 'b24-filter--full', open && 'is-open', className)}
        style={maxWidth != null && maxWidth !== 'none' ? { maxWidth } : undefined}
        onClick={(e) => { if (e.target === e.currentTarget) inputRef.current?.focus(); }}
      >
        <div className="b24-filter__chips">
          {list.map((c) => (
            <span key={c.key} className="b24-filter__chip" title={c.label} onClick={openPopup}>
              <span>{c.label}</span>
              <button
                type="button"
                className="b24-filter__chip-remove"
                aria-label={t('Убрать {label}', { label: c.label })}
                onClick={(e) => {
                  e.stopPropagation();
                  if (c.key.startsWith('preset:')) emit({ ...value, presetId: null, values: {} });
                  else { const values = { ...value.values }; delete values[c.key]; emit({ ...value, presetId: null, values }); }
                }}
              >
                <Icon name="close" />
              </button>
            </span>
          ))}
          {list.length > 1 && <span className="b24-filter__chip b24-filter__chip--more" hidden data-total={list.length} data-label={t('ещё {n}', { n: '{n}' })} onClick={openPopup} />}
        </div>
        <input
          ref={inputRef}
          className="b24-filter__input"
          type="search"
          name="b24-filter-search"
          autoComplete="off"
          data-1p-ignore=""
          data-lpignore="true"
          aria-label={t('Поиск')}
          placeholder={list.length ? '' : placeholder}
          value={search}
          onChange={(e) => {
            const s = e.target.value;
            setSearch(s);
            clearTimeout(timer.current);
            if (searchDebounce > 0) timer.current = setTimeout(() => emit({ ...value, search: s }), searchDebounce);
          }}
          // параметры открываются сразу, как только курсор встал в строку поиска; фокус остаётся в строке
          onFocus={() => { if (!open) openPopup(); }}
          onClick={() => { if (!open) openPopup(); }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); clearTimeout(timer.current); setOpen(false); emit({ ...value, search }); }
            if (e.key === 'Backspace' && !search) {
              const keys = Object.keys(cleanValues(fields, value.values));
              if (!keys.length) return;
              const values = { ...value.values };
              delete values[keys[keys.length - 1]];
              emit({ ...value, presetId: null, values });
            }
          }}
        />
        <button type="button" className="b24-filter__icon" aria-label={t('Открыть фильтр')} aria-expanded={open} onClick={() => (open ? setOpen(false) : openPopup())}>
          <Icon name="filter" />
        </button>
        {hasAny && (
          <button type="button" className="b24-filter__icon" aria-label={t('Сбросить фильтр')} onClick={() => { setSearch(''); emit({ presetId: null, values: {}, search: '' }); }}>
            <Icon name="close" />
          </button>
        )}
      </div>

      <Popover
        open={open}
        onClose={() => { setOpen(false); barRef.current?.dispatchEvent(new CustomEvent('b24:filter-esc', { bubbles: true })); }}
        anchorRef={barRef}
        className={cx('b24-filter-popup', editing && 'is-editing')}
        ignoreOutside=".b24-datepicker-popup, .b24-overlay, .b24-filter-fields"
        role="dialog"
        aria-label={t('Фильтр')}
      >
        <div className="b24-filter-popup__presets">
          {editing ? draftPresets.map((p, idx) => (
            <div
              key={p.id}
              data-id={p.id}
              className={cx('b24-filter-popup__preset', p.pinned && 'is-pinned')}
              draggable
              onDragStart={(e) => { dragId.current = p.id; e.dataTransfer.setData('text/plain', p.id); e.dataTransfer.effectAllowed = 'move'; }}
              onDragEnd={() => { dragId.current = null; }}
              onDragOver={(e) => {
                const id = dragId.current;
                if (!id || id === p.id) return;
                e.preventDefault();
                const r = e.currentTarget.getBoundingClientRect();
                const from = draftPresets.findIndex((x) => x.id === id);
                let to = idx + (e.clientY > r.top + r.height / 2 ? 1 : 0);
                if (from < to) to--;
                if (from !== to) movePreset(id, to);
              }}
              onDrop={(e) => e.preventDefault()}
            >
              <button type="button" className="b24-filter-popup__grip" aria-label={`${t('Переместить: стрелки вверх и вниз')}: ${p.name}`}
                onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); movePreset(p.id, idx + (e.key === 'ArrowUp' ? -1 : 1)); requestAnimationFrame(() => (document.querySelector(`.b24-filter-popup__preset[data-id="${p.id}"] .b24-filter-popup__grip`) as HTMLElement | null)?.focus()); } }}>
                <Icon name="menu" size={14} />
              </button>
              {renaming === p.id ? (
                <input autoFocus className="b24-input b24-input--sm b24-filter-popup__rename" defaultValue={p.name} aria-label={t('Название фильтра')}
                  onFocus={(e) => e.target.select()}
                  onKeyDown={(e) => {
                    const val = (e.target as HTMLInputElement).value.trim();
                    if (e.key === 'Enter') { e.preventDefault(); if (val) setDraftPresets((l) => l.map((x) => (x.id === p.id ? { ...x, name: val } : x))); setRenaming(null); }
                    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setRenaming(null); }
                  }}
                  onBlur={(e) => { const val = e.target.value.trim(); if (val) setDraftPresets((l) => l.map((x) => (x.id === p.id ? { ...x, name: val } : x))); setRenaming(null); }} />
              ) : presetTitle(p)}
              {presetTool(p, 'pin', p.pinned ? t('Открепить') : t('Закрепить'), () => setDraftPresets((l) => l.map((x) => ({ ...x, pinned: x.id === p.id ? !p.pinned : false }))), !!p.pinned)}
              {presetTool(p, 'star', p.favorite ? t('Убрать из избранного') : t('В избранное'), () => setDraftPresets((l) => l.map((x) => (x.id === p.id ? { ...x, favorite: !x.favorite } : x))), !!p.favorite)}
              {!p.locked && presetTool(p, 'edit', t('Переименовать'), () => setRenaming(p.id))}
              {!p.system && !p.locked && presetTool(p, 'close', t('Удалить'), () => setDraftPresets((l) => l.filter((x) => x.id !== p.id)))}
              {presetMore(p)}
            </div>
          )) : presets.map((p) => (
            <div
              key={p.id}
              role="button"
              tabIndex={0}
              className={cx('b24-filter-popup__preset', draft.presetId === p.id && 'is-active', p.pinned && 'is-pinned')}
              onClick={() => {
                setDraft({ ...draft, presetId: p.id, values: structuredClone(p.values) });
                setVisible((v) => new Set([...v, ...Object.keys(p.values)]));
              }}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); (e.currentTarget as HTMLElement).click(); } }}
            >
              {presetTitle(p)}
              {p.pinned && <Icon name="pin" size={12} />}
              {p.favorite && <Icon name="star" size={12} />}
              {p.count != null && <span className={`b24-counter b24-counter--${p.tone ?? 'gray'} b24-filter-popup__pcount`}>{countText(p.count)}</span>}
              {!p.system && !p.locked && onPresetsChange && (
                <span
                  role="button"
                  aria-label={t('Удалить пресет {name}', { name: p.name })}
                  className="b24-filter__chip-remove b24-filter-popup__preset-remove"
                  onClick={(e) => { e.stopPropagation(); onPresetsChange(presets.filter((x) => x.id !== p.id), { forAll: false }); }}
                >
                  <Icon name="close" />
                </span>
              )}
            </div>
          ))}
          {onPresetsChange && (
            <div className="b24-filter-popup__presets-bottom">
              {editing
                ? <Button variant="link" size="sm" className="b24-filter-popup__restore" onClick={() => { setDraftPresets(structuredClone(presets)); setRenaming(null); }}>{t('Вернуть по умолчанию')}</Button>
                : <Button variant="plain" size="sm" icon="plus" className="b24-filter-popup__save" onClick={() => setSaveOpen(true)}>{t('Сохранить фильтр')}</Button>}
              {presetsEditable && (
                <button type="button" className="b24-filter-popup__gear" aria-label={t('Настроить фильтры')} title={t('Настроить фильтры')} aria-pressed={editing} onClick={() => (editing ? stopEdit() : startEdit())}><Icon name="settings" size={16} /></button>
              )}
            </div>
          )}
        </div>
        <div className="b24-filter-popup__main">
          <div className="b24-filter-popup__fields">
            {fields.filter((f) => visible.has(f.id) || draft.values[f.id] != null).map(renderField)}
            <div className="b24-filter-popup__links">
              <button ref={addRef} type="button" className="b24-btn b24-btn--link b24-btn--sm b24-filter-popup__add" aria-haspopup="dialog" aria-expanded={fieldsOpen} onClick={() => setFieldsOpen((o) => !o)}>{t('Добавить поле')}</button>
              <Button variant="link" size="sm" className="b24-filter-popup__restore-fields" onClick={() => setVisible(() => new Set(defaultIds()), true)}>{t('Вернуть поля по умолчанию')}</Button>
            </div>
          </div>
          {editing ? (
            <div className="b24-filter-popup__footer b24-filter-popup__footer--edit">
              {forAll && <Checkbox className="b24-filter-popup__for-all" label={t('Для всех')} checked={forAllOn} onChange={(e) => setForAllOn(e.target.checked)} />}
              <Button variant="success" onClick={() => {
                const next = structuredClone(draftPresets);
                onPresetsChange?.(next, { forAll: !!(forAll && forAllOn) });
                if (draft.presetId && !next.some((p) => p.id === draft.presetId)) setDraft({ ...draft, presetId: null });
                stopEdit();
              }}>{t('Сохранить')}</Button>
              <Button onClick={stopEdit}>{t('Отменить')}</Button>
            </div>
          ) : (
            <div className="b24-filter-popup__footer">
              <Button variant="primary" icon="search" onClick={() => { setOpen(false); emit({ ...draft, search }); }}>
                {t('Найти')}{countActive(fields, draft.values) ? ` (${countActive(fields, draft.values)})` : ''}
              </Button>
              <Button variant="link" onClick={() => setDraft({ presetId: null, values: {}, search: '' })}>{t('Сбросить')}</Button>
            </div>
          )}
        </div>
      </Popover>

      {/* «Добавить поле»: все поля чекбоксами в три колонки; снятая галка убирает поле и его значение */}
      <Popover open={open && fieldsOpen} onClose={() => setFieldsOpen(false)} anchorRef={addRef} className="b24-filter-fields" role="dialog" aria-label={t('Добавить поле')}>
        <div className="b24-filter-fields__grid">
          {fields.map((f) => (
            <Checkbox key={f.id} className="b24-filter-fields__item" label={f.label} checked={visible.has(f.id) || draft.values[f.id] != null}
              onChange={(e) => {
                const on = e.target.checked;
                if (!on && draft.values[f.id] != null) setDraft((d) => { const values = { ...d.values }; delete values[f.id]; return { ...d, values }; });
                setVisible((v) => { const n = new Set(v); if (on) n.add(f.id); else n.delete(f.id); return n; }, true);
              }} />
          ))}
        </div>
      </Popover>

      <Modal
        open={saveOpen}
        onClose={() => setSaveOpen(false)}
        title={t('Сохранить фильтр')}
        size="sm"
        footer={
          <>
            <Button variant="primary" onClick={() => {
              const name = presetName.trim();
              if (!name || !onPresetsChange) return;
              const preset: FilterPreset = { id: `user_${Date.now()}`, name, values: cleanValues(fields, draft.values) };
              onPresetsChange([...presets, preset], { forAll: false });
              setDraft({ ...draft, presetId: preset.id });
              setSaveOpen(false);
            }}>{t('Сохранить')}</Button>
            <Button variant="link" onClick={() => setSaveOpen(false)}>{t('Отмена')}</Button>
          </>
        }
      >
        <Input autoFocus value={presetName} onChange={(e) => setPresetName(e.target.value)} aria-label={t('Название фильтра')} />
      </Modal>
    </>
  );
}

export interface FilterQuickBarProps {
  presets: FilterPreset[];
  /** поля нужны, чтобы отдать restFilter в onChange; без них — {} */
  fields?: FilterField[];
  value: FilterState;
  onChange: (state: FilterState, restFilter: Record<string, unknown>) => void;
  /** стекло на тёмной шапке */
  glass?: boolean;
  className?: string;
}

/** Панель быстрых фильтров: избранные пресеты (favorite) чипами, клик применяет пресет, повторный — снимает; счётчик — preset.count (tone — цвет). Нет избранных — ничего не рисует. */
export function FilterQuickBar({ presets, fields = [], value, onChange, glass, className }: FilterQuickBarProps) {
  const favs = presets.filter((p) => p.favorite);
  if (!favs.length) return null;
  const pick = (st: FilterState) => onChange(st, toBitrixFilter(fields, st));
  return (
    <div className={cx('b24-filter-quick', glass && 'b24-filter-quick--glass', className)} role="group" aria-label={t('Быстрые фильтры')}>
      {favs.map((p) => {
        const active = value.presetId === p.id;
        return (
          <button
            key={p.id} type="button" data-id={p.id} aria-pressed={active}
            className={cx('b24-filter-quick__item', active && 'is-active')}
            onClick={() => pick(active ? { ...value, presetId: null, values: {} } : { ...value, presetId: p.id, values: structuredClone(p.values) })}
          >
            <span className="b24-filter-quick__label">{p.name}</span>
            {p.count != null && <span className={`b24-counter b24-counter--${p.tone ?? 'gray'}`}>{countText(p.count)}</span>}
          </button>
        );
      })}
    </div>
  );
}

export type { FilterField, FilterPreset, FilterPresetAction, FilterState };
