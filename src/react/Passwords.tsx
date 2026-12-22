import { useEffect, useRef, type InputHTMLAttributes } from 'react';
import {
  initPasswordField, createSecretValue, createAccessEditor, createFolderList,
  type PasswordFieldOptions, type PasswordFieldHandle, type PasswordStrength,
  type SecretValueOptions, type SecretValueHandle,
  type AccessEditorOptions, type AccessEditorHandle, type AccessRow,
  type FolderListOptions, type FolderListHandle,
} from '../js/passwords';
import { cx } from './utils';

/* ── Поле пароля ── */
export interface PasswordInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'onChange' | 'value' | 'size'>, Pick<PasswordFieldOptions, 'generate' | 'strength' | 'revealOnGenerate'> {
  value?: string;
  onChange?: (value: string, strength: PasswordStrength) => void;
  onGenerate?: (value: string) => void;
  fieldRef?: (h: PasswordFieldHandle | null) => void;
}
/** <input type=password> с «глазом», «сгенерировать» и индикатором стойкости (initPasswordField) */
export function PasswordInput({ value, onChange, onGenerate, generate, strength, revealOnGenerate, fieldRef, className, ...rest }: PasswordInputProps) {
  const input = useRef<HTMLInputElement>(null);
  const h = useRef<PasswordFieldHandle | null>(null);
  const cbs = useRef({ onChange, onGenerate });
  cbs.current = { onChange, onGenerate };
  useEffect(() => {
    h.current = initPasswordField(input.current!, { generate, strength, revealOnGenerate, onChange: (v, s) => cbs.current.onChange?.(v, s), onGenerate: (v) => cbs.current.onGenerate?.(v) });
    fieldRef?.(h.current);
    return () => { fieldRef?.(null); h.current?.destroy(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (value != null && h.current && h.current.getValue() !== value) h.current.setValue(value); }, [value]);
  return <input ref={input} className={cx('b24-input', className)} defaultValue={value} {...rest} />;
}

/* ── Секретное значение ── */
export interface SecretValueProps extends SecretValueOptions { className?: string; handleRef?: (h: SecretValueHandle | null) => void }
/** ••••••••  [Показать] [Копировать] — значение отдаёт onReveal / onCopy (createSecretValue) */
export function SecretValue({ className, handleRef, ...options }: SecretValueProps) {
  const host = useRef<HTMLDivElement>(null);
  const h = useRef<SecretValueHandle | null>(null);
  const o = useRef(options);
  o.current = options;
  useEffect(() => {
    h.current = createSecretValue(host.current!, {
      ...options,
      onReveal: () => o.current.onReveal(),
      onCopy: options.onCopy ? () => o.current.onCopy!() : undefined,
      onShow: () => o.current.onShow?.(), onHide: () => o.current.onHide?.(), onError: (e) => o.current.onError?.(e),
    });
    handleRef?.(h.current);
    return () => { handleRef?.(null); h.current?.destroy(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <div ref={host} className={className} />;
}

/* ── Редактор доступа ── */
export interface AccessEditorProps extends Omit<AccessEditorOptions, 'value' | 'onChange'> { value: AccessRow[]; onChange: (value: AccessRow[]) => void; className?: string; handleRef?: (h: AccessEditorHandle | null) => void }
/** строки «субъект → уровень» (createAccessEditor), контролируемый value/onChange */
export function AccessEditor({ value, onChange, className, handleRef, inherited, subjects, disabled, ...options }: AccessEditorProps) {
  const host = useRef<HTMLDivElement>(null);
  const h = useRef<AccessEditorHandle | null>(null);
  const cb = useRef(onChange);
  cb.current = onChange;
  useEffect(() => {
    h.current = createAccessEditor(host.current!, { ...options, subjects, inherited, disabled, value, onChange: (v) => cb.current(v) });
    handleRef?.(h.current);
    return () => { handleRef?.(null); h.current?.destroy(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const key = JSON.stringify(value);
  useEffect(() => { if (h.current && JSON.stringify(h.current.getValue()) !== key) h.current.setValue(value); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const inhKey = JSON.stringify(inherited ?? null);
  useEffect(() => { h.current?.setInherited(inherited ?? []); }, [inhKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const subjKey = JSON.stringify(subjects);
  useEffect(() => { h.current?.setSubjects(subjects); }, [subjKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { h.current?.setDisabled(!!disabled); }, [disabled]);
  return <div ref={host} className={className} />;
}

/* ── Папки ── */
export interface FolderListProps extends Omit<FolderListOptions, 'active'> { active: string | null; className?: string; handleRef?: (h: FolderListHandle | null) => void }
/** вертикальный список папок слева от грида (createFolderList); на ≤768px — выпадающий список */
export function FolderList({ items, active, onSelect, onAdd, actions, className, handleRef, ...options }: FolderListProps) {
  const host = useRef<HTMLDivElement>(null);
  const h = useRef<FolderListHandle | null>(null);
  const cbs = useRef({ onSelect, onAdd, actions });
  cbs.current = { onSelect, onAdd, actions };
  useEffect(() => {
    h.current = createFolderList(host.current!, {
      ...options, items, active,
      onSelect: (id, it) => cbs.current.onSelect?.(id, it),
      onAdd: onAdd ? () => cbs.current.onAdd?.() : undefined,
      actions: actions ? (it) => { const a = cbs.current.actions; return typeof a === 'function' ? a(it) : a ?? []; } : undefined,
    });
    handleRef?.(h.current);
    return () => { handleRef?.(null); h.current?.destroy(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const itemsKey = JSON.stringify(items);
  useEffect(() => { h.current?.setItems(items); }, [itemsKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (h.current && h.current.getActive() !== active) h.current.setActive(active); }, [active]);
  return <div ref={host} className={className} />;
}
