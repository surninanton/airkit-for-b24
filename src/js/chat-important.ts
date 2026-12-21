import { h } from './dom';
import { t } from './i18n';
import { modal } from './modal';

/* ── Важное сообщение: цвет подложки и подтверждение «Прочитал» ── */
export type ChatImportantColor = 'blue' | 'green' | 'yellow' | 'coral';
/** цвета подложки: ключ → CSS-цвет; в сообщении можно передать и свой CSS-цвет */
export const IMPORTANT_COLORS: Record<ChatImportantColor, string> = {
  blue: '#b8dcff',
  green: '#c6ecb4',
  yellow: '#ffe792',
  coral: '#ffb3a7',
};
const COLOR_NAMES: Record<ChatImportantColor, string> = { blue: 'Голубой', green: 'Зелёный', yellow: 'Жёлтый', coral: 'Коралловый' };
/** ключ палитры или CSS-цвет → CSS-цвет */
export const importantColor = (c?: string): string => (c && c in IMPORTANT_COLORS ? IMPORTANT_COLORS[c as ChatImportantColor] : c || IMPORTANT_COLORS.blue);

export interface ChatImportant {
  /** ключ палитры (blue | green | yellow | coral) или CSS-цвет */
  color: ChatImportantColor | string;
  /** требовать подтверждение «Прочитал» */
  ack?: boolean;
  /** «Подтвердили done из total» — передавайте только тем, кто должен видеть (автор, админы) */
  acked?: { done: number; total: number };
}
export interface PickImportantOptions {
  color?: ChatImportantColor;
  /** галочка «Требовать подтверждение» (по умолчанию включена) */
  ack?: boolean;
  title?: string;
  submitText?: string;
}

/** Окно «Важное сообщение»: 4 цвета + «Требовать подтверждение „Прочитал“». Отмена → null. */
export function pickImportant(options: PickImportantOptions = {}): Promise<{ color: ChatImportantColor; ack: boolean } | null> {
  let color: ChatImportantColor = options.color && options.color in IMPORTANT_COLORS ? options.color : 'blue';
  const group = h('div', { class: 'b24-important-pick__colors', role: 'radiogroup', 'aria-label': t('Цвет') });
  const btns = (Object.keys(IMPORTANT_COLORS) as ChatImportantColor[]).map((k) => {
    const b = h('button', { type: 'button', class: 'b24-important-pick__color', role: 'radio', 'data-color': k, 'aria-label': t(COLOR_NAMES[k]), title: t(COLOR_NAMES[k]), style: `--_c:${IMPORTANT_COLORS[k]}` }) as HTMLButtonElement;
    b.addEventListener('click', () => { color = k; paint(); });
    b.addEventListener('keydown', (e) => {
      const i = btns.indexOf(b);
      const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      const nb = btns[(i + d + btns.length) % btns.length];
      color = nb.dataset.color as ChatImportantColor; paint(); nb.focus();
    });
    group.append(b);
    return b;
  });
  const paint = () => btns.forEach((b) => { const on = b.dataset.color === color; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; });
  paint();
  const ackIn = h('input', { type: 'checkbox' }) as HTMLInputElement;
  ackIn.checked = options.ack !== false;
  const body = h('div', { class: 'b24-important-pick' },
    h('div', { class: 'b24-field' }, h('div', { class: 'b24-field__label' }, t('Цвет сообщения')), group),
    h('label', { class: 'b24-check b24-important-pick__ack' }, ackIn, h('span', {}, t('Требовать подтверждение «Прочитал»'))));
  return new Promise((resolve) => {
    const m = modal({
      title: options.title ?? t('Важное сообщение'),
      content: body,
      size: 'sm',
      buttons: [
        { text: options.submitText ?? t('Отправить'), variant: 'primary', closes: false, onClick: (ctx) => { void ctx.close({ color, ack: ackIn.checked }); return false; } },
        { text: t('Отмена'), variant: 'link' },
      ],
    });
    void m.result.then((v) => resolve((v as { color: ChatImportantColor; ack: boolean } | undefined) ?? null));
  });
}
