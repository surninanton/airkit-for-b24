/**
 * Результат операции: «Оплата успешна» с рисующейся галочкой (как на терминале), ошибка с крестиком, предупреждение с «!».
 *
 *   await B24UI.showResult({ type: 'success', title: 'Оплата успешна', subtitle: '2 490 ₽ · Заказ №9061' });   // закроется через 3 с
 *   const r = B24UI.showResult({ type: 'error', title: 'Оплата не прошла', subtitle: 'Карта отклонена', autoClose: 0,
 *     actions: [{ text: 'Повторить', variant: 'primary', onClick: retry }, { text: 'Отмена', variant: 'link' }] });
 *   r.close();  r.result.then((reason) => …)   // 'timeout' | 'user' | 'action' | 'api'
 *
 * Та же иконка отдельно, в своё окно или состояние «Оплачено»: resultIconHtml(type) / createResultIcon(host, { type, animate }).
 * Анимация — stroke по кругу и знаку (~0.9 с), при prefers-reduced-motion иконка показывается сразу.
 */
import { animateOut, anchorOverlayInFrame, bringToFront, h, lockScroll, pushLayer, trapFocus } from './dom';

export type ResultType = 'success' | 'error' | 'warning';
export type ResultReason = 'timeout' | 'user' | 'action' | 'api';

export interface ResultIconOptions {
  type?: ResultType;
  /** рисовать знак анимацией (по умолчанию да; при prefers-reduced-motion — сразу) */
  animate?: boolean;
  /** размер в px (по умолчанию из CSS, 96) */
  size?: number;
}
export interface ResultIconHandle {
  element: HTMLElement;
  setType(type: ResultType): void;
  /** проиграть анимацию заново */
  replay(): void;
  destroy(): void;
}

export interface ResultAction {
  text: string;
  /** класс-модификатор кнопки: primary | success | danger | secondary | plain | link … (по умолчанию secondary) */
  variant?: string;
  /** false — клик не закрывает окно */
  closes?: boolean;
  onClick?: (handle: ResultHandle) => void | Promise<void>;
}
export interface ResultOptions {
  type?: ResultType;
  title: string;
  subtitle?: string;
  /** мс до автозакрытия (по умолчанию 3000; 0 — не закрывать); пока окно открыто, полоса прогресса убывает */
  autoClose?: number;
  actions?: ResultAction[];
  /** стеклянное окно для тёмных обоев (по умолчанию светлое) */
  glass?: boolean;
  /** false — не закрывать по клику, Esc и Enter (только таймер, кнопки и close()) */
  dismissible?: boolean;
  /** без анимации знака */
  animate?: boolean;
  onClose?: (reason: ResultReason) => void;
}
export interface ResultHandle extends PromiseLike<ResultReason> {
  element: HTMLElement;
  icon: ResultIconHandle;
  close(reason?: ResultReason): Promise<void>;
  /** резолвится причиной закрытия */
  result: Promise<ResultReason>;
}

const MARKS: Record<ResultType, string> = {
  success: '<path class="b24-result-icon__mark" d="M19 33.5l9 9L45.5 24"/>',
  error: '<path class="b24-result-icon__mark" d="M22 22l20 20"/><path class="b24-result-icon__mark b24-result-icon__mark--2" d="M42 22L22 42"/>',
  warning: '<path class="b24-result-icon__mark" d="M32 18v17"/><path class="b24-result-icon__mark b24-result-icon__mark--2 b24-result-icon__dot" d="M32 44.5v0.5"/>',
};

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Разметка иконки результата: круг с галочкой / крестиком / «!». */
export function resultIconHtml(type: ResultType = 'success', opts: Omit<ResultIconOptions, 'type'> = {}): string {
  const animate = opts.animate !== false && !reducedMotion();
  const style = opts.size ? ` style="--b24-result-size:${opts.size}px"` : '';
  return `<span class="b24-result-icon b24-result-icon--${type}${animate ? ' is-animated' : ''}" aria-hidden="true"${style}>`
    + '<svg viewBox="0 0 64 64" focusable="false"><circle class="b24-result-icon__ring" cx="32" cy="32" r="29"/>'
    + `<circle class="b24-result-icon__fill" cx="32" cy="32" r="29"/>${MARKS[type]}</svg></span>`;
}

