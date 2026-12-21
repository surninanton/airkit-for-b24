import { h } from './dom';
import { t } from './i18n';
import { modal } from './modal';

/**
 * Окно «Закрепить»: цвет закрепа из палитры (названия цветов задаёт приложение) и «для себя / для всех».
 * Результат — { color: id, colorValue, colorName, scope } или null, если окно закрыли.
 */
export interface PinColor { id: string; name: string; /** CSS-цвет метки */ color: string }
export interface PinDialogOptions {
  /** палитра (шесть цветов с названиями); пустой массив или showColors: false — без меток, в результате color/colorValue/colorName пустые */
  colors: PinColor[];
  /** false — блок «Цвет закрепа» скрыт (то же, что colors: []) */
  showColors?: boolean;
  title?: string;
  /** выбранный цвет по умолчанию (id); иначе первый */
  color?: string;
  /** «для себя» / «для всех» по умолчанию (me) */
  scope?: 'me' | 'all';
  /** разрешить «для всех» (по умолчанию да; нет — выбор скрыт, закрепляется для себя) */
  allowAll?: boolean;
  submitText?: string;
}
export interface PinDialogResult { color: string; colorValue: string; colorName: string; scope: 'me' | 'all' }

export function pinDialog(options: PinDialogOptions): Promise<PinDialogResult | null> {
  const colors = options.showColors === false ? [] : options.colors;
  const allowAll = options.allowAll ?? true;
  // ни меток, ни выбора «для всех» — спрашивать нечего: закрепляем для себя без окна
  if (!colors.length && !allowAll) return Promise.resolve({ color: '', colorValue: '', colorName: '', scope: 'me' });
  let color = options.color && colors.some((c) => c.id === options.color) ? options.color : colors[0]?.id;
  let scope: 'me' | 'all' = allowAll ? options.scope ?? 'me' : 'me';
  const uid = Math.random().toString(36).slice(2, 7);
  const field = (label: string, ...children: HTMLElement[]) => h('div', { class: 'b24-field' }, h('div', { class: 'b24-field__label' }, label), ...children);
  const swatches = h('div', { class: 'b24-pin-dialog__colors', role: 'radiogroup', 'aria-label': t('Цвет закрепа') },
    ...colors.map((c) => {
      const input = h('input', { type: 'radio', name: `b24-pin-color-${uid}`, value: c.id }) as HTMLInputElement;
      input.checked = c.id === color;
      input.addEventListener('change', () => { color = c.id; });
      return h('label', { class: 'b24-pin-dialog__color', 'data-color': c.id }, input, h('span', { class: 'b24-pin-dialog__dot', style: `background:${c.color}`, 'aria-hidden': 'true' }), h('span', {}, c.name));
    }));
  const scopes = h('div', { class: 'b24-pin-dialog__scope', role: 'radiogroup', 'aria-label': t('Для кого') },
    ...([['me', t('Для себя')], ['all', t('Для всех')]] as const).map(([v, label]) => {
      const input = h('input', { type: 'radio', name: `b24-pin-scope-${uid}`, value: v }) as HTMLInputElement;
      input.checked = v === scope;
      input.addEventListener('change', () => { scope = v; });
      return h('label', { class: 'b24-check', 'data-scope': v }, input, h('span', {}, label));
    }));
  const body = h('div', { class: 'b24-pin-dialog' }, ...(colors.length ? [field(t('Цвет закрепа'), swatches)] : []), ...(allowAll ? [field(t('Закрепить'), scopes)] : []));
  return new Promise<PinDialogResult | null>((resolve) => {
    const m = modal({
      title: options.title ?? t('Закрепить сообщение'),
      content: body,
      size: 'sm',
      buttons: [
        {
          text: options.submitText ?? t('Закрепить'), variant: 'primary', closes: false,
          onClick: (ctx) => {
            const c = colors.find((x) => x.id === color);
            if (colors.length && !c) return false;
            void ctx.close({ color: c?.id ?? '', colorValue: c?.color ?? '', colorName: c?.name ?? '', scope } satisfies PinDialogResult);
            return false;
          },
        },
        { text: t('Отмена'), variant: 'link' },
      ],
    });
    void m.result.then((v) => resolve((v as PinDialogResult | undefined) ?? null));
  });
}
