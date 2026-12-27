import { icon } from '../icons';
import { h, html } from './dom';
import { t } from './i18n';
import { modal } from './modal';
import { pad2 } from './format';
import { selectField } from './combobox';
import { datepicker } from './calendar';
import { timepicker, parseTime, formatTime } from './timepicker';
import { formatDate, parseDate, startOfDay } from './date';

/**
 * Окно создания опроса для чата: вопрос, 2–10 вариантов (Enter — новый вариант), «несколько ответов», «анонимный», срок.
 * Результат — { question, options, multi, anon, closesIn } или null, если окно закрыли. closesIn — секунд до завершения (null — без срока);
 * closesAt — тот же момент датой.
 */
export interface PollDialogResult {
  question: string;
  options: string[];
  multi: boolean;
  anon: boolean;
  /** секунд до завершения; null — без срока */
  closesIn: number | null;
  closesAt: Date | null;
}
export interface PollDialogOptions {
  title?: string;
  /** начальные значения */
  question?: string;
  options?: string[];
  multi?: boolean;
  anon?: boolean;
  /** предел вариантов (по умолчанию 10) */
  maxOptions?: number;
  submitText?: string;
}

type TermKey = 'none' | 'manual' | '1h' | '3h' | 'eod' | '1d' | '3d' | '1w';

function termSeconds(key: TermKey, now: Date): number | null {
  const H = 3600;
  switch (key) {
    case '1h': return H;
    case '3h': return 3 * H;
    case '1d': return 24 * H;
    case '3d': return 72 * H;
    case '1w': return 168 * H;
    case 'eod': { const e = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 0); return Math.max(60, Math.round((e.getTime() - now.getTime()) / 1000)); }
    default: return null;
  }
}