/** Иконка результата в своём контейнере: setType, replay. */
export function createResultIcon(host: HTMLElement, opts: ResultIconOptions = {}): ResultIconHandle {
  let type: ResultType = opts.type ?? 'success';
  const render = () => { host.innerHTML = resultIconHtml(type, opts); };
  render();
  return {
    get element() { return host.firstElementChild as HTMLElement; },
    setType(next) { type = next; render(); },
    replay: render,
    destroy() { host.innerHTML = ''; },
  };
}

/** Окно результата операции по центру: крупная иконка, заголовок, подзаголовок, кнопки, автозакрытие с полосой прогресса. */
export function showResult(options: ResultOptions): ResultHandle {
  const { type = 'success', title, subtitle, autoClose = 3000, actions = [], glass = false, dismissible = true, onClose } = options;
  const id = `b24-result-${Math.random().toString(36).slice(2, 8)}`;

  const overlay = h('div', { class: 'b24-overlay b24-root b24-overlay--result', style: 'background-color:var(--b24-bg-overlay)' });
  const dialog = h('div', {
    class: `b24-modal b24-modal--sm b24-result b24-result--${type}${glass ? ' b24-result--glass' : ''}`,
    role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': `${id}-title`, 'aria-describedby': subtitle ? `${id}-sub` : undefined, tabindex: '-1',
  });
  const iconHost = h('div', { class: 'b24-result__icon' });
  const icon = createResultIcon(iconHost, { type, animate: options.animate });
  dialog.append(iconHost, h('h2', { class: 'b24-result__title', id: `${id}-title` }, title));
  if (subtitle) dialog.append(h('p', { class: 'b24-result__subtitle', id: `${id}-sub` }, subtitle));

  let resolveResult!: (r: ResultReason) => void;
  const result = new Promise<ResultReason>((r) => (resolveResult = r));
  const prevFocus = document.activeElement as HTMLElement | null;
  const releaseScroll = lockScroll();
  const releaseTrap = trapFocus(dialog);
  let releaseLayer = () => {};
  let timer = 0;
  let closed = false;

  const handle: ResultHandle = {
    element: dialog,
    icon,
    result,
    then: (ok, fail) => result.then(ok, fail),
    async close(reason: ResultReason = 'api') {
      if (closed) return;
      closed = true;
      window.clearTimeout(timer);
      releaseLayer();
      releaseTrap();
      await animateOut(overlay);
      overlay.remove();
      releaseScroll();
      prevFocus?.focus?.({ preventScroll: true });
      onClose?.(reason);
      resolveResult(reason);
    },
  };

  if (actions.length) {
    const row = h('div', { class: 'b24-result__actions' });
    for (const a of actions) {
      const btn = h('button', { type: 'button', class: `b24-btn b24-btn--${a.variant ?? 'secondary'}` }, a.text);
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        window.clearTimeout(timer);
        if (a.onClick) {
          btn.classList.add('is-loading');
          try { await a.onClick(handle); } finally { btn.classList.remove('is-loading'); }
        }
        if (a.closes !== false) void handle.close('action');
      });
      row.append(btn);
    }
    dialog.append(row);
  }
  if (autoClose > 0) {
    dialog.append(h('div', { class: 'b24-result__progress', 'aria-hidden': 'true' }, h('i', { style: `animation-duration:${autoClose}ms` })));
    timer = window.setTimeout(() => void handle.close('timeout'), autoClose);
  }

  releaseLayer = pushLayer(() => { if (dismissible) void handle.close('user'); });
  if (dismissible) {
    // клик по окну или подложке и Enter закрывают раньше таймера; клики по кнопкам действий остановлены выше
    overlay.addEventListener('click', () => void handle.close('user'));
    dialog.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !(e.target as HTMLElement).closest('button')) { e.preventDefault(); void handle.close('user'); } });
  }

  overlay.append(dialog);
  document.body.append(overlay);
  bringToFront(overlay);
  anchorOverlayInFrame(overlay, dialog);
  const first = dialog.querySelector<HTMLElement>('.b24-result__actions button');
  (first ?? dialog).focus({ preventScroll: true });
  return handle;
}
