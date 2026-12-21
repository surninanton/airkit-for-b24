import { t as tr } from './i18n';
import { h } from './dom';

/* ── Ошибки сервера в поля формы ───────────────────────────
 * applyServerErrors(form, { 'settings.chat_id': ['Чат не найден'] }) — путь Laravel (точки) ищет поле
 * по name «settings[chat_id]», «settings.chat_id» или по id. Поле получает .b24-field--error и текст ошибки.
 * Можно передать и весь ответ 422 { message, errors }. Возвращает ошибки, для которых поле не нашлось.
 */
export function applyServerErrors(
  root: HTMLElement,
  errors: Record<string, string | string[]> | { errors?: Record<string, string | string[]> },
  options: { prefix?: string; focus?: boolean } = {},
): Record<string, string[]> {
  clearServerErrors(root);
  const list = ('errors' in errors && errors.errors && typeof errors.errors === 'object' ? errors.errors : errors) as Record<string, string | string[]>;
  const missed: Record<string, string[]> = {};
  let first: HTMLElement | null = null;
  for (const [rawPath, msg] of Object.entries(list)) {
    const msgs = Array.isArray(msg) ? msg : [msg];
    const path = options.prefix && rawPath.startsWith(options.prefix) ? rawPath.slice(options.prefix.length).replace(/^\./, '') : rawPath;
    const parts = path.split('.');
    const bracket = parts[0] + parts.slice(1).map((p) => `[${p}]`).join('');
    const sel = [bracket, path, `${bracket}[]`].map((n) => `[name="${CSS.escape(n)}"]`).join(', ');
    const input = root.querySelector<HTMLElement>(sel) ?? root.querySelector<HTMLElement>(`#${CSS.escape(path.replace(/\./g, '_'))}`);
    if (!input) { missed[rawPath] = msgs; continue; }
    const field = input.closest<HTMLElement>('.b24-field') ?? input.parentElement!;
    field.classList.add('b24-field--error');
    input.setAttribute('aria-invalid', 'true');
    const err = h('div', { class: 'b24-field__error', 'data-b24-server-error': '' }, msgs.join(' '));
    err.id = `${input.id || `b24-err-${Math.random().toString(36).slice(2, 7)}`}-error`;
    input.setAttribute('aria-describedby', [input.getAttribute('aria-describedby'), err.id].filter(Boolean).join(' '));
    field.append(err);
    first ??= input;
  }
  if (first && options.focus !== false) { first.scrollIntoView({ block: 'center' }); first.focus({ preventScroll: true }); }
  return missed;
}

export function clearServerErrors(root: HTMLElement): void {
  root.querySelectorAll<HTMLElement>('[data-b24-server-error]').forEach((err) => {
    const field = err.parentElement;
    field?.querySelectorAll<HTMLElement>('[aria-describedby]').forEach((i) => {
      const rest = i.getAttribute('aria-describedby')!.split(' ').filter((x) => x !== err.id).join(' ');
      if (rest) i.setAttribute('aria-describedby', rest); else i.removeAttribute('aria-describedby');
      i.removeAttribute('aria-invalid');
    });
    field?.classList.remove('b24-field--error');
    err.remove();
  });
}