export function pollDialog(options: PollDialogOptions = {}): Promise<PollDialogResult | null> {
  const max = options.maxOptions ?? 10;
  const min = 2;
  const q = h('textarea', { class: 'b24-input b24-poll-dialog__question', rows: '2', maxlength: '255', placeholder: t('Вопрос'), 'aria-label': t('Вопрос') }) as HTMLTextAreaElement;
  q.value = options.question ?? '';
  const optsBox = h('div', { class: 'b24-poll-dialog__options' });
  const addBtn = h('button', { type: 'button', class: 'b24-btn b24-btn--link b24-btn--sm b24-poll-dialog__add' }, t('Добавить вариант')) as HTMLButtonElement;
  const multi = h('input', { type: 'checkbox' }) as HTMLInputElement;
  multi.checked = !!options.multi;
  const anon = h('input', { type: 'checkbox' }) as HTMLInputElement;
  anon.checked = !!options.anon;
  const term = h('select', { class: 'b24-select', 'aria-label': t('Срок') }) as HTMLSelectElement;
  const terms: Array<[TermKey, string]> = [['none', t('Без срока')], ['manual', t('Вручную')], ['1h', t('Час')], ['3h', t('3 часа')], ['eod', t('До конца дня')], ['1d', t('Сутки')], ['3d', t('3 дня')], ['1w', t('Неделя')]];
  for (const [k, l] of terms) term.append(h('option', { value: k }, l));
  // «Вручную»: дата и время кита вместо системного datetime-local
  const start = new Date(Date.now() + 3600_000);
  const manualDate = h('input', { type: 'text', class: 'b24-input', inputmode: 'numeric', 'aria-label': t('Завершить: дата'), value: formatDate(start) }) as HTMLInputElement;
  const manualTime = h('input', { type: 'text', class: 'b24-input b24-poll-dialog__time', inputmode: 'numeric', 'aria-label': t('Завершить: время'), value: formatTime(start.getHours() * 60 + start.getMinutes()) }) as HTMLInputElement;
  const manual = h('div', { class: 'b24-poll-dialog__when' }, manualDate, manualTime);
  manual.hidden = true;
  const manualPickers = [datepicker(manualDate, { min: startOfDay(new Date()) }), timepicker(manualTime, { step: 5, strict: false })];
  /** выбранный момент «Вручную» или null, если дата/время не разобраны */
  const manualAt = (): Date | null => {
    const d = parseDate(manualDate.value);
    const m = parseTime(manualTime.value);
    if (!d || m == null) return null;
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(m / 60), m % 60, 0);
  };
  const error = h('div', { class: 'b24-poll-dialog__error', role: 'alert', hidden: '' });

  const rows = (): HTMLInputElement[] => Array.from(optsBox.querySelectorAll<HTMLInputElement>('.b24-poll-dialog__option input'));
  const sync = () => {
    const r = rows();
    addBtn.hidden = r.length >= max;
    optsBox.querySelectorAll<HTMLButtonElement>('.b24-poll-dialog__remove').forEach((b) => { b.hidden = r.length <= min; });
    r.forEach((inp, i) => { inp.placeholder = `${t('Вариант')} ${i + 1}`; inp.setAttribute('aria-label', `${t('Вариант')} ${i + 1}`); });
  };
  const addOption = (value = '', focus = false): void => {
    if (rows().length >= max) return;
    const inp = h('input', { type: 'text', class: 'b24-input', maxlength: '255' }) as HTMLInputElement;
    inp.value = value;
    const rm = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--icon b24-btn--sm b24-poll-dialog__remove', 'aria-label': t('Убрать вариант'), title: t('Убрать вариант') }, html(icon('close', { size: 14 }))) as HTMLButtonElement;
    const row = h('div', { class: 'b24-poll-dialog__option' }, inp, rm);
    inp.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.isComposing) return;
      e.preventDefault();
      const r = rows();
      const i = r.indexOf(inp);
      if (i < r.length - 1) { r[i + 1].focus(); return; }
      // последний вариант: Enter — новый вариант (пустой не плодим)
      if (inp.value.trim()) { if (r.length < max) addOption('', true); }
    });
    rm.addEventListener('click', () => {
      const r = rows();
      if (r.length <= min) return;
      const i = r.indexOf(inp);
      row.remove();
      sync();
      rows()[Math.max(0, i - 1)]?.focus();
    });
    optsBox.append(row);
    sync();
    if (focus) inp.focus();
  };
  const initial = (options.options ?? []).slice(0, max);
  for (let i = 0; i < Math.max(min, initial.length); i++) addOption(initial[i] ?? '');
  addBtn.addEventListener('click', () => addOption('', true));
  term.addEventListener('change', () => { manual.hidden = term.value !== 'manual'; if (!manual.hidden) manualDate.focus(); });

  const field = (label: string, ...children: Array<HTMLElement>) => h('div', { class: 'b24-field' }, h('label', { class: 'b24-field__label' }, label), ...children);
  const check = (input: HTMLInputElement, label: string) => h('label', { class: 'b24-check' }, input, h('span', {}, label));
  const body = h('div', { class: 'b24-poll-dialog' },
    field(t('Вопрос'), q),
    field(t('Варианты ответа'), optsBox, addBtn),
    h('div', { class: 'b24-poll-dialog__flags' }, check(multi, t('Несколько ответов')), check(anon, t('Анонимный опрос'))),
    field(t('Завершить'), selectField(term), manual),
    error);

  return new Promise<PollDialogResult | null>((resolve) => {
    const fail = (msg: string, focus?: HTMLElement) => { error.textContent = msg; error.hidden = false; focus?.focus(); return false; };
    const m = modal({
      title: options.title ?? t('Новый опрос'),
      content: body,
      size: 'sm',
      buttons: [
        {
          text: options.submitText ?? t('Создать'), variant: 'primary', closes: false,
          onClick: (ctx) => {
            const question = q.value.trim();
            if (!question) return fail(t('Введите вопрос'), q);
            const vals = rows().map((r) => r.value.trim()).filter(Boolean);
            if (vals.length < min) return fail(t('Нужно хотя бы два варианта'), rows().find((r) => !r.value.trim()) ?? rows()[0]);
            if (new Set(vals.map((v) => v.toLowerCase())).size !== vals.length) return fail(t('Варианты не должны повторяться'));
            const now = new Date();
            let secs = termSeconds(term.value as TermKey, now);
            if (term.value === 'manual') {
              const at = manualAt();
              if (!at || isNaN(at.getTime()) || at.getTime() <= now.getTime()) return fail(t('Срок должен быть в будущем'), manualDate);
              secs = Math.round((at.getTime() - now.getTime()) / 1000);
            }
            void ctx.close({ question, options: vals, multi: multi.checked, anon: anon.checked, closesIn: secs, closesAt: secs == null ? null : new Date(now.getTime() + secs * 1000) } satisfies PollDialogResult);
            return false;
          },
        },
        { text: t('Отмена'), variant: 'link' },
      ],
    });
    void m.result.then((v) => resolve((v as PollDialogResult | undefined) ?? null));
    requestAnimationFrame(() => q.focus());
  });
}
