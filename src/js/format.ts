import { t, intlLocale } from './i18n';

/* ── Общие форматтеры ───────────────────────────────────────
 * Одно место для «чч:мм», длительности, размера файла и счётчика «99+» — раньше это было переписано
 * в десятке модулей (chat, notifications, call-log, audio-player, task-slider, shell…).
 */

/** 7 → «07» */
export const pad2 = (n: number): string => String(n).padStart(2, '0');

/** «09:05» — часы и минуты даты */
export const formatClock = (d: Date): string => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;

/** Счётчик на бейдже: 100 → «99+» */
export const formatCount99 = (n: number): string => (n > 99 ? '99+' : String(n));

/** Длительность в секундах: 125 → «2:05», 3725 → «1:02:05» */
export function formatDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return s >= 3600 ? `${Math.floor(s / 3600)}:${pad2(Math.floor((s % 3600) / 60))}:${pad2(s % 60)}` : `${Math.floor(s / 60)}:${pad2(s % 60)}`;
}

/** Размер файла: 1536 → «1,5 КБ», 0 → «» */
export function formatSize(bytes: number): string {
  if (!bytes) return '';
  const units = [t('Б'), t('КБ'), t('МБ'), t('ГБ')];
  let i = 0;
  let n = bytes;
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
  return `${n >= 10 || i === 0 ? Math.round(n) : n.toLocaleString(intlLocale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ${units[i]}`;
}
