import { icon, type IconName } from '../icons';
import { avatarColor, initials } from './avatar';
import { escapeHtml, h, html, safeHref } from './dom';
import { t } from './i18n';

/* ── Фото профиля ─────────────────────────────────────────
 * Фото на весь блок, статус в левом верхнем углу, карандаш «Изменить» в правом,
 * снизу поверх фото стеклянная панель с именем / должностью и круглыми кнопками «Позвонить», «Написать».
 */

export type ProfilePhotoTone = 'success' | 'warning' | 'danger' | 'gray' | 'primary';

export interface ProfilePhotoStatus {
  text: string;
  /** цвет точки; по умолчанию success («в сети») */
  tone?: ProfilePhotoTone;
}

export interface ProfilePhotoAction {
  label: string;
  icon: IconName;
  /** тон круглой кнопки; по умолчанию primary */
  variant?: 'success' | 'primary' | 'secondary' | 'glass' | 'danger';
  href?: string;
  onClick?: () => void;
}

export interface ProfilePhotoOptions {
  /** имя — для инициалов без фото и alt */
  name: string;
  src?: string | null;
  /** статус в левом верхнем углу: строка — «в сети» зелёным */
  status?: ProfilePhotoStatus | string | null;
  /** подпись в нижней панели слева: имя и должность (в карточке профиля имя уже в шапке — передавайте только subtitle) */
  title?: string;
  subtitle?: string;
  /** телефон → круглая «Позвонить» (tel:); onCall вместо ссылки */
  phone?: string | null;
  onCall?: (phone: string | null) => void;
  /** «Написать»: ссылка на диалог или колбэк */
  writeHref?: string;
  onWrite?: () => void;
  /** дополнительные круглые кнопки в панели */
  actions?: ProfilePhotoAction[];
  /** карандаш «Изменить» в правом верхнем углу; без onEdit и editHref карандаша нет */
  onEdit?: () => void;
  editHref?: string;
  editLabel?: string;
  /** пропорции: квадрат (по умолчанию) или 4:3 */
  wide?: boolean;
  /** смещение кадра, как object-position: «50% 20%» */
  position?: string;
  className?: string;
}

export interface ProfilePhotoHandle {
  element: HTMLElement;
  setPhoto(src: string | null): void;
  setStatus(status: ProfilePhotoStatus | string | null): void;
  setText(title?: string, subtitle?: string): void;
  destroy(): void;
}

const TONE_COLOR: Record<ProfilePhotoTone, string> = {
  success: 'var(--b24-color-success)', warning: 'var(--b24-color-warning)', danger: 'var(--b24-color-danger)', gray: 'var(--b24-text-disabled)', primary: 'var(--b24-color-primary)',
};
const normStatus = (s: ProfilePhotoStatus | string | null | undefined): ProfilePhotoStatus | null => (s == null || s === '' ? null : typeof s === 'string' ? { text: s } : s);

const roundBtn = (variant: string, label: string, name: IconName, href?: string): string => {
  const cls = `b24-btn b24-btn--${variant} b24-btn--round b24-btn--icon`;
  const safe = href ? safeHref(href) : '';
  return safe
    ? `<a class="${cls}" href="${escapeHtml(safe)}" aria-label="${escapeHtml(label)}" title="${escapeHtml(label)}">${icon(name)}</a>`
    : `<button type="button" class="${cls}" aria-label="${escapeHtml(label)}" title="${escapeHtml(label)}">${icon(name)}</button>`;
};

