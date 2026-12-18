import { h } from './dom';
import { t } from './i18n';
import { modal } from './modal';
import { datepicker } from './calendar';
import { timepicker, parseTime, formatTime } from './timepicker';
import { formatDate, parseDate, startOfDay, addDays, isSameDay, MONTHS_GENITIVE } from './date';

/* ── Время отправки: «Сегодня», «Завтра», «20 декабря» ── */
const pad2 = (n: number) => String(n).padStart(2, '0');
export const sendClock = (d: Date): string => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
export function sendDayLabel(d: Date, now = new Date()): string {
  if (isSameDay(d, now)) return t('Сегодня');
  if (isSameDay(d, addDays(now, 1))) return t('Завтра');
  return `${d.getDate()} ${MONTHS_GENITIVE[d.getMonth()]}${d.getFullYear() !== now.getFullYear() ? ` ${d.getFullYear()}` : ''}`;
}
/** «Завтра, 09:00» */
export const sendWhen = (at: number | Date, now = new Date()): string => { const d = new Date(at); return `${sendDayLabel(d, now)}, ${sendClock(d)}`; };

export interface SendTimeOptions {
  /** заголовок окна (по умолчанию «Запланировать отправку») */
  title?: string;
  /** выбранное время при открытии: unix ms или Date; иначе — первый быстрый вариант */
  value?: number | Date;
  /** галочка «Без звука» при открытии */
  silent?: boolean;
  /** показывать галочку «Без звука» (по умолчанию да) */
  showSilent?: boolean;
  /** текст кнопки (по умолчанию «Запланировать») */
  submitText?: string;
}
export interface SendTimeResult { at: number; silent: boolean }

const MIN_AHEAD = 60_000;

/** Быстрые варианты: «Сегодня в 20:00» (если ещё не прошло), «Завтра в 09:00», «Завтра в 12:00», «В понедельник в 09:00». */
export function quickSendTimes(now = new Date()): Array<{ label: string; at: Date }> {
  const day0 = startOfDay(now);
  const at = (d: Date, hh: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), hh, 0, 0, 0);
  const list: Array<{ label: string; at: Date }> = [];
  const tonight = at(day0, 20);
  if (tonight.getTime() >= now.getTime() + MIN_AHEAD) list.push({ label: t('Сегодня в 20:00'), at: tonight });
  const tomorrow = addDays(day0, 1);
  list.push({ label: t('Завтра в 09:00'), at: at(tomorrow, 9) }, { label: t('Завтра в 12:00'), at: at(tomorrow, 12) });
  const toMon = ((8 - day0.getDay()) % 7) || 7;
  const mon = addDays(day0, toMon);
  if (!isSameDay(mon, tomorrow)) list.push({ label: t('В понедельник в 09:00'), at: at(mon, 9) });
  return list;
}

/** Окно выбора даты и времени отправки. Результат — { at: unix ms, silent } или null, если окно закрыли. Прошедшее время (и ближе минуты) выбрать нельзя. */
export function pickSendTime(options: SendTimeOptions = {}): Promise<SendTimeResult | null> {
  const now = new Date();
  const quick = quickSendTimes(now);
  const init = options.value != null ? new Date(options.value) : quick[0]?.at ?? new Date(now.getTime() + 3600e3);
  const showSilent = options.showSilent !== false;
  let silent = !!options.silent;
  const quickBox = h('div', { class: 'b24-sendtime__quick', role: 'group', 'aria-label': t('Быстрый выбор') });
  const dateIn = h('input', { type: 'text', class: 'b24-input', 'aria-label': t('Дата'), autocomplete: 'off', placeholder: t('дд.мм.гггг') }) as HTMLInputElement;
  const timeIn = h('input', { type: 'text', class: 'b24-input', 'aria-label': t('Время'), autocomplete: 'off', placeholder: 'чч:мм' }) as HTMLInputElement;
  const err = h('div', { class: 'b24-sendtime__error', role: 'alert', hidden: '' }, t('Выберите время позже, чем через минуту'));
  const quickBtns = quick.map((q) => {
    const b = h('button', { type: 'button', class: 'b24-sendtime__opt', 'aria-pressed': 'false', 'data-at': String(q.at.getTime()) }, h('span', {}, q.label), h('span', { class: 'b24-sendtime__optsub' }, sendWhen(q.at, now))) as HTMLButtonElement;
    b.addEventListener('click', () => { setAt(q.at); });
    quickBox.append(b);
    return { b, at: q.at.getTime() };
  });
  const current = (): number | null => {
    const d = parseDate(dateIn.value);
    const m = parseTime(timeIn.value);
    if (!d || m == null) return null;
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(m / 60), m % 60, 0, 0).getTime();
  };
  let submitBtn: HTMLButtonElement | null = null;
  const refresh = () => {
    const at = current();
    const ok = at != null && at >= Date.now() + MIN_AHEAD;
    err.hidden = ok || at == null;
    if (submitBtn) submitBtn.disabled = !ok;
    quickBtns.forEach(({ b, at: q }) => b.setAttribute('aria-pressed', String(at === q)));
  };
  const setAt = (d: Date) => { dateIn.value = formatDate(d); timeIn.value = formatTime(d.getHours() * 60 + d.getMinutes()); refresh(); };
  dateIn.value = formatDate(init); timeIn.value = formatTime(init.getHours() * 60 + init.getMinutes());
  const dp = datepicker(dateIn, { min: startOfDay(now), onChange: () => refresh() });
  const tp = timepicker(timeIn, { step: 5, strict: false, onChange: () => refresh() });
  dateIn.addEventListener('input', refresh); timeIn.addEventListener('input', refresh); dateIn.addEventListener('change', refresh); timeIn.addEventListener('change', refresh);
  const silentIn = h('input', { type: 'checkbox' }) as HTMLInputElement;
  silentIn.checked = silent;
  silentIn.addEventListener('change', () => { silent = silentIn.checked; });
  const body = h('div', { class: 'b24-sendtime' },
    ...(quick.length ? [quickBox] : []),
    h('div', { class: 'b24-sendtime__custom' },
      h('div', { class: 'b24-field' }, h('div', { class: 'b24-field__label' }, t('Дата')), dateIn),
      h('div', { class: 'b24-field' }, h('div', { class: 'b24-field__label' }, t('Время')), timeIn)),
    err,
    ...(showSilent ? [h('label', { class: 'b24-check b24-sendtime__silent' }, silentIn, h('span', {}, t('Без звука')))] : []));
  return new Promise<SendTimeResult | null>((resolve) => {
    const m = modal({
      title: options.title ?? t('Запланировать отправку'),
      content: body,
      size: 'sm',
      buttons: [
        {
          text: options.submitText ?? t('Запланировать'), variant: 'primary', closes: false,
          onClick: (ctx) => {
            const at = current();
            if (at == null || at < Date.now() + MIN_AHEAD) { refresh(); return false; }
            void ctx.close({ at, silent } satisfies SendTimeResult);
            return false;
          },
        },
        { text: t('Отмена'), variant: 'link' },
      ],
    });
    submitBtn = m.element.querySelector<HTMLButtonElement>('.b24-modal__footer .b24-btn--primary');
    refresh();
    void m.result.then((v) => { dp.destroy(); tp.destroy(); resolve((v as SendTimeResult | undefined) ?? null); });
  });
}
