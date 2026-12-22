import { useEffect, useRef } from 'react';
import {
  createCountdown, initQrInput, createCodeList,
  type CountdownOptions, type CountdownHandle, type QrInputOptions, type QrInputHandle, type CodeListOptions, type CodeListHandle, type OneTimeCode, type CodeSet,
} from '../js/otp';

/* ── Таймер периода ── */
export interface CountdownProps extends Omit<CountdownOptions, 'left'> { left?: number; className?: string; handleRef?: (h: CountdownHandle | null) => void }
/** кольцо / полоса до смены кода (createCountdown); смена left — синхронизация с сервером */
export function Countdown({ left, className, handleRef, onCycle, onTick, ...options }: CountdownProps) {
  const host = useRef<HTMLSpanElement>(null);
  const h = useRef<CountdownHandle | null>(null);
  const cbs = useRef({ onCycle, onTick });
  cbs.current = { onCycle, onTick };
  useEffect(() => {
    h.current = createCountdown(host.current!, { ...options, left, onCycle: () => cbs.current.onCycle?.(), onTick: (n) => cbs.current.onTick?.(n) });
    handleRef?.(h.current);
    return () => { handleRef?.(null); h.current?.destroy(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (left != null) h.current?.setLeft(left); }, [left]);
  return <span ref={host} className={className} />;
}

/* ── Поле «Считать QR» ── */
export interface QrInputProps extends QrInputOptions { className?: string; handleRef?: (h: QrInputHandle | null) => void }
/** «Загрузить картинку» + вставка скриншота + ручной ввод (initQrInput) */
export function QrInput({ className, handleRef, ...options }: QrInputProps) {
  const host = useRef<HTMLDivElement>(null);
  const h = useRef<QrInputHandle | null>(null);
  const o = useRef(options);
  o.current = options;
  useEffect(() => {
    h.current = initQrInput(host.current!, { ...options, onResult: (txt, meta) => o.current.onResult(txt, meta), onError: (m) => o.current.onError?.(m), decoder: options.decoder ? (c) => o.current.decoder!(c) : undefined });
    handleRef?.(h.current);
    return () => { handleRef?.(null); h.current?.destroy(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <div ref={host} className={className} />;
}

/* ── Одноразовые коды ── */
export interface CodeListProps extends Omit<CodeListOptions, 'items' | 'history'> { items: OneTimeCode[]; history?: CodeSet[]; className?: string; handleRef?: (h: CodeListHandle | null) => void }
/** список одноразовых кодов (createCodeList) */
export function CodeList({ items, history, left, total, className, handleRef, onReveal, onTake, onMark, ...options }: CodeListProps) {
  const host = useRef<HTMLDivElement>(null);
  const h = useRef<CodeListHandle | null>(null);
  const cbs = useRef({ onReveal, onTake, onMark });
  cbs.current = { onReveal, onTake, onMark };
  useEffect(() => {
    h.current = createCodeList(host.current!, {
      ...options, items, history, left, total,
      onReveal: onReveal ? (id, it) => cbs.current.onReveal!(id, it) : undefined,
      onTake: onTake ? (id, it) => cbs.current.onTake!(id, it) : undefined,
      onMark: onMark ? (id, it) => cbs.current.onMark!(id, it) : undefined,
    });
    handleRef?.(h.current);
    return () => { handleRef?.(null); h.current?.destroy(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const key = JSON.stringify([items, left, total]);
  useEffect(() => { h.current?.setItems(items, { left, total }); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const hKey = JSON.stringify(history ?? null);
  useEffect(() => { h.current?.setHistory(history ?? []); }, [hKey]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={host} className={className} />;
}