/** Разметка блока фото профиля — для серверных шаблонов и html(). Телефон → tel:, «Написать» и карандаш — ссылки (writeHref / editHref). */
export function profilePhotoHtml(o: ProfilePhotoOptions): string {
  const status = normStatus(o.status);
  const cls = `b24-photo${o.wide ? ' b24-photo--wide' : ''}${o.className ? ` ${o.className}` : ''}`;
  const style = `--b24-avatar-bg:${avatarColor(o.name)}${o.position ? `;--b24-photo-position:${escapeHtml(o.position)}` : ''}`;
  const img = o.src
    ? `<img class="b24-photo__img" src="${escapeHtml(o.src)}" alt="${escapeHtml(o.name)}">`
    : `<span class="b24-photo__initials" aria-label="${escapeHtml(o.name)}">${escapeHtml(initials(o.name))}</span>`;
  const st = status ? `<span class="b24-badge b24-photo__status"><span class="b24-dot" style="background:${TONE_COLOR[status.tone ?? 'success']}"></span>${escapeHtml(status.text)}</span>` : '';
  const editLabel = o.editLabel ?? t('Изменить');
  const edit = o.editHref
    ? `<a class="b24-btn b24-btn--glass b24-btn--round b24-btn--icon b24-btn--sm b24-photo__edit" href="${escapeHtml(safeHref(o.editHref))}" aria-label="${escapeHtml(editLabel)}" title="${escapeHtml(editLabel)}">${icon('edit')}</a>`
    : o.onEdit ? `<button type="button" class="b24-btn b24-btn--glass b24-btn--round b24-btn--icon b24-btn--sm b24-photo__edit" aria-label="${escapeHtml(editLabel)}" title="${escapeHtml(editLabel)}">${icon('edit')}</button>` : '';
  const buttons: string[] = [];
  if (o.phone || o.onCall) buttons.push(roundBtn('success', t('Позвонить'), 'phone', o.onCall ? undefined : `tel:${(o.phone ?? '').replace(/[^\d+]/g, '')}`));
  if (o.writeHref || o.onWrite) buttons.push(roundBtn('primary', t('Написать'), 'chat', o.onWrite ? undefined : o.writeHref));
  for (const a of o.actions ?? []) buttons.push(roundBtn(a.variant ?? 'primary', a.label, a.icon, a.onClick ? undefined : a.href));
  const text = o.title || o.subtitle
    ? `<span class="b24-photo__text">${o.title ? `<span class="b24-photo__title">${escapeHtml(o.title)}</span>` : ''}${o.subtitle ? `<span class="b24-photo__sub">${escapeHtml(o.subtitle)}</span>` : ''}</span>`
    : '';
  const bar = text || buttons.length ? `<div class="b24-photo__bar">${text}${buttons.length ? `<span class="b24-photo__actions">${buttons.join('')}</span>` : ''}</div>` : '';
  return `<div class="${cls}" style="${style}">${img}${st}${edit}${bar}</div>`;
}

/** Блок фото профиля с колбэками (onEdit, onCall, onWrite, actions[].onClick) */
export function createProfilePhoto(host: HTMLElement, options: ProfilePhotoOptions): ProfilePhotoHandle {
  let o = { ...options };
  const wrap = h('div', { style: 'display:contents' });
  host.append(wrap);
  let element!: HTMLElement;

  const render = () => {
    wrap.replaceChildren(html(profilePhotoHtml(o)));
    element = wrap.firstElementChild as HTMLElement;
    element.querySelector<HTMLElement>('button.b24-photo__edit')?.addEventListener('click', () => o.onEdit?.());
    // кнопки с колбэком — <button>, со ссылкой — <a>; сопоставляем по подписи
    const byLabel = new Map<string, () => void>([
      [t('Позвонить'), () => o.onCall?.(o.phone ?? null)],
      [t('Написать'), () => o.onWrite?.()],
      ...(o.actions ?? []).map((a): [string, () => void] => [a.label, () => a.onClick?.()]),
    ]);
    for (const b of Array.from(element.querySelectorAll<HTMLElement>('.b24-photo__actions > button'))) {
      const fn = byLabel.get(b.getAttribute('aria-label') ?? '');
      if (fn) b.addEventListener('click', fn);
    }
  };
  render();

  return {
    get element() { return element; },
    setPhoto(src) { o = { ...o, src }; render(); },
    setStatus(status) { o = { ...o, status }; render(); },
    setText(title, subtitle) { o = { ...o, title, subtitle }; render(); },
    destroy() { wrap.remove(); },
  };
}
