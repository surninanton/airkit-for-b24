import { useEffect, useRef, useState } from 'react';
import type { PeriodValue } from '../js/date';
import {
  chips, cleanValues, countActive, countText, optionText, toBitrixFilter,
  type FilterField, type FilterPreset, type FilterState, type FilterValue, type NumberRange,
} from '../js/filter-model';
import { Button } from './Button';
import { Checkbox, Input, Select } from './Form';
import { Icon } from './Icon';
import { Modal, Popover } from './Overlay';
import { PeriodPicker } from './DatePicker';
import { cx } from './utils';
import { t } from '../js/i18n';

export interface FilterProps {
  fields: FilterField[];
  presets?: FilterPreset[];
  onPresetsChange?: (presets: FilterPreset[]) => void;
  /** контролируемое состояние */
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

export function Filter({
  fields, presets = [], onPresetsChange, value, onChange, placeholder = t('Фильтр и поиск'), glass, searchDebounce = 400, className, maxWidth,
}: FilterProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<FilterState>(value);
  const [search, setSearch] = useState(value.search);
  const [visible, setVisible] = useState<Set<string>>(() => new Set(fields.filter((f) => f.default !== false).map((f) => f.id)));
  const [saveOpen, setSaveOpen] = useState(false);
  const [presetName, setPresetName] = useState(() => t('Мой фильтр'));
  const barRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => setSearch(value.search), [value.search]);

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
  const shown = list.slice(0, 2);
  const hasAny = list.length > 0 || !!value.search;

  const renderField = (f: FilterField) => {
    const v = draft.values[f.id];
    const id = `b24f-${f.id}`;
    let control: React.ReactNode;
    switch (f.type) {
      case 'text':
        control = <Input id={id} value={(v as string) ?? ''} placeholder={f.placeholder} onChange={(e) => setField(f.id, e.target.value)} />;
        break;
      case 'select':
      case 'checkbox':
        control = (
          <Select
            id={id}
            value={(v as string) ?? ''}
            onChange={(e) => setField(f.id, e.target.value)}
            options={[{ value: '', label: t('Не выбрано') }, ...(f.type === 'checkbox' ? [{ value: 'Y', label: t('Да') }, { value: 'N', label: t('Нет') }] : (f.options ?? []).map((o) => ({ value: o.value, label: optionText(o) })))]}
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
    return (
      <div className="b24-filter-popup__field" key={f.id}>
        <label className="b24-field__label" htmlFor={id}>{f.label}</label>
        {control}
      </div>
    );
  };

  const hidden = fields.filter((f) => !visible.has(f.id) && draft.values[f.id] == null);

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
          {shown.map((c) => (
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
          {list.length > shown.length && <span className="b24-filter__chip b24-filter__chip--more" onClick={openPopup}>{t('ещё {n}', { n: list.length - shown.length })}</span>}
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
        className="b24-filter-popup"
        ignoreOutside=".b24-datepicker-popup, .b24-overlay"
        role="dialog"
        aria-label={t('Фильтр')}
      >
        <div className="b24-filter-popup__presets">
          {presets.map((p) => (
            <button
              key={p.id}
              type="button"
              className={cx('b24-filter-popup__preset', draft.presetId === p.id && 'is-active')}
              onClick={() => {
                setDraft({ ...draft, presetId: p.id, values: structuredClone(p.values) });
                setVisible((v) => new Set([...v, ...Object.keys(p.values)]));
              }}
            >
              <span>{p.name}</span>
              {p.count != null && <span className="b24-filter-popup__count">{countText(p.count)}</span>}
              {!p.system && onPresetsChange && (
                <span
                  role="button"
                  aria-label={t('Удалить пресет {name}', { name: p.name })}
                  className="b24-filter__chip-remove b24-filter-popup__preset-remove"
                  onClick={(e) => { e.stopPropagation(); onPresetsChange(presets.filter((x) => x.id !== p.id)); }}
                >
                  <Icon name="close" />
                </span>
              )}
            </button>
          ))}
          {onPresetsChange && (
            <Button variant="plain" size="sm" icon="plus" className="b24-filter-popup__save" onClick={() => setSaveOpen(true)}>{t('Сохранить фильтр')}</Button>
          )}
        </div>
        <div className="b24-filter-popup__main">
          <div className="b24-filter-popup__fields">
            {fields.filter((f) => visible.has(f.id) || draft.values[f.id] != null).map(renderField)}
            <div className="b24-filter-popup__links">
              {hidden.length > 0 && (
                <Select size="sm" style={{ width: 'auto' }} aria-label={t('Добавить поле')} value="" onChange={(e) => setVisible((v) => new Set([...v, e.target.value]))}
                  options={[{ value: '', label: t('+ Добавить поле') }, ...hidden.map((f) => ({ value: f.id, label: f.label }))]} />
              )}
              <Button variant="link" size="sm" onClick={() => setVisible(new Set(fields.filter((f) => f.default !== false).map((f) => f.id)))}>{t('Вернуть поля по умолчанию')}</Button>
            </div>
          </div>
          <div className="b24-filter-popup__footer">
            <Button variant="primary" icon="search" onClick={() => { setOpen(false); emit({ ...draft, search }); }}>
              {t('Найти')}{countActive(fields, draft.values) ? ` (${countActive(fields, draft.values)})` : ''}
            </Button>
            <Button variant="link" onClick={() => setDraft({ presetId: null, values: {}, search: '' })}>{t('Сбросить')}</Button>
          </div>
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
              onPresetsChange([...presets, preset]);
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

export type { FilterField, FilterPreset, FilterState };
