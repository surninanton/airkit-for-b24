import { bringToFront, onOutside, placeNear, pushLayer } from './dom';

export interface DropdownOptions {
  placement?: 'bottom-start' | 'bottom-end' | 'top-start' | 'top-end';
  offset?: number;
  /** закрывать по клику на пункт меню */
  closeOnSelect?: boolean;
  onOpen?: () => void;
  onClose?: () => void;
}

export interface DropdownHandle {
  open(): void;
  close(): void;
  toggle(): void;
  isOpen(): boolean;
  destroy(): void;
}

/**
 * Привязывает .b24-popup к кнопке. Попап переносится в <body> и позиционируется абсолютно.
 */
export function dropdown(trigger: HTMLElement, popup: HTMLElement, options: DropdownOptions = {}): DropdownHandle {
  const { placement = 'bottom-start', offset = 6, closeOnSelect = true } = options;
  let opened = false;
  let releaseLayer = () => {};

  popup.hidden = true;
  popup.classList.add('b24-popup');
  if (!popup.closest('.b24-root')) popup.classList.add('b24-root');
  if (!popup.id) popup.id = `b24-popup-${Math.random().toString(36).slice(2, 8)}`;
  trigger.setAttribute('aria-haspopup', 'menu');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-controls', popup.id);

  const position = () => {
    const [side, align] = placement.split('-') as ['bottom' | 'top', 'start' | 'end'];
    placeNear(trigger, popup, { side, align, gap: offset });
  };
  let offOutside = () => {};
  const onPopupClick = (e: MouseEvent) => {
    if (closeOnSelect && (e.target as HTMLElement).closest('.b24-menu__item')) close();
  };
  const menuItems = () => Array.from(popup.querySelectorAll<HTMLElement>('.b24-menu__item:not([disabled])'));
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Tab') { close(); return; } // Tab уводит фокус дальше по странице — меню закрываем
    const items = menuItems();
    if (!items.length || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const i = items.indexOf(document.activeElement as HTMLElement);
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : e.key === 'ArrowDown' ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
    items[next].focus();
  };
  // ↓ на триггере открывает меню и ставит фокус на первый пункт
  const onTriggerKey = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    if (!opened) open();
    const items = menuItems();
    (e.key === 'ArrowUp' ? items[items.length - 1] : items[0])?.focus();
  };
  const onReflow = () => opened && position();

  function open() {
    if (opened) return;
    opened = true;
    if (popup.parentElement !== document.body) document.body.append(popup);
    popup.hidden = false;
    bringToFront(popup);
    position();
    trigger.setAttribute('aria-expanded', 'true');
    offOutside = onOutside([popup, trigger], close);
    window.addEventListener('resize', onReflow);
    window.addEventListener('scroll', onReflow, true);
    releaseLayer = pushLayer(() => { close(); trigger.focus(); });
    options.onOpen?.();
  }
  function close() {
    if (!opened) return;
    opened = false;
    popup.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    if (popup.contains(document.activeElement)) trigger.focus({ preventScroll: true }); // фокус не теряется в скрытом меню
    offOutside();
    window.removeEventListener('resize', onReflow);
    window.removeEventListener('scroll', onReflow, true);
    releaseLayer();
    options.onClose?.();
  }
  const onTrigger = (e: Event) => { e.preventDefault(); opened ? close() : open(); };

  trigger.addEventListener('click', onTrigger);
  trigger.addEventListener('keydown', onTriggerKey);
  popup.addEventListener('click', onPopupClick);
  popup.addEventListener('keydown', onKey);

  return {
    open,
    close,
    toggle: () => (opened ? close() : open()),
    isOpen: () => opened,
    destroy() {
      close();
      trigger.removeEventListener('click', onTrigger);
      trigger.removeEventListener('keydown', onTriggerKey);
      popup.removeEventListener('click', onPopupClick);
      popup.removeEventListener('keydown', onKey);
    },
  };
}
