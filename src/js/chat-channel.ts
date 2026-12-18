import { icon } from '../icons';
import { h, html } from './dom';
import { t } from './i18n';

/* ── Плашка канала вместо поля ответа ──────────────────────────
 * Подписчик: «Только авторы пишут в канал» + «Отключить / Включить уведомления».
 * Не подписанный на открытый канал: «Подписаться».
 */
export interface ChatReadonlyBarOptions {
  /** subscriber — вы подписаны (подпись и колокольчик); guest — открытый канал без подписки (кнопка «Подписаться») */
  mode?: 'subscriber' | 'guest';
  /** текст подписчику (по умолчанию «Только авторы пишут в канал») */
  text?: string;
  /** уведомления канала выключены: кнопка предлагает «Включить уведомления» */
  muted?: boolean;
  onSubscribe?: () => void;
  /** muted — новое состояние (подтвердите через setMuted) */
  onMuteToggle?: (muted: boolean) => void;
}
export interface ChatReadonlyBarHandle {
  element: HTMLElement;
  setMode(mode: 'subscriber' | 'guest'): void;
  setMuted(muted: boolean): void;
  setText(text: string): void;
  destroy(): void;
}

export function createChatReadonlyBar(host: HTMLElement, options: ChatReadonlyBarOptions = {}): ChatReadonlyBarHandle {
  let mode = options.mode ?? 'subscriber';
  let muted = !!options.muted;
  let text = options.text ?? t('Только авторы пишут в канал');
  const el = h('div', { class: 'b24-chat-readonly', role: 'region', 'aria-label': t('Канал') });
  host.append(el);
  const paint = () => {
    el.dataset.mode = mode;
    if (mode === 'guest') {
      const b = h('button', { type: 'button', class: 'b24-btn b24-btn--primary b24-chat-readonly__subscribe' }, html(icon('megaphone', { size: 16 })), t('Подписаться'));
      b.addEventListener('click', () => options.onSubscribe?.());
      el.replaceChildren(b);
      return;
    }
    const label = muted ? t('Включить уведомления') : t('Отключить уведомления');
    const bell = h('button', { type: 'button', class: 'b24-btn b24-btn--plain b24-btn--sm b24-chat-readonly__bell', 'aria-pressed': String(muted) }, html(icon(muted ? 'bell' : 'bellOff', { size: 16 })), label);
    bell.addEventListener('click', () => options.onMuteToggle?.(!muted));
    el.replaceChildren(h('span', { class: 'b24-chat-readonly__text' }, html(icon('lock', { size: 14 })), h('span', {}, text)), ...(options.onMuteToggle ? [bell] : []));
  };
  paint();
  return {
    element: el,
    setMode(m) { mode = m; paint(); },
    setMuted(v) { muted = v; paint(); },
    setText(v) { text = v; paint(); },
    destroy() { el.remove(); },
  };
}
